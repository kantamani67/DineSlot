import {test} from 'node:test'
import assert from 'node:assert/strict'
import {database} from './local.js'
import {api,availability} from './server.js'
const db=database(':memory:')
const call=(path,data)=>api(new Request('https://demo.test/api/'+path,data?{method:'POST',body:JSON.stringify(data)}:{}),db)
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
