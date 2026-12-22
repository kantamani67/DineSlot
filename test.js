import {test} from 'node:test'
import assert from 'node:assert/strict'
import {database} from './local.js'
import {api,availability} from './server.js'
const db=database(':memory:')
const call=(path,data)=>api(new Request('https://demo.test/demo-api/'+path,data?{headers:{'content-type':'application/json'},method:'POST',body:JSON.stringify(data)}:{}),db,{LOCAL:true})
const day=Object.keys(availability())[1]
const order={venue:0,day,slot:'13:30',guests:3,items:[2,0,1],total:1}
test('rejects invalid slots, quantities and parties',async()=>{
  for(const patch of [{slot:'04:00'},{items:[-1,1,0]},{guests:7},{day:'2000-01-01'}])
    assert.equal((await call('reserve',{...order,...patch})).status,400)
})
test('only one booking wins and the server calculates totals',async()=>{
  const pair=await Promise.all([call('reserve',order),call('reserve',order)])
  assert.deepEqual(pair.map(r=>r.status).sort(),[201,409])
  assert.equal((await pair.find(r=>r.ok).json()).total,810)
  assert.equal((await (await call('dining')).json()).taken.length,1)
  assert.deepEqual(await (await call('analytics')).json(),[{venue:0,bookings:1,guests:3,gross:810}])
})
test('India local time excludes elapsed slots',()=>{
  const days=availability(Date.parse('2026-12-23T14:00:00+05:30'))
  assert.equal(days['2026-12-23'][0],'15:00')
})
test('live ownership, inventory, privacy, cancellation and pause',async()=>{
 const db=database(':memory:')
 const send=(user,path,data)=>api(new Request('https://example.test/api/'+path,{
   method:data?'POST':'GET',headers:{'content-type':'application/json',...(user?{'oai-authenticated-user-id':user}:{})},
   body:JSON.stringify(data)}),db,{SETUP_CODE:'test-only'})
 const venue={name:'Test kitchen',style:'Cafe',area:'Test street',slots:['19:30'],capacity:2,seats:4,menu:[['Dosa',115]]}
 assert.equal((await send(null,'dining')).status,200)
 assert.equal((await send(null,'reserve',{})).status,401)
 assert.equal((await send('a','restaurant',venue)).status,403)
 assert.equal((await send('owner','claim',{code:'test-only'})).status,200)
 assert.equal((await send('a','claim',{code:'test-only'})).status,403)
 const {id}=await (await send('owner','restaurant',venue)).json()
 assert.ok(id)
 const booking={venue:id,day,slot:'19:30',guests:4,items:[2]}
 const first=await (await send('a','reserve',booking)).json()
 assert.equal(first.total,230)
 assert.equal((await send('a','reserve',booking)).status,409)
 assert.equal((await send('b','reserve',booking)).status,201)
 assert.equal((await send('c','reserve',booking)).status,409)
 assert.equal((await (await send('a','bookings')).json()).length,1)
 assert.equal((await (await send('owner','bookings')).json()).length,2)
 assert.equal((await send('b','cancel',{id:first.id})).status,409)
 assert.equal((await send('a','cancel',{id:first.id})).status,200)
 assert.equal((await send('c','reserve',booking)).status,201)
 await send('owner','status',{id,active:false})
 assert.equal((await (await send(null,'dining')).json()).venues.length,0)
 assert.equal((await send('d','reserve',{...booking,day:Object.keys(availability())[2]})).status,409)
})
