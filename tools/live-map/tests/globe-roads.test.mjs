import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {roads} from '../../../src/roads.mjs'
import {radians} from '../../../src/projection.mjs'

test('one local request at regional zoom, then progressively finer roads around Luxembourg',async t=>{
  const file=new URL('../design/assets/globe-roads.json',import.meta.url)
  const data=JSON.parse(await readFile(file,'utf8'))
  const request=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'/assets/live/assets/globe-roads.json')
    return {ok:true,json:async()=>data}
  })
  let ready
  const loaded=new Promise(resolve=>{ready=resolve})
  const draw=roads(ready)
  const strokes=[]
  const ctx={
    save(){},restore(){},createRadialGradient:()=>({addColorStop(){}}),
    beginPath(){strokes.push({lines:[],width:this.lineWidth})},stroke(){}
  }
  const path=geometry=>strokes.at(-1).lines.push(...geometry.coordinates)
  path.projection=()=>({translate:()=>[350,350]})
  function paint(d){
    strokes.length=0
    draw(ctx,path,{lon:6.13*radians,lat:49.61*radians,d})
  }
  paint(1.035)
  assert.equal(request.mock.callCount(),0)
  paint(1.03)
  paint(1.02)
  await loaded
  paint(1.03)
  assert.equal(strokes.length,1)
  paint(1.02)
  assert.equal(strokes.length,2)
  paint(1.001)
  assert.equal(request.mock.callCount(),1)
  assert.equal(strokes.length,3)
  assert.ok(strokes[0].width<strokes[1].width&&strokes[1].width<strokes[2].width)
  // A6 in the source dataset. Adjacent vertices must stay on the same road.
  const a6=strokes[2].lines.find(line=>line.some(([x,y])=>x===6.084&&y===49.549))
  assert.deepEqual(a6.slice(-3),[[6.084,49.549],[6.1,49.544],[6.117,49.542]])
  for(const {lines} of strokes){
    assert.ok(lines.length)
    for(const line of lines){
      assert.ok(line.length>=2&&line.length<=33)
      assert.ok(line.every(([lon,lat])=>Math.abs(lon)<=180&&Math.abs(lat)<=90))
    }
  }
})
