import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initialView,radians,project,unproject} from '../../../src/projection.mjs'
import {tilesFor} from '../../../src/street-map.mjs'
import {zoomAt} from '../../../src/zoom.mjs'

test('the overview makes no street requests, then zooms to a bounded set of detailed tiles',()=>{
  assert.deepEqual(tilesFor(initialView),[])
  const lux={lon:6.13*radians,lat:49.61*radians,d:1.00000005}
  const tiles=tilesFor(lux)
  assert.equal(tiles[0].key,'14/8470/5584')
  assert.ok(tiles.length<=16)
  assert.deepEqual(tilesFor({...lux,lat:Math.PI/2}),[])
})

test('the street viewport crosses the date line without invalid or duplicate tile requests',()=>{
  for(const sign of [-1,1]){
    const tiles=tilesFor({lon:sign*(Math.PI-.000001),lat:20*radians,d:1.00004})
    assert.equal(new Set(tiles.map(t=>t.key)).size,tiles.length)
    assert.ok(tiles.every(t=>t.x>=0&&t.y>=0&&t.x<2**t.z&&t.y<2**t.z))
    assert.ok(tiles.some(t=>t.x===0)&&tiles.some(t=>t.x===2**t.z-1))
  }
})

test('the initial and street cameras agree to a fraction of a rendered pixel at the cursor',()=>{
  for(const [x,y] of [[.42,-.19],[-.38,.2],[0,0],[.73,.45]]){
    const ll=unproject(x,y,initialView)
    const close=zoomAt(initialView,x,y,1.00000005)
    const [u,v]=project(ll[0]*radians,ll[1]*radians,close)
    assert.ok(Math.hypot(u-x,v-y)<.00001)
  }
})
