export const venues = [
  {name:'Saffron Yard',area:'Banjara Hills',style:'Deccani',menu:[['Dum biryani',340],['Paneer tikka',260],['Double ka meetha',130]]},
  {name:'Lime & Leaf',area:'Jubilee Hills',style:'South Indian',menu:[['Ghee roast dosa',190],['Podi idli',150],['Filter coffee',80]]},
  {name:'Brick Oven Club',area:'Madhapur',style:'Italian',menu:[['Basil margherita',420],['Pesto penne',320],['Tiramisu',210]]}
]
const slots = ['12:00','13:30','15:00','18:00','19:30','21:00']
export function availability(now = Date.now()){
  const days = {}
  for(let i=0;i<7;i++){
    const day = new Date(now+19800000+i*86400000).toISOString().slice(0,10)
    const future = slots.filter(time => Date.parse(day+'T'+time+':00+05:30') > now)
    if(future.length) days[day]=future
  }
  return days
}
const reply = (body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}})
export async function demo(request,db){
  const path = new URL(request.url).pathname.replace("/demo-api/","/api/")
  const days = availability()
  if(request.method==='GET' && path==='/api/dining'){
    const {results} = await db.prepare('SELECT venue,day,slot FROM bookings WHERE day >= ?').bind(Object.keys(days)[0]).all()
    return reply({venues,days,taken:results})
  }
  if(request.method==='GET' && path==='/api/analytics'){
    const {results} = await db.prepare('SELECT venue, count(*) bookings, sum(guests) guests, sum(total) gross FROM bookings GROUP BY venue').all()
    return reply(results)
  }
  if(request.method!=='POST'||path!=='/api/reserve') return reply({error:'Unknown route'},404)
  const {venue,day,slot,guests,items} = await request.json().catch(()=>null) ?? {}
  if(!Number.isInteger(venue)||!venues[venue]||typeof day!=='string'||!Object.hasOwn(days,day)
     ||!days[day].includes(slot)||!Number.isInteger(guests)||guests<1||guests>6
     ||!Array.isArray(items)||items.length!==venues[venue].menu.length
     ||!items.every(n=>Number.isInteger(n)&&n>=0&&n<=10)) return reply({error:'Check your date, time and quantities.'},400)
  const total = items.reduce((sum,n,i)=>sum+n*venues[venue].menu[i][1],0)
  const id = crypto.randomUUID()
  const result = await db.prepare('INSERT INTO bookings VALUES (?,?,?,?,?,?,?) ON CONFLICT(venue,day,slot) DO NOTHING')
    .bind(id,venue,day,slot,guests,JSON.stringify(items),total).run()
  return result.meta.changes ? reply({id,total},201) : reply({error:'This table was just booked. Pick another time.'},409)
}

const validText=(s,max)=>typeof s==='string' && s.trim().length>0 && s.length<=max && !/[<>\x00-\x1f]/.test(s)
const integer=(n,max)=>Number.isInteger(n)&&n>0&&n<=max
const decode=r=>({...r,menu:JSON.parse(r.menu),slots:JSON.parse(r.slots)})
const ist=(ms=Date.now())=>new Date(ms+19800000).toISOString()
const dates=()=>Array.from({length:14},(_,i)=>ist(Date.now()+86400000*i).slice(0,10))
const bad=(error,status=400)=>reply({error},status)

