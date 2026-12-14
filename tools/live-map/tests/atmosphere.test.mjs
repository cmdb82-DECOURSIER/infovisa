import test from 'node:test'
import assert from 'node:assert/strict'
import {atmosphere,windBearing} from '../../../src/atmosphere.mjs'
import {initialView,project,radians} from '../../../src/projection.mjs'

const view={lon:0,lat:0,d:2.4}
function setup(){
  const ctx={
    strokes:0,clears:0,images:0,
    setTransform(){},moveTo(){},lineTo(){},beginPath(){},
    stroke(){this.strokes++},
    clearRect(){this.clears++},
    createImageData(w,h){return {width:w,data:new Uint8ClampedArray(w*h*4)}},
    putImageData(image){this.image=image;this.images++},
    pixel(x,y){
      const {width,data}=this.image
      const start=(Math.floor(y*width)*width+Math.floor(x*width))*4
      return [...data.slice(start,start+4)]
    }
  }
  const reduced={matches:true}
  return {ctx,reduced,...atmosphere({getContext:()=>ctx},reduced)}
}

test('wind arrows follow the projected local tangent at different latitudes and zooms',()=>{
  for(const [lon,lat,camera] of [[-20,45,initialView],[35,-26,view],[30,89,{lon:-.3,lat:1.55,d:1.002}]]){
    const [x,y]=project(lon*radians,lat*radians,camera)
    for(const angle of [0,90,145,270,315]){
      const bearing=windBearing({lon,lat,angle},camera)
      const east=Math.sin(angle*radians),north=Math.cos(angle*radians)
      const [u,v]=project(lon*radians+1e-8*east/Math.cos(lat*radians),lat*radians+1e-8*north,camera)
      assert.ok(bearing>=0&&bearing<360)
      assert.ok(Math.cos(bearing*radians-Math.atan2(u-x,y-v))>.99999999)
    }
  }
})

test('temperature crosses the date line, fades near observations and never fills gaps',()=>{
  const {ctx,update,frame}=setup()
  const camera={...view,lon:179*radians}
  update('wx',[{lon:-179,lat:0,temp:20},{lon:159,lat:0,temp:null}],camera,640)
  assert.deepEqual(ctx.pixel(.53,.5),[248,223,114,155])
  assert.ok(ctx.pixel(.6,.5)[3]>0&&ctx.pixel(.6,.5)[3]<155)
  assert.equal(ctx.pixel(.24,.5)[3],0)
  assert.equal(ctx.pixel(.9,.5)[3],0)
  const now=performance.now()
  frame(now+150)
  frame(now+300)
  assert.equal(ctx.images,2)
  update('wx',[{lon:180,lat:0,temp:0}],view,640)
  assert.ok(ctx.image.data.every(channel=>channel===0))
  update('risk',[],view,640)
  frame(now+600)
  assert.equal(ctx.images,3)
  assert.equal(ctx.clears,1)
})

test('wind respects motion preferences, calm conditions and layer changes',()=>{
  const {ctx,reduced,update,frame}=setup()
  const point={lon:0,lat:0,speed:30,angle:90}
  update('wind',[point],view,640)
  const now=performance.now(),initial=ctx.strokes
  assert.ok(initial>0)
  frame(now+200)
  assert.equal(ctx.strokes,initial)
  reduced.matches=false
  frame(now+400)
  assert.ok(ctx.strokes>initial)
  const moving=ctx.strokes
  update('wind',[{...point,speed:0},{...point,angle:null}],view,640)
  frame(now+600)
  assert.equal(ctx.strokes,moving)
  update('wind',[point],view,640)
  const last=ctx.strokes
  update('quake',[point],view,640)
  frame(now+800)
  assert.equal(ctx.strokes,last)
  assert.equal(ctx.clears,5)
})
