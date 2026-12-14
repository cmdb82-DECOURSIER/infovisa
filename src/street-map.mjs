import {clamp,radians,project} from './projection.mjs'

const coverage=85.05112878
const mercator=lat=>(1-Math.asinh(Math.tan(lat))/Math.PI)/2
// Keep the number of tiles bounded, even when looking across ±180° or near
// the northern and southern limits of Web Mercator.
export function tilesFor(view){
  const {lon,lat,d}=view
  if(d>1.0035||Math.abs(lat/radians)>=coverage)return []
  const radius=Math.acos(1/d)
  const z=clamp(Math.round(Math.log2(2*Math.PI*1.35*Math.cos(lat)/radius)),5,14)
  const n=2**z,u=(lon/(2*Math.PI)+.5)*n,v=mercator(lat)*n
  const spread=clamp(radius*n/(2*Math.PI*Math.cos(lat)),.45,1.9)
  const rows=[]
  for(let j=Math.max(0,Math.floor(v-spread));j<=Math.min(n-1,Math.floor(v+spread));j++){
    for(let i=Math.floor(u-spread);i<=Math.floor(u+spread);i++){
      const dx=Math.abs(i+.5-u),dy=Math.abs(j+.5-v)
      if(Math.hypot(Math.max(0,dx-.5),Math.max(0,dy-.5))>spread)continue
      const x=(i+n)%n
      rows.push({x,y:j,z,key:z+'/'+x+'/'+j,distance:dx*dx+dy*dy})
    }
  }
  return rows.sort((a,b)=>a.distance-b.distance).slice(0,16)
}

const ink=[
  ['landcover','#15362f'],['building','#34445a'],['water','#092f51'],
  ['waterway','#388ec3',1.45],['boundary','#a3c8dc',1],
  ['road2','#41526a',.6],['road3','#4f6075',.85],['road4','#71839b',1.25],
  ['road5','#acacac',1.6],['road6','#d4b28b',1.9],['road7','#ffc077',2.2],['road8','#ff9957',2.7]
]

// Reproject the original points on every change of camera, including on the
// curved edges. Break lines at the horizon rather than joining hidden points.
function trace(ctx,coords,view,size,polygon){
  const s=Math.sin(view.lat),c=Math.cos(view.lat),half=size/2
  const scale=half*Math.sqrt(view.d**2-1),limit=1/view.d
  let next=true
  for(let i=0;i<coords.length;i+=2){
    if(Number.isNaN(coords[i])){next=true;continue}
    const delta=coords[i]*radians-view.lon,lat=coords[i+1]*radians
    const a=Math.sin(lat),b=Math.cos(lat),z=b*Math.cos(delta)
    const depth=a*s+z*c
    if(depth<=limit&&!polygon){next=true;continue}
    // Continue polygon rings beyond the limb. Dropping their outer vertices
    // would close a lake or coastline with a straight chord across the map.
    const k=depth>limit?scale/(view.d-depth):scale/(view.d-limit)
    const x=half+b*Math.sin(delta)*k,y=half-(a*c-z*s)*k
    if(next)ctx.moveTo(x,y)
    else ctx.lineTo(x,y)
    next=false
  }
}

function paint(ctx,tiles,view,size,multiplier){
  const r=size/2
  ctx.lineCap=ctx.lineJoin='round'
  for(const [key,color,width] of ink){
    ctx.beginPath()
    for(const {groups} of tiles){
      if(groups[key])trace(ctx,groups[key],view,size,!width)
    }
    if(width){
      if(key==='boundary')ctx.setLineDash([6,5])
      ctx.strokeStyle=color
      ctx.lineWidth=width*multiplier
      ctx.stroke()
      if(key==='boundary')ctx.setLineDash([])
    }else{
      ctx.fillStyle=color
      ctx.fill()
    }
  }
  const mask=ctx.createRadialGradient(r,r,r*.65,r,r,r)
  mask.addColorStop(0,'#000')
  mask.addColorStop(.8,'#000b')
  mask.addColorStop(1,'#0000')
  ctx.globalCompositeOperation='destination-in'
  ctx.fillStyle=mask
  ctx.fillRect(0,0,size,size)
  ctx.globalCompositeOperation='source-over'
}