export async function api(request,db,env={}){
  const {pathname:path,origin}=new URL(request.url)
  const post=request.method==='POST'
  if(post&&(!request.headers.get('content-type')?.startsWith('application/json')||
    (request.headers.has('origin')&&request.headers.get('origin')!==origin &&
    !env.LOCAL)))return bad('Unsupported submission',403)
  if(!post&&request.method!=='GET')return bad('Method unavailable',405)
  const uid=request.headers.get('oai-authenticated-user-id')
  if(path.startsWith('/demo-api/')){
    if(post&&!uid&&!env.LOCAL)return bad('Please sign in to try the demo.',401)
    return demo(request,db)
  }
  const all=async(sql,...args)=>{const stmt=db.prepare(sql);return (await (args.length?stmt.bind(...args):stmt).all()).results}
  const run=async(sql,...args)=>(await db.prepare(sql).bind(...args).run()).meta.changes
  const owner=(await db.prepare('SELECT account FROM manager LIMIT 1').all()).results[0]
  const admin=Boolean(uid&&(env.LOCAL===true||owner?.account===uid)) 
  const today=dates(), clock=ist().slice(11,16)
  if(!post&&path==='/api/dining'){
    const places=await all('SELECT * FROM restaurants WHERE active=1 OR ?=1 ORDER BY name',+admin)
    const taken=await all('SELECT venue,day,slot,count(*) AS n FROM reservations WHERE cancelled=0 AND day>=? GROUP BY venue,day,slot',today[0])
    return reply({venues:places.map(decode),days:today,clock,taken,admin,signedIn:!!uid,setup:!owner&&!!env.SETUP_CODE})
  }
  if(!uid)return bad('Please sign in.',401)
  const body=post?(await request.json().catch(()=>null)):null
  if(post&&(!body||typeof body!=='object'))return bad('Invalid request')
  if(post&&path==='/api/claim'){
    if(owner||!env.SETUP_CODE||body.code!==env.SETUP_CODE)return bad('Invalid or already used code.',403)
    return await run('INSERT OR IGNORE INTO manager VALUES(1,?)',uid)?reply({ok:true}):bad('Already activated.',409)
  }
  if(!post&&path==='/api/bookings'){
    const rows=await all(`SELECT b.id,b.venue,b.day,b.slot,b.guests,b.items,b.total,b.cancelled,
      r.name,r.area,r.menu,b.account=? AS mine FROM reservations b JOIN restaurants r ON r.id=b.venue
      WHERE b.account=? OR ?=1 ORDER BY b.day DESC,b.slot DESC`,uid,uid,+admin)
    return reply(rows.map(r=>({...r,items:JSON.parse(r.items),menu:JSON.parse(r.menu)})))
  }
  if(post&&path==='/api/cancel'&&typeof body.id==='string'){
    const changed=await run(`UPDATE reservations SET cancelled=1 WHERE id=? AND (account=? OR ?=1)
      AND cancelled=0 AND day||'T'||slot>?`,body.id,uid,+admin,ist().slice(0,16))
    return changed?reply({ok:true}):bad('This booking cannot be cancelled.',409)
  }
  if(post&&path==='/api/reserve'){
    const {venue,day,slot,guests,items}=body
    if(typeof venue!=='string'||!today.includes(day)||typeof slot!=='string'||
       (day===today[0]&&slot<=clock))return bad('Choose a future date and time.')
    const [row]=await all('SELECT * FROM restaurants WHERE active=1 AND id=?',venue)
    if(!row)return bad('This restaurant is unavailable.',409)
    const r=decode(row)
    if(!r.slots.includes(slot)||!integer(guests,r.seats)||!Array.isArray(items)||
      items.length!==r.menu.length||!items.every(n=>Number.isInteger(n)&&n>=0&&n<=10))return bad('Check the party size, time and menu.')
    const total=items.reduce((sum,n,i)=>sum+n*r.menu[i][1],0),id=crypto.randomUUID()
    // Count and insert in one SQLite statement so competing requests cannot take the last table twice.
    const saved=await run(`INSERT OR IGNORE INTO reservations(id,venue,account,day,slot,guests,items,total)
      SELECT ?,id,?,?,?,?,?,? FROM restaurants WHERE id=? AND active=1
      AND capacity>(SELECT count(*) FROM reservations WHERE venue=? AND day=? AND slot=? AND cancelled=0)
      AND 5>(SELECT count(*) FROM reservations WHERE account=? AND cancelled=0 AND day||'T'||slot>?)`,
      id,uid,day,slot,guests,JSON.stringify(items),total,venue,venue,day,slot,uid,ist().slice(0,16))
    return saved?reply({id,total},201):bad('Slot unavailable, duplicate time or five active bookings. Check My bookings.',409)
  }
  if(!admin)return bad('Manager access required.',403)
  if(post&&path==='/api/restaurant'){
    const {name,area,style,slots,capacity,seats,menu}=body
    if(!validText(name,70)||!validText(area,160)||!validText(style,50)||!integer(capacity,100)||!integer(seats,20)||
      !Array.isArray(slots)||!slots.length||slots.length>24||!slots.every(t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))||
      !Array.isArray(menu)||menu.length>30||!menu.every(m=>Array.isArray(m)&&m.length===2&&validText(m[0],65)&&integer(m[1],99999)))
      return bad('Check the restaurant details, 24-hour times and whole rupee prices.')
    const id=crypto.randomUUID()
    await run('INSERT INTO restaurants(id,name,area,style,slots,capacity,seats,menu) VALUES(?,?,?,?,?,?,?,?)',
      id,name.trim(),area.trim(),style.trim(),JSON.stringify([...new Set(slots)].sort()),capacity,seats,JSON.stringify(menu))
    return reply({id},201)
  }
  if(post&&path==='/api/status'&&typeof body.id==='string'&&typeof body.active==='boolean'){
    await run('UPDATE restaurants SET active=? WHERE id=?',+body.active,body.id)
    return reply({ok:true})
  }
  return bad('Unknown route',404)
}
