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
export async function api(request,db){
  const path = new URL(request.url).pathname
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
