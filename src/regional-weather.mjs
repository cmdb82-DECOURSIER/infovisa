import {unproject} from './projection.mjs'

// Keep the spacing uniform on screen, even for a view spanning a pole or ±180°.
function sampleGrid(view){
  const points=[]
  for(let y=-2;y<=2;y++){
    for(let x=-2;x<=2;x++){
      const [lon,lat]=unproject(x*.34,y*.34,view)
      points.push({lon:+lon.toFixed(4),lat:+lat.toFixed(4)})
    }
  }
  return points
}

// Ignore pans smaller than about half a grid cell. Angular coverage changes
// rapidly near the surface, so compare the field of view, not camera distance.
function nearby(a,b){
  const radius=Math.acos(1/a.d)
  const longitude=Math.abs(Math.atan2(Math.sin(a.lon-b.lon),Math.cos(a.lon-b.lon)))
  return Math.abs(Math.acos(1/b.d)-radius)<radius*.12 &&
    Math.abs(a.lat-b.lat)<radius*.12 &&
    longitude*Math.max(.2,Math.cos(a.lat))<radius*.12
}

export function regionalWeather(data,onChange){
  const cache=[],empty=[]
  let layer,region,timer,request,points=empty,loading=false
  let nextRequest=0,blockedUntil=0

  function show(items=empty,busy=false){
    if(points===items&&loading===busy)return
    points=items
    loading=busy
    onChange(items,busy)
  }
  function cancel(){
    clearTimeout(timer)
    timer=null
    request?.abort()
    request=null
    region=null
  }
  async function load(entry){
    timer=null
    nextRequest=Date.now()+3000
    const grid=sampleGrid(entry.view)
    const params=new URLSearchParams({
      latitude:grid.map(p=>p.lat).join(','), longitude:grid.map(p=>p.lon).join(','),
      current:'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m',
      timezone:'UTC',timeformat:'unixtime',forecast_hours:'1'
    })
    const controller=request=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),26000)
    try{
      const response=await fetch('/api/weather?'+params,{signal:controller.signal})
      if(entry!==region)return
      if(!response.ok){
        const retry=Number(response.headers.get('Retry-After'))
        if(retry>0)blockedUntil=Date.now()+retry*1000
        throw Error('Weather temporarily unavailable')
      }
      const rows=await response.json()
      if(entry!==region)return
      if(!Array.isArray(rows))throw Error('Missing regional weather')
      grid.forEach(({lat,lon},i)=>{
        const row=rows[i]
        if(!row?.current||row.error)return
        // Reuse the city's UTC timestamps, translated conditions and wind convention.
        const reading=data.weatherReading(row.current)
        const {temp,speed,angle}=reading
        if(Number.isFinite(temp))entry.wx.push({lat,lon,...reading,label:Math.round(temp)+'°'})
        if(Number.isFinite(speed)&&Number.isFinite(angle)){
          entry.wind.push({lat,lon,...reading,label:String(Math.round(speed))})
        }
      })
      entry.expires=Date.now()+900000
      cache.unshift(entry)
      if(cache.length>12)cache.pop()
    }catch{
      if(entry!==region)return
      blockedUntil=Math.max(blockedUntil,Date.now()+30000)
      region=null
    }finally{
      clearTimeout(timeout)
      if(request===controller)request=null
    }
    show(region?.[layer])
  }

  return (active,view,visible)=>{
    layer=active
    if(!visible||(layer!=='wx'&&layer!=='wind')||view.d>=1.6){
      cancel()
      show()
      return
    }
    const now=Date.now()
    if(region){
      const a=region.view
      if(timer&&view.d===a.d&&view.lon===a.lon&&view.lat===a.lat)return
      if(request&&nearby(a,view))return
      if(region.expires>now&&nearby(a,view)){
        show(region[layer])
        return
      }
    }
    cancel()
    region=cache.find(entry=>entry.expires>now&&nearby(entry.view,view))
    if(region){show(region[layer]);return}
    if(now<blockedUntil){show();return}
    // The animation loop mutates its view in place. Snapshot only its angles and
    // distance so a late response can never be assigned to a different region.
    const {lon,lat,d}=view
    const entry=region={view:{lon,lat,d},wx:[],wind:[]}
    timer=setTimeout(()=>load(entry),Math.max(800,nextRequest-now))
    show(empty,true)
  }
}
