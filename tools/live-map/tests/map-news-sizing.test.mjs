import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {JSDOM} from 'jsdom'
import * as d3 from 'd3'
import {markerButton} from '../../../src/markers.mjs'
import {initialView, outlineProjection, project, radians, unproject} from '../../../src/projection.mjs'

test('news buttons stay at 44 CSS pixels independent of globe size, with a distinct breaking icon',async t=>{
  const style=await fs.readFile(new URL('../design/orbit.css',import.meta.url),'utf8')
  const dom=new JSDOM('<style>'+style+'</style><div class="earth-points"></div>',{pretendToBeVisual:true})
  const {document}=dom.window,points=document.querySelector('.earth-points')
  t.after(()=>dom.window.close())
  for(const kind of ['breaking','recent','live']){
    const point={layer:'risk',country:{a3:'FRA'},kind,title:'France'}
    let selected
    const button=markerButton(document,point,p=>{selected=p})
    points.append(button)
    button.hidden=false
    assert.equal(button.dataset.newsCountry,'FRA')
    assert.equal(button.dataset.newsKind,kind)
    assert.equal(button.getAttribute('aria-label'),'France')
    assert.equal(button.textContent.includes('!'),kind==='breaking')
    button.click()
    assert.equal(selected,point)
    for(const diameter of [320,833,960,1100]){
      points.style.width=diameter+'px'
      const css=dom.window.getComputedStyle(button)
      assert.equal(css.width,'44px')
      assert.equal(css.height,'44px')
    }
  }
})

test('drag, zoom and touch coordinates agree with the polygon projection near the poles and date line',()=>{
  let checked=0
  for(const view of [initialView,{lon:-3.13,lat:-1.3,d:1.55},{lon:3,lat:1.51,d:8},{lon:.2,lat:.45,d:1.012}]){
    const map=outlineProjection(view,800,d3)
    for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
      const x=i/10,y=j/10
      const ll=unproject(x,y,view)
      if(x*x+y*y>1){assert.equal(ll,undefined);continue}
      if(x*x+y*y>.99)continue
      const xy=project(ll[0]*radians,ll[1]*radians,view),[px,py]=map(ll)
      assert.ok(Math.hypot(x-xy[0],y-xy[1])<1e-8)
      assert.ok(Math.hypot(px-400*(1+x),py-400*(1+y))<1e-5)
      checked++
    }
    assert.equal(project(view.lon+Math.PI,-view.lat,view),undefined)
  }
  assert.ok(checked>1000)
})