export function streetMap(root,changed){
  const canvas=document.createElement('canvas')
  canvas.className='earth-streets'
  canvas.setAttribute('aria-hidden','true')
  root.querySelector('.earth-atmosphere').before(canvas)
  const ctx=canvas.getContext('2d')
  const atlas=root.closest('.atlas'),credit=document.createElement('div')
  credit.className='street-credit'
  credit.hidden=true
  for(const [name,url] of [
    ['OpenFreeMap','https://openfreemap.org/'],
    ['© OpenMapTiles','https://www.openmaptiles.org/'],
    ['© OpenStreetMap','https://www.openstreetmap.org/copyright']
  ]){
    const link=document.createElement('a')
    link.href=url
    link.textContent=name
    link.target='_blank'
    link.rel='noopener noreferrer'
    credit.append(link)
  }
  atlas.append(credit)
  const cache=new Map()
  let worker,timeout,batch='',prev='',revision=0,stopped=false,validUntil=0
  let active=false,places=[],names=[]
  function receive({data:{key,result}}){
    cache.set(key,result||null)
    while(cache.size>42)cache.delete(cache.keys().next().value)
    revision++
    changed()
  }
  function queue(tiles){
    const id=tiles.map(t=>t.key).join(',')
    if(stopped||id===batch)return
    batch=id
    clearTimeout(timeout)
    if(!id){worker?.postMessage([]);return}
    const lang=document.documentElement.lang
    timeout=setTimeout(()=>{
      try{
        if(!worker){
          worker=new Worker(new URL('./street.worker.js',import.meta.url),{type:'module'})
          worker.onmessage=receive
          worker.onerror=()=>{stopped=true;worker.terminate()}
        }
        worker.postMessage(tiles.filter(t=>!cache.has(t.key)).map(t=>({...t,lang})))
      }catch{stopped=true}
    },240)
  }
  function update(view,size){
    const tiles=tilesFor(view)
    if(!tiles.length&&!prev)return
    if(validUntil<Date.now()){
      cache.clear()
      validUntil=Date.now()+900000
      batch=''
      revision++
    }
    queue(tiles)
    const stamp=tiles.length?[view.lon,view.lat,view.d,size,revision].join(','):''
    if(stamp===prev)return
    prev=stamp
    const data=tiles.map(t=>cache.get(t.key)).filter(Boolean)
    active=Boolean(data.length&&cache.get(tiles[0].key))
    credit.hidden=!active
    places=active?data.flatMap(t=>t.places).sort((a,b)=>a[3]-b[3]):[]
    names=active?data.flatMap(t=>t.names).sort((a,b)=>b[3]-a[3]):[]
    if(!tiles.length){canvas.hidden=true;return}
    canvas.hidden=false
    const pixels=Math.min(2400,Math.round(size*Math.min(2,devicePixelRatio)))
    if(canvas.width!==pixels||canvas.height!==pixels)canvas.width=canvas.height=pixels
    ctx.setTransform(pixels/size,0,0,pixels/size,0,0)
    ctx.clearRect(0,0,size,size)
    const weight=clamp(.45+Math.log10(.002/(view.d-1))*.16,.42,1.1)
    if(active)paint(ctx,data,view,size,weight*clamp(size/1000,.82,1.1))
    const dim=active?clamp(.99-(view.d-1)*60,.78,.99):clamp(.93-(view.d-1)*130,.55,.93)
    canvas.style.background='rgba(10,21,36,'+dim+')'
  }
  function labelRoads(view,size,blocked){
    if(!active||!names.length||view.d>1.00002)return
    const namesDrawn=new Set(),boxes=[]
    ctx.font='500 12px "Archivo Variable",sans-serif'
    ctx.textAlign='center'
    ctx.lineWidth=3.5
    ctx.strokeStyle='#071222'
    ctx.fillStyle='#ced9e7'
    for(const [name,lon,lat] of names){
      if(namesDrawn.has(name)||name.length>32)continue
      const p=project(lon*radians,lat*radians,view)
      if(!p||Math.hypot(...p)>.79)continue
      const x=(1+p[0])*size/2,y=(1+p[1])*size/2,w=ctx.measureText(name).width/2+14
      if(blocked(x,y,w)||boxes.some(([a,b,r])=>Math.abs(a-x)<r+w&&Math.abs(b-y)<49))continue
      ctx.strokeText(name,x,y)
      ctx.fillText(name,x,y)
      boxes.push([x,y,w])
      namesDrawn.add(name)
      if(namesDrawn.size>=18)break
    }
  }
  return {update,labelRoads,get active(){return active},get places(){return places},suspend:()=>queue([])}
}
