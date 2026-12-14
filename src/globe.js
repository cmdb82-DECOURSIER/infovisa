import {radians,clamp,project,unproject,initialView,countryOverlay} from './projection.mjs'
import {globeMarkers,markerButton} from './markers.mjs'
import {pointCard} from './point-card.js'
import {globeControls} from './globe-controls.js'
import {zoomAt} from './zoom.mjs'
import {scrollGlobe} from './scroll-globe.js'
import {globeKey} from './globe-key.js'
import {atmosphere,windBearing} from './atmosphere.mjs'
import {regionalWeather} from './regional-weather.mjs'
import {regionalDetail} from './regional-detail.mjs'
import {streetMap} from './street-map.mjs'

const minDistance=1.00000005
const isWeather=layer=>layer==='wind'||layer==='wx'

export function initGlobe(data,reduced,advance){
  const atlas=document.querySelector('.atlas'),stage=atlas.querySelector('.atlas-stage')
  const root=atlas.querySelector('.earth'),tools=atlas.querySelector('.atlas-tools')
  const points=root.querySelector('.earth-points'),hint=atlas.querySelector('.earth-hover')
  const air=atmosphere(root.querySelector('.earth-atmosphere'),reduced)
  const ui=[...atlas.querySelectorAll('.atlas-tools,.atlas-modes,.atlas-key,.atlas-search,.atlas-shortcuts')]
  const magnification=tools.querySelector('.atlas-magnification')
  const advisory=atlas.querySelector('#advisory'),input=atlas.querySelector('#q')
  const card=pointCard(atlas,data,closePoint)
  const streetButton=atlas.querySelector('[data-point-streets]')
  const markers=globeMarkers(data)
  const view={...initialView}
  let canvas=root.querySelector('.earth-surface')
  let size=0,dirty=true,visible=false,render,previous=0,vx=0,vy=0,goal=null
  let selected,hovered,drag,pinch,pending,lastTap,started=false
  let pins=[],layer,layerData,localData,focusLayer
  let regional=[],observations=[],wheel,lastFrame={}
  const pointers=new Map()
  const pinMap=new WeakMap()
  const refresh=()=>{dirty=true;lastFrame={}}
  const streets=streetMap(root,refresh)
  ui.push(atlas.querySelector('.street-credit'))
  const detail=regionalDetail(root,refresh,pinMap,pick,streets)
  const outline=countryOverlay(root.querySelector('.earth-outline'),data,detail.drawRivers)
  const journey=scrollGlobe(atlas,advance,resize)
  streetButton.onclick=()=>{
    const destination=selected
    if(!destination)return
    closePoint(true)
    if(!journey.canZoom())atlas.querySelector('[data-earth=expand]').click()
    flyTo(destination,minDistance)
  }
  const key=globeKey(atlas,item=>{
    focusLayer=false
    pick({...item,item,layer})
    flyTo(item,1.22)
  })
  const requestRegion=regionalWeather(data,(items,loading)=>{
    key.loading(loading)
    if(regional===items)return
    regional=items
    if(isWeather(layer))rebuildPins()
  })

  function updatePins(){
    if(layer===data.activeLayer&&layerData===data.layers[layer]&&localData===data.layers.nearby)return
    if(layer!==data.activeLayer){
      closePoint()
      stop()
      layer=data.activeLayer
      focusLayer=layer!=='risk'&&!isWeather(layer)
      regional=[]
    }
    layerData=data.layers[layer]
    localData=data.layers.nearby
    key.update(layer,layerData)
    requestRegion(layer,view,visible)
    rebuildPins()
  }
  function rebuildPins(){
    const focused=pinMap.get(document.activeElement)
    observations=regional.length?[...layerData,...regional]:layerData
    const all=markers()
    for(const item of regional)all.push({...item,item,layer})
    pins=all.map(p=>{
      const pin=markerButton(document,p,item=>pick(item,true))
      pinMap.set(pin,p)
      return {pin,p,lon:p.lon*radians,lat:p.lat*radians}
    })
    points.replaceChildren(...pins.map(row=>row.pin))
    dirty=true
    if(focused)requestAnimationFrame(()=>{
      const replacement=pins.find(({p,pin})=>p.lon===focused.lon&&p.lat===focused.lat&&!pin.hidden)?.pin
      ;(replacement||canvas).focus({preventScroll:true})
    })
  }
  document.addEventListener('infovisa:layers',updatePins)
  updatePins()

  function showPoint(){
    if(!selected)return
    const xy=project(selected.lon*radians,selected.lat*radians,view)
    if(!xy){card.position();return}
    const box=root.getBoundingClientRect(),area=atlas.getBoundingClientRect()
    const x=box.left-area.left+(xy[0]+1)*box.width/2
    const y=box.top-area.top+(xy[1]+1)*box.height/2
    if(x<0||x>area.width||y>area.height||y<0)card.position()
    else card.position(x,y)
  }
  function redraw(){
    outline.draw(view,size,selected?.country||hovered,advisory.checked,layer==='event'?layerData:null,streets.active)
  }
  function place(){
    const used=[],labels=[],named=new Set()
    const box=root.getBoundingClientRect(),area=stage.getBoundingClientRect()
    streets.update(view,size)
    const reserved=ui.map(node=>node.getBoundingClientRect()).filter(r=>r.width)
    const underUI=(x,y,w,h)=>reserved.some(r=>x+box.left+w>r.left&&x+box.left-w<r.right&&y+box.top+h>r.top&&y+box.top-h<r.bottom)
    const top=area.top-box.top,left=area.left-box.left
    const clearance=layer==='risk'?(size<580?48:68):layer==='wx'?78:layer==='wind'?64:layer==='quake'?55:45
    for(const row of pins){
      const {pin,p,lon,lat}=row
      const xy=(!p.minor||view.d<1.38)&&project(lon,lat,view)
      if(!xy){pin.hidden=true;continue}
      const x=(xy[0]+1)*box.width/2,y=(xy[1]+1)*box.height/2
      if(y>area.height+top-28||y<top+22||x<left+clearance/2||x>area.width+left-clearance/2||
         underUI(x,y,isWeather(layer)?32:17,16)||
         used.some(([a,b])=>Math.hypot(a-x,(b-y)*(isWeather(layer)?1.7:1))<clearance)){
        pin.hidden=true
        continue
      }
      used.push([x,y])
      if(p.title)named.add(p.title)
      pin.hidden=false
      pin.style.left=(xy[0]+1)*50+'%'
      pin.style.top=(xy[1]+1)*50+'%'
      if(p.layer==='wind'&&Number.isFinite(p.angle))pin.querySelector('i').style.transform='rotate('+windBearing(p,view)+'deg)'
      if(p.title&&!p.highlight&&(p.layer==='risk'||isWeather(p.layer))){
        const w=Math.min(98,12+p.title.length*3.9)
        const caption=view.d<1.38&&y>top+62&&x>left+w&&x<area.width+left-w&&
          !underUI(x,y-38,w,16)&&!labels.some(([a,b,r])=>Math.abs(a-x)<w+r&&Math.abs(b-y)<40)
        pin.classList.toggle('caption',caption)
        if(caption)labels.push([x,y,w])
      }
    }
    const blocked=(x,y,w)=>
      y<top+32||y>area.height+top-44||x<left+w||x>area.width+left-w||
      underUI(x,y+9,w,24)||used.some(([a,b])=>Math.abs(a-x)<w+25&&b-y<85&&b-y> -40)
    detail.place(view,box.width,blocked,named)
    if(focusLayer&&layerData.length&&render){
      focusLayer=false
      if(!pins.some(({p,pin})=>p.layer===layer&&!pin.hidden))flyTo(layerData[0])
    }
    const changed=lastFrame.lon!==view.lon||lastFrame.lat!==view.lat||lastFrame.d!==view.d||lastFrame.size!==size||lastFrame.render!==render
    // At street scale a float32 shader cannot resolve d-1. Only the halo
    // remains visible there. All geographic overlays use the exact JS camera.
    if(changed)render?.(view.lon,view.lat,Math.max(1.0001,view.d),size)
    if(changed||lastFrame.observations!==observations||lastFrame.layer!==layer){
      air.update(layer,observations,view,size)
      redraw()
      lastFrame={...view,size,render,observations,layer}
    }
    const scale=Math.sqrt((initialView.d-1)/(initialView.d+1)*(view.d+1)/(view.d-1))
    magnification.hidden=Math.abs(scale-1)<.01
    magnification.textContent=scale.toFixed(scale<100?1:0)+'×'
    showPoint()
    dirty=false
    requestRegion(layer,view,visible&&!document.hidden)
  }
  function resize(){
    size=atlas.classList.contains('enlarged')?Math.round(root.getBoundingClientRect().width):root.offsetWidth
    dirty=true
  }
  async function load(fallback=false){
    try{
      if(fallback||!canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power'}))throw Error('Use 2D')
      const {makeEarth}=await import('./earth.js')
      render=await makeEarth(canvas)
      canvas.addEventListener('webglcontextlost',()=>load(true),{once:true})
    }catch{
      const next=canvas.cloneNode(false)
      const {makeFallback}=await import('./earth-fallback.js')
      render=await makeFallback(next)
      canvas.replaceWith(next)
      canvas=next
    }
    if(size)place()
    else dirty=true
    root.classList.add('ready')
    tools.hidden=false
    if(pending){const country=pending;pending=null;search(country)}
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(!visible){requestRegion(layer,view,false);streets.suspend()}
    if(visible&&!started){
      started=true
      load().catch(()=>{
        tools.hidden=true
        canvas.tabIndex=-1
        root.classList.remove('ready')
        render=null
        Object.assign(view,initialView)
        dirty=true
        if(pending)data.openCountry(pending)
      })
    }
    dirty=true
  }).observe(stage)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){requestRegion(layer,view,false);streets.suspend()}
    dirty=true
  })
  const observer=new ResizeObserver(resize)
  observer.observe(root)
  observer.observe(stage)
  window.addEventListener('scroll',()=>{
    if(!hint.hidden||hovered)resetHover()
    if(selected)showPoint()
  },{passive:true})

  function resetHover(){
    hint.hidden=true
    if(hovered){hovered=null;redraw()}
  }
  function closePoint(focus=false){
    pending=null
    if(!selected)return
    selected=null
    card.hide()
    redraw()
    if(focus)canvas.focus({preventScroll:true})
  }
  function locate(e){
    const box=root.getBoundingClientRect()
    return unproject(2*(e.clientX-box.left)/box.width-1,2*(e.clientY-box.top)/box.height-1,view)
  }
  function hover(e){
    if(e.pointerType!=='mouse'||selected||goal||wheel||e.buttons||!render||Math.abs(vx)+Math.abs(vy)>.000005)return
    const pin=pinMap.get(e.target.closest('.earth-pin,.earth-city'))
    const ll=!pin&&locate(e)
    const country=pin?.country||(ll&&outline.at(ll))
    if(country!==hovered){hovered=country;redraw()}
    hint.hidden=!country||!!pin
    if(!hint.hidden){
      if(hint.textContent!==country.fr)hint.textContent=country.fr
      const area=atlas.getBoundingClientRect()
      hint.style.left=clamp(e.clientX-area.left,12+hint.offsetWidth/2,area.width-12-hint.offsetWidth/2)+'px'
      hint.style.top=Math.max(42,e.clientY-area.top-18)+'px'
    }
  }
  root.addEventListener('pointerleave',resetHover)
  function pick(point,focus=false){
    stop()
    resetHover()
    const {lon,lat}=point
    const country=point.country||data.countryAt([lon,lat])
    selected={layer:isWeather(layer)?layer:'risk',...point,country}
    key.focus(point.item)
    if(!point.search)input.value=''
    streetButton.hidden=(!country&&!point.city)||Math.abs(lat)>85||view.d<=minDistance+1e-8
    card.show(selected)
    redraw()
    // A touch generates a compatibility click after pointerup. Moving the
    // page between those two events could activate a different link.
    if(point.search||focus)keepInView()
    showPoint()
    if(focus)atlas.querySelector('[data-close-point]').focus({preventScroll:true})
  }
  function keepInView(){
    const box=stage.getBoundingClientRect()
    if(!atlas.classList.contains('expanded')&&box.height<innerHeight&&
       (box.top<document.querySelector('.iv-nav').offsetHeight-5||box.bottom>innerHeight+5)){
      stage.scrollIntoView({block:'center',behavior:'instant'})
    }
  }
  function flyTo({lon,lat},d=1.7){
    goal={lon:lon*radians,lat:lat*radians,d:Math.min(d,view.d)}
  }
  function search(country){
    input.blur()
    if(!render){
      if(canvas.tabIndex<0)data.openCountry(country)
      else {pending=country;keepInView()}
      return
    }
    if(layer!=='risk'&&!isWeather(layer))atlas.querySelector('[data-map-layer=risk]').click()
    const [lat,lon]=country.ll
    pick({lon,lat,country,search:true})
    flyTo(selected,1.2)
  }
  function stop(){wheel=goal=null;vx=0;vy=0}
  function move(dx,dy){
    view.lon=Math.atan2(Math.sin(view.lon+dx),Math.cos(view.lon+dx))
    view.lat=clamp(view.lat+dy,-Math.PI/2,Math.PI/2)
    dirty=true
  }
  function zoom(action){
    if(!render)return
    const distance=goal?.d??wheel?.d??view.d
    stop()
    resetHover()
    if(action==='reset'){
      closePoint()
      input.value=''
      goal={...initialView}
    }else{
      const center=selected?{lon:selected.lon*radians,lat:selected.lat*radians}:view
      goal={...center,d:clamp(1+(distance-1)*(action==='in'?.42:2.38),minDistance,8)}
    }
  }
  globeControls(atlas,data,{closePoint,redraw,resize,zoom})
  function anchor(x,y){
    const box=root.getBoundingClientRect()
    return {x:2*(x-box.left)/box.width-1,y:2*(y-box.top)/box.height-1}
  }
  root.addEventListener('wheel',e=>{
    if(!render||!journey.canZoom()||pointers.size||!e.deltaY||e.ctrlKey||e.metaKey||e.shiftKey)return
    const {x,y}=anchor(e.clientX,e.clientY)
    if(x*x+y*y>1)return
    const delta=clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1),-300,300)
    const old=wheel?.d??view.d
    const limit=atlas.classList.contains('expanded')?8:Math.max(initialView.d,old)
    const d=clamp(1+(old-1)*Math.exp(-delta*(old<1.01?.007:.005)),minDistance,limit)
    if(d===old&&!wheel)return
    e.preventDefault()
    e.stopPropagation()
    stop()
    resetHover()
    closePoint()
    wheel={x,y,d}
  },{passive:false})
  root.addEventListener('keydown',e=>{
    if(!render||e.target!==canvas)return
    if(e.key==='+'||e.key==='=')zoom('in')
    else if(e.key==='-')zoom('out')
    else if(e.key==='Home')zoom('reset')
    else if(e.key==='Enter'||e.key===' ')pick({lon:view.lon/radians,lat:view.lat/radians},true)
    else if(e.key.startsWith('Arrow')){
      stop();resetHover();closePoint()
      const step=.2*Math.sqrt((view.d-1)/(view.d+1))
      move(({ArrowLeft:-step,ArrowRight:step})[e.key]||0,({ArrowUp:step,ArrowDown:-step})[e.key]||0)
    }else return
    e.preventDefault()
  })

  function distance(){
    const [a,b]=pointers.values()
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
  }
  root.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return
    stop()
    resetHover()
    pointers.set(e.pointerId,e)
    root.setPointerCapture(e.pointerId)
    if(pointers.size===2){
      const [a,b]=pointers.values()
      pinch={distance:distance(),view:{...view},...anchor((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)}
      drag=null
      closePoint()
    }else{
      drag={x:e.clientX,y:e.clientY,last:e.timeStamp,moving:false,point:pinMap.get(e.target.closest('.earth-pin,.earth-city'))}
    }
  })
  root.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)){hover(e);return}
    if(!render)return
    pointers.set(e.pointerId,e)
    if(pinch&&pointers.size===2){
      const d=clamp(1+(pinch.view.d-1)*(pinch.distance/distance())**2,minDistance,8)
      Object.assign(view,zoomAt(pinch.view,pinch.x,pinch.y,d))
      dirty=true
      return
    }
    if(!drag)return
    if(!drag.moving){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
      drag.moving=true
      closePoint()
      root.classList.add('grabbing')
    }
    const scale=2*Math.sqrt((view.d-1)/(view.d+1))/root.getBoundingClientRect().width
    const dx=(drag.x-e.clientX)*scale/Math.max(.45,Math.cos(view.lat)),dy=(e.clientY-drag.y)*scale
    const elapsed=Math.max(9,e.timeStamp-drag.last)
    vx=clamp(dx/elapsed,-.004,.004);vy=clamp(dy/elapsed,-.004,.004)
    move(dx,dy)
    Object.assign(drag,{x:e.clientX,y:e.clientY,last:e.timeStamp})
  })
  function release(e){
    if(!pointers.delete(e.pointerId))return
    const click=drag&&!drag.moving&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6
    const point=drag?.point
    if(!drag||reduced.matches||e.timeStamp-drag.last>80||e.type!=='pointerup')stop()
    root.classList.remove('grabbing')
    drag=pinch=null
    if(!click){lastTap=null;return}
    if(selected&&lastTap&&e.timeStamp-lastTap.time<330&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<12){
      lastTap=null
      zoom('in')
      return
    }
    lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp}
    if(point){pick(point);return}
    const ll=locate(e)
    if(ll)pick({lon:ll[0],lat:ll[1]})
  }
  for(const name of ['pointercancel','pointerup','lostpointercapture'])root.addEventListener(name,release)

  function frame(now){
    if(!visible||!size||document.hidden)return
    const dt=clamp(now-previous,1,45);previous=now
    if(!pointers.size&&wheel){
      const {x,y,d}=wheel
      const settled=reduced.matches||Math.abs(d-view.d)<.001*(d-1)
      Object.assign(view,zoomAt(view,x,y,settled?d:d+(view.d-d)*Math.exp(-dt/65)))
      if(settled)wheel=null
      dirty=true
    }else if(!pointers.size&&goal){
      const rate=reduced.matches?1:1-Math.exp(-dt/86)
      const delta=Math.atan2(Math.sin(goal.lon-view.lon),Math.cos(goal.lon-view.lon))
      move(delta*rate,(goal.lat-view.lat)*rate)
      view.d+=(goal.d-view.d)*rate
      if(Math.abs(delta)+Math.abs(goal.lat-view.lat)<.0008*Math.sqrt(goal.d-1)&&Math.abs(goal.d-view.d)<.001*(goal.d-1)){
        Object.assign(view,goal);goal=null
      }
    }else if(!pointers.size&&Math.abs(vx)+Math.abs(vy)>.000005){
      move(vx*dt,vy*dt)
      vx*=Math.exp(-dt/220);vy*=Math.exp(-dt/220)
    }
    if(dirty)place()
    air.frame(now)
  }
  return {frame,search,limitWheel:journey.limitWheel}
}
