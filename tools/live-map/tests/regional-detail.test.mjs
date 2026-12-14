import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {JSDOM} from 'jsdom'
import {regionBounds,regionalDetail} from '../../../src/regional-detail.mjs'
import {initialView,radians} from '../../../src/projection.mjs'

test('the regional viewport includes both sides of the date line and wraps around a pole',()=>{
  for(const sign of [-1,1]){
    const inside=regionBounds({lon:179*radians*sign,lat:0,d:1.002})
    assert.equal(inside(-179,0),true)
    assert.equal(inside(179,0),true)
    assert.equal(inside(161,0),false)
    assert.equal(inside(0,0),false)
    assert.equal(inside(179,-25),false)
    const polar=regionBounds({lon:0,lat:89*radians*sign,d:1.002})
    assert.equal(polar(179,88*sign),true)
  }
})

test('places load on approach and the click selects the actual city coordinates',async t=>{
  const dom=new JSDOM('<div class="earth"></div>')
  const savedDocument=globalThis.document,savedFetch=globalThis.fetch
  globalThis.document=dom.window.document
  t.after(()=>{
    dom.window.close()
    globalThis.document=savedDocument
    globalThis.fetch=savedFetch
  })
  const requests=[]
  globalThis.fetch=async url=>{
    const file=url.split('/').pop()
    requests.push(file)
    const content=await readFile(new URL('../design/assets/'+file,import.meta.url),'utf8')
    return {ok:true,json:async()=>JSON.parse(content)}
  }
  const root=document.querySelector('.earth')
  let selected,finish
  const loaded=new Promise(resolve=>{finish=resolve})
  let count=0
  const detail=regionalDetail(root,()=>{if(++count===2)finish()},new WeakMap(),p=>{selected=p})
  const render=view=>detail.place(view,1100,()=>false)
  render(initialView)
  assert.deepEqual(requests,[])
  const lux={lon:6.13*radians,lat:49.61*radians,d:1.002}
  render(lux)
  await loaded
  render(lux)
  assert.equal(requests.length,2)
  const button=[...root.querySelectorAll('button')].find(b=>b.textContent==='Luxembourg')
  button.click()
  assert.equal(selected.city,'Luxembourg')
  assert.ok(Math.abs(selected.lon-6.13)<.1&&Math.abs(selected.lat-49.61)<.1)
  let lines=0
  detail.drawRivers({beginPath(){},stroke(){}},line=>{
    assert.equal(line.type,'LineString')
    assert.ok(line.coordinates.length>=2)
    lines++
  },lux)
  assert.ok(lines>0)
  render(initialView)
  assert.equal(root.querySelectorAll('button').length,0)
})
