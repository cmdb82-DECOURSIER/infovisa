export const radians=Math.PI/180
export const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
export const initialView={lon:9*radians,lat:37*radians,d:2.4}

// Camera angles are radians. The unit disc has its origin at the planet's
// centre, with y increasing downwards. Hidden points never receive input.
export function project(lon,lat,view){
  const delta=lon-view.lon,x=Math.sin(delta)*Math.cos(lat)
  const y=Math.sin(lat), z=Math.cos(delta)*Math.cos(lat)
  const s=Math.sin(view.lat), c=Math.cos(view.lat)
  const depth=y*s+z*c
  if(depth<=1/view.d)return
  const factor=Math.sqrt(view.d**2-1)/(view.d-depth)
  return [x*factor,-(y*c-z*s)*factor]
}

// Invert the shader ray to give the geographic longitude and latitude in degrees.
export function unproject(x,y,view){
  const {lon,lat,d}=view,rr=x*x+y*y
  if(rr>1)return
  const f=1/Math.sqrt(d*d-1)
  const t=(d-Math.sqrt(1-rr))/(1+rr*f*f)
  const z=d-t, s=Math.sin(lat),c=Math.cos(lat)
  return [((lon+Math.atan2(x*t*f,z*c+y*t*f*s))/radians+540)%360-180,Math.asin(clamp(z*s-y*t*f*c,-1,1))/radians]
}

// d3 applies the geographic rotation and clips polygons to the camera horizon.
export function outlineProjection(view,size,d3){
  const d=view.d,scale=Math.sqrt(d*d-1)
  return d3.geoProjection((lon,lat)=>{
    const factor=scale/(d-Math.cos(lat)*Math.cos(lon))
    return [factor*Math.cos(lat)*Math.sin(lon),factor*Math.sin(lat)]
  }).translate([size/2,size/2]).scale(size/2).rotate([-view.lon/radians,-view.lat/radians])
    .clipAngle(Math.acos(1/d)/radians).precision(.4)
}

export function countryOverlay(canvas,data,drawRivers){
  const ctx=canvas.getContext('2d')
  const features=new Map(data.features.map(f=>[data.countryOf(f),f]))
  const styles=getComputedStyle(document.documentElement)
  let painted=false,limits
  function bounds(){
    return limits??=data.features.map(f=>({f,bounds:window.d3.geoBounds(f)}))
  }
  function at([lon,lat]){
    // Avoid testing every polygon for every mouse movement. Handle countries
    // whose bounding interval wraps across the international date line.
    for(const {f,bounds:[[west,south],[east,north]]} of bounds()){
      if(lat<south||lat>north)continue
      if(west<east ? lon<west||lon>east : lon<west&&lon>east)continue
      if(window.d3.geoContains(f,[lon,lat]))return data.countryOf(f)
    }
  }
  function draw(view,size,country,advisories,events,streets=false){
    if(painted){ctx.clearRect(0,0,canvas.width,canvas.height);painted=false}
    const borders=view.d<1.6&&!advisories&&(!streets||view.d>1.0002)
    if(streets&&view.d<1.0002)country=null
    const tracks=events?.filter(e=>e.track?.length>1)
    if(!size||(!country&&!advisories&&!borders&&!tracks?.length))return
    const resolution=Math.min(2400,Math.round(size*Math.min(2,devicePixelRatio)))
    if(canvas.width!==resolution||canvas.height!==resolution){
      canvas.width=canvas.height=resolution
    }
    ctx.setTransform(resolution/size,0,0,resolution/size,0,0)
    const path=window.d3.geoPath(outlineProjection(view,size,window.d3),ctx)
    if(borders){
      const radius=Math.acos(1/view.d)/radians,lat=view.lat/radians
      ctx.beginPath()
      for(const {f,bounds:[[,south],[,north]]} of bounds()){
        if(south<=lat+radius&&north>=lat-radius)path(f)
      }
      ctx.strokeStyle='rgba(186,221,255,'+clamp((1.6-view.d)*1.6,0,.62)+')'
      ctx.lineWidth=.9
      ctx.stroke()
    }
    if(advisories){
      ctx.lineWidth=.65
      ctx.lineJoin='round'
      const colors=[0,1,2,3,4].map(level=>styles.getPropertyValue('--l'+level))
      for(const f of data.features){
        ctx.beginPath()
        path(f)
        ctx.fillStyle=colors[data.level(data.countryOf(f))]
        ctx.globalAlpha=.57
        ctx.fill()
        ctx.strokeStyle='#feffffa0'
        ctx.stroke()
      }
      ctx.globalAlpha=1
    }
    const feature=country&&features.get(country)
    drawRivers?.(ctx,path,view)
    if(feature){
      ctx.beginPath()
      path(feature)
      ctx.fillStyle='#ffae542f'
      ctx.strokeStyle='#ffcb86'
      ctx.lineWidth=1.35
      ctx.fill()
      ctx.stroke()
    }
    if(tracks?.length){
      ctx.save()
      ctx.strokeStyle='#97ddff'
      ctx.lineWidth=2
      ctx.lineCap='round'
      ctx.setLineDash([5,6])
      for(const event of tracks){
        ctx.beginPath()
        path({type:'LineString',coordinates:event.track})
        ctx.stroke()
      }
      ctx.restore()
    }
    painted=true
  }
  return {draw,at}
}
