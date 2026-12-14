import test from 'node:test'
import assert from 'node:assert/strict'
import {initialView,project,radians,unproject} from '../../../src/projection.mjs'
import {zoomAt} from '../../../src/zoom.mjs'

const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
function close(value,limit=1e-9){
  assert.ok(Math.abs(value)<limit,`unexpected offset ${value}`)
}
function checkAnchor(view,x,y,d){
  const [lon,lat]=unproject(x,y,view).map(a=>a*radians)
  const result=zoomAt(view,x,y,d)
  assert.equal(result.d,d)
  const [nextLon,nextLat]=unproject(x,y,result).map(a=>a*radians)
  close(delta(nextLon,lon))
  close(nextLat-lat)
  if(x*x+y*y<1) {
    const [u,v]=project(lon,lat,result)
    close(u-x)
    close(v-y)
  }
  return result
}

test('zoom remains anchored from either hemisphere, including across the antimeridian',()=>{
  for(const sign of [-1,1]){
    const start=Object.freeze({lon:sign*179*radians,lat:sign*37*radians,d:8})
    for(const [x,y] of [[.45,-.27],[-.61,.64],[0,.91*sign],[.91,0],[.6,.8*sign],[.999999,0]]){
      let view=start
      for(const d of [4,2.4,1.1,1.002,1.2,2,8])view=checkAnchor(view,x,y,d)
      close(delta(view.lon,start.lon))
      close(view.lat-start.lat)
    }
  }
})

test('wheel zoom near either pole keeps the same hemisphere and meridian branch',()=>{
  for(const sign of [-1,1]){
    const start={lon:1.6,lat:sign*88*radians,d:2.4}
    for(const y of [-.6,.6]){
      const zoomed=checkAnchor(start,.13,y,2.28)
      const back=checkAnchor(zoomed,.13,y,start.d)
      close(delta(back.lon,start.lon))
      close(back.lat-start.lat)
    }
  }
})

test('unreachable polar anchors saturate continuously without a heading flip',()=>{
  for(const sign of [-1,1]){
    let view={lon:-2.3,lat:sign*Math.PI/2,d:1.002}
    for(let i=1;i<=200;i++){
      const next=zoomAt(view,.93,0,1+.002*3500**(i/200))
      close(next.lat-sign*Math.PI/2)
      close(delta(next.lon,view.lon))
      view=next
    }
    const beyond=zoomAt(view,0,-sign*.95,1.002)
    assert.equal(beyond.lon,view.lon)
    close(beyond.lat-sign*Math.PI/2)
    // A ray looking across the pole cannot remain on the same point after
    // passing the pole without an abrupt reversal of the camera heading.
    let across={...view,lat:sign*88*radians,d:2.4}
    for(let i=1;i<=200;i++){
      const next=zoomAt(across,.13,-sign*.6,2.4-1.398*i/200)
      close(delta(next.lon,across.lon),.01)
      close(next.lat-across.lat,.01)
      assert.ok(Math.abs(next.lat)<=Math.PI/2)
      across=next
    }
  }
})

test('center, unchanged distance and points outside the disc do not rotate the view',()=>{
  assert.deepEqual(zoomAt(initialView,0,0,1.002),{...initialView,d:1.002})
  assert.deepEqual(zoomAt(initialView,1,1,8),{...initialView,d:8})
  assert.deepEqual(zoomAt(initialView,.4,-.7,initialView.d),initialView)
})
