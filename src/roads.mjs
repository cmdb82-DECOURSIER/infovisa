import {clamp,radians} from './projection.mjs'

// Each group is a geographic bounding box in millidegrees, then three
// independent encoded polyline collections. Decode only visible groups.
function decode(text){
  const coordinates=[]
  let i=0
  function delta(){
    let value=0,shift=0,chunk
    do{
      chunk=text.charCodeAt(i++)-63
      value|=(chunk&31)<<shift
      shift+=5
    }while(chunk>=32)
    return value&1?~(value>>>1):value>>>1
  }
  while(i<text.length){
    const line=[]
    let x=0,y=0
    while(i<text.length&&text[i]!==';'){
      x+=delta()
      y+=delta()
      line.push([x/1000,y/1000])
    }
    coordinates.push(line)
    i++
  }
  return {type:'MultiLineString',coordinates}
}

// A conservative spherical cap around each group. Dot products keep this
// test continuous at the date line and near the poles. D3 clips the paths.
function group([west,south,east,north,...levels]){
  const lon=(west+east)*radians/2000,lat=(south+north)*radians/2000
  const radius=Math.hypot(east-west,north-south)*radians/2000
  return {
    x:Math.cos(lat)*Math.sin(lon),y:Math.sin(lat),z:Math.cos(lat)*Math.cos(lon),
    cos:Math.cos(radius),sin:Math.sin(radius),levels
  }
}

// Secondary roads first, then main roads and expressways. Ease each into
// view independently. The outer rim needs less ink as distances compress.
const styles=[
  {index:2,start:1.008,alpha:.49,width:.72,color:'238,184,114'},
  {index:1,start:1.023,alpha:.67,width:1.03,color:'255,198,116'},
  {index:0,start:1.035,alpha:.9,width:1.5,color:'255,216,139'}
]

export function roads(changed){
  let groups,pending=false,retry=0
  async function load(){
    pending=true
    try{
      const response=await fetch('/assets/live/assets/globe-roads.json')
      if(!response.ok)throw Error('Roads HTTP '+response.status)
      groups=(await response.json()).map(group)
    }catch{
      // Optional overlay. A subsequent gesture can retry after a transient failure.
      retry=Date.now()+30000
    }finally{
      pending=false
    }
    if(groups)changed()
  }
  return function drawRoads(ctx,path,view){
    if(view.d>=1.035)return
    if(!groups){
      if(!pending&&Date.now()>=retry)load()
      return
    }
    const x=Math.cos(view.lat)*Math.sin(view.lon),y=Math.sin(view.lat),z=Math.cos(view.lat)*Math.cos(view.lon)
    const cos=1/view.d,sin=Math.sqrt(1-cos*cos)
    const visible=groups.filter(g=>g.x*x+g.y*y+g.z*z>=g.cos*cos-g.sin*sin)
    if(!visible.length)return
    const [cx,cy]=path.projection().translate()
    ctx.save()
    ctx.lineJoin=ctx.lineCap='round'
    for(const {index,start,alpha,width,color} of styles){
      if(view.d>=start)continue
      const zoom=clamp((start-view.d)/(start-1),0,1)
      const gradient=ctx.createRadialGradient(cx,cy,cx*.63,cx,cy,cx)
      gradient.addColorStop(0,'rgb('+color+')')
      gradient.addColorStop(.64,'rgba('+color+',.68)')
      gradient.addColorStop(1,'rgba('+color+',0)')
      ctx.strokeStyle=gradient
      ctx.globalAlpha=alpha*Math.min(1,zoom*2.15)
      ctx.lineWidth=width*(.63+.37*zoom)
      ctx.beginPath()
      for(const {levels} of visible){
        if(!levels[index])continue
        if(typeof levels[index]==='string')levels[index]=decode(levels[index])
        path(levels[index])
      }
      ctx.stroke()
    }
    ctx.restore()
  }
}
