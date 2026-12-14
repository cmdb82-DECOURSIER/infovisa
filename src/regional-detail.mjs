import {clamp,radians,project} from './projection.mjs'
import {roads} from './roads.mjs'

// A geographic viewport for the detailed layers. Keep the date line continuous.
export function regionBounds(view){
  const radius=Math.acos(1/view.d)
  const longitude=Math.abs(view.lat)+radius>=Math.PI/2?180:Math.asin(Math.sin(radius)/Math.cos(view.lat))/radians
  const west=view.lon/radians-longitude,east=view.lon/radians+longitude
  const south=(view.lat-radius)/radians,north=(view.lat+radius)/radians
  return (x,y,right=x,top=y)=>top>=south&&y<=north&&(
    (x<=east&&right>=west)||(west< -180&&right>=west+360)||(east>180&&x<=east-360)
  )
}

function segments(lines){
  const pieces=[]
  for(const line of lines){
    for(let i=0;i<line.length-1;i+=32){
      const coordinates=line.slice(i,i+33)
      const xs=coordinates.map(p=>p[0]),ys=coordinates.map(p=>p[1])
      pieces.push({west:Math.min(...xs),east:Math.max(...xs),south:Math.min(...ys),north:Math.max(...ys),coordinates})
    }
  }
  return pieces
}

export function regionalDetail(root,changed,pinMap,select,streets){
  const labels=document.createElement('div')
  labels.className='earth-places'
  root.append(labels)
  const active=new Map()
  const drawRoads=roads(changed)
  let cities,rivers
  // Optional data, fetched only when approaching regional scale. A temporary
  // failure leaves the underlying country map and point selection intact.
  async function load(name){
    try{
      const response=await fetch('/assets/live/assets/globe-'+name+'.json')
      if(!response.ok)return
      const data=await response.json()
      if(name==='cities')cities=data
      else rivers=segments(data)
      changed()
    }catch{ /* The local globe still works without this level of detail. */ }
  }
  function drawRivers(ctx,path,view){
    if(streets?.active)return
    drawRoads(ctx,path,view)
    if(view.d>=1.07||!rivers?.length)return
    const inside=regionBounds(view)
    ctx.beginPath()
    for(const segment of rivers){
      if(inside(segment.west,segment.south,segment.east,segment.north)){
        path({type:'LineString',coordinates:segment.coordinates})
      }
    }
    ctx.lineWidth=1.15
    ctx.strokeStyle='rgba(87,179,247,'+clamp((1.07-view.d)*13,0,.76)+')'
    ctx.stroke()
  }
  function place(view,diameter,blocked,named){
    if(view.d<1.17&&!cities){cities=[];load('cities')}
    if(view.d<1.08&&!rivers){rivers=[];load('rivers')}
    const showing=new Set()
    if(view.d<1.12&&(cities?.length||streets?.places.length)){
      const inside=regionBounds(view)
      const rankLimit=view.d<1.015?10:view.d<1.05?8:6
      const occupied=[],seen=new Set(named)
      const candidates=streets?.places.length?[...streets.places,...(cities||[])]:cities
      for(const row of candidates){
        const [city,lon,lat,rank]=row
        if(rank>rankLimit)break
        if(!inside(lon,lat)||seen.has(city))continue
        const coords=project(lon*radians,lat*radians,view)
        if(!coords||Math.hypot(...coords)>.94)continue
        const x=(coords[0]+1)*diameter/2,y=(coords[1]+1)*diameter/2
        const w=Math.min(110,14+city.length*3.9)
        if(blocked(x,y,w)||occupied.some(([a,b,r])=>Math.abs(a-x)<w+r&&Math.abs(b-y)<44))continue
        occupied.push([x,y,w])
        seen.add(city)
        showing.add(row)
        let button=active.get(row)
        if(!button){
          const point={city,lon,lat}
          button=document.createElement('button')
          button.type='button'
          button.className='earth-city'
          button.textContent=city
          button.onclick=e=>{if(e.detail===0)select(point,true)}
          pinMap.set(button,point)
          active.set(row,button)
          labels.append(button)
        }
        button.style.left=x/diameter*100+'%'
        button.style.top=y/diameter*100+'%'
      }
      streets?.labelRoads(view,diameter,(x,y,w)=>blocked(x,y,w)||occupied.some(([a,b,r])=>Math.abs(a-x)<w+r&&Math.abs(b-y)<40))
    }
    for(const [row,button] of active){
      if(!showing.has(row)){button.remove();active.delete(row)}
    }
  }
  return {place,drawRivers}
}
