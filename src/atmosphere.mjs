import {clamp,radians} from './projection.mjs'

// Each palette stop is one fixed temperature or speed step from its neighbour.
const temperature=['#497bff','#4ccaff','#44dfc9','#f8df72','#ff9a49','#ff603d']
const wind=['#7ceaff','#4be7da','#b9ef9c','#ffd25c']
const maxRadius=8*radians
const chord=angle=>2*Math.sin(angle/2)
const smooth=t=>t*t*(3-2*t)

function palette(colors,steps){
  const stops=colors.map(hex=>hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)))
  return Array.from({length:steps*(stops.length-1)+1},(_,i)=>{
    const index=Math.min(stops.length-2,Math.floor(i/steps)),t=i/steps-index
    return stops[index].map((v,c)=>Math.round(v+(stops[index+1][c]-v)*t))
  })
}
const heatColors=palette(temperature,40) // -10 to 40 °C in quarter-degree steps
const windColors=palette(wind,20).map(rgb=>'rgb('+rgb.join(',')+')')

// Clockwise angle from screen up, for the compass arrow on a city label.
export function windBearing(point,view){
  const delta=point.lon*radians-view.lon,lat=point.lat*radians
  const u=Math.sin(delta),v=Math.cos(delta),a=Math.sin(lat),b=Math.cos(lat)
  const s=Math.sin(view.lat),c=Math.cos(view.lat)
  const east=Math.sin(point.angle*radians),north=Math.cos(point.angle*radians)
  const depth=a*s+b*v*c,vertical=a*c-b*v*s
  const dz=-north*a*v-east*u,dy=north*b
  const k=(s*dy+c*dz)/(view.d-depth)
  const x=east*v-north*a*u+b*u*k,y=c*dy-s*dz+vertical*k
  return (Math.atan2(x,y)/radians+360)%360
}

// Use chord distances on the unit sphere to keep the same footprint on either
// side of the date line and near the poles. Dense regional samples need less
// extrapolation. Use the second neighbour to tolerate two co-located reports.
function observations(items,windMode){
  const rows=[]
  for(const p of items){
    if(!Number.isFinite(p.lon)||!Number.isFinite(p.lat)||Math.abs(p.lat)>90)continue
    if(windMode?(!Number.isFinite(p.speed)||p.speed<0||!Number.isFinite(p.angle)):!Number.isFinite(p.temp))continue
    const lon=p.lon*radians,lat=p.lat*radians
    const cos=Math.cos(lat),sin=Math.sin(lat),bearing=windMode?p.angle*radians:0
    rows.push({lon,cos,sin,x:cos*Math.sin(lon),z:cos*Math.cos(lon),temp:p.temp,
      east:windMode?p.speed*Math.sin(bearing):0,north:windMode?p.speed*Math.cos(bearing):0})
  }
  for(const row of rows){
    let first=Infinity,second=Infinity
    for(const other of rows){
      if(other===row)continue
      const d=(row.x-other.x)**2+(row.sin-other.sin)**2+(row.z-other.z)**2
      if(d<first){second=first;first=d}
      else if(d<second)second=d
    }
    row.radius2=clamp(2.56*second,chord(.02*radians)**2,chord(maxRadius)**2)
  }
  return rows
}

// Rotate each station and its tangent wind vector into the camera frame once.
// In this frame +y points up, +z towards the camera, north follows the local
// meridian. Screen-space directions are evaluated at the particle afterwards.
function cameraStations(rows,view){
  const sin=Math.sin(view.lat),cos=Math.cos(view.lat)
  const limit=Math.cos(Math.acos(1/view.d)+maxRadius)
  const active=[]
  for(const p of rows){
    const u=Math.sin(p.lon-view.lon),v=Math.cos(p.lon-view.lon)
    const depth=sin*p.sin+cos*p.cos*v
    if(depth<=limit)continue
    const dz=-p.north*p.sin*v-p.east*u,dy=p.north*p.cos
    active.push({
      x:p.cos*u,y:cos*p.sin-sin*p.cos*v,z:depth,
      dx:p.east*v-p.north*p.sin*u,dy:cos*dy-sin*dz,dz:sin*dy+cos*dz,
      scale:1/p.radius2,temp:p.temp
    })
  }
  return active
}

function field(rows,view,windMode){
  const stations=cameraStations(rows,view)
  const d=view.d,f=1/Math.sqrt(d*d-1)
  // Reuse a single result object for the many short-lived pixel samples.
  const result={}
  return (x,y)=>{
    const rr=x*x+y*y
    if(rr>=1)return
    // Same camera ray as unproject(), before conversion to longitude/latitude.
    const h=Math.sqrt(1-rr),scale=1/(f*(d+h))
    const px=x*scale,py=-y*scale,pz=(1+d*h)/(d+h)
    let sum=0,coverage=0,dx=0,dy=0,dz=0,temp=0
    for(let i=0;i<stations.length;i++){
      const s=stations[i]
      const r2=((px-s.x)**2+(py-s.y)**2+(pz-s.z)**2)*s.scale
      if(r2>=1)continue
      // Local inverse-distance weights taper to zero at the support boundary.
      const influence=smooth(1-r2),weight=influence/(r2+.0001)
      coverage+=(1-coverage)*influence
      sum+=weight
      if(windMode){dx+=s.dx*weight;dy+=s.dy*weight;dz+=s.dz*weight}
      else temp+=s.temp*weight
    }
    if(!sum)return
    result.opacity=coverage*clamp((1-rr)*18,0,1)
    if(!windMode){
      result.temp=temp/sum
      return result
    }
    // Project the interpolated velocity onto the local tangent plane, then
    // differentiate the perspective projection. This also handles polar views.
    const normal=dx*px+dy*py+dz*pz
    dx-=normal*px
    dy-=normal*py
    dz-=normal*pz
    const vx=dx+x*f*dz,vy=-dy+y*f*dz
    const length=Math.sqrt(vx*vx+vy*vy)
    result.speed=Math.sqrt(dx*dx+dy*dy+dz*dz)/sum
    if(result.speed<.5||length<.01*sum)return
    result.x=vx/length
    result.y=vy/length
    return result
  }
}

function paintTemperature(ctx,sample,size){
  const image=ctx.createImageData(size,size),data=image.data
  for(let j=0;j<size;j++){
    const y=(2*j+1)/size-1
    for(let i=0;i<size;i++){
      const point=sample((2*i+1)/size-1,y)
      if(!point)continue
      const k=(j*size+i)*4
      const rgb=heatColors[clamp(Math.round((point.temp+10)*4),0,heatColors.length-1)]
      data[k]=rgb[0]
      data[k+1]=rgb[1]
      data[k+2]=rgb[2]
      data[k+3]=155*point.opacity
    }
  }
  ctx.putImageData(image,0,0)
}

// Trace once on a jittered screen lattice. Animation follows the computed
// streamlines without re-evaluating the station field between camera moves.
function streamlines(sample,size){
  const paths=[],spacing=Math.max(13,size/48),step=spacing*.31,scale=2/size
  let seed=991,index=0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let row=0;row<size;row+=spacing){
    for(let col=0;col<size;col+=spacing,index++){
      const x=col+spacing*random(),y=row+spacing*random(),phase=random(),arrow=random()<.22
      const start=sample(x*scale-1,y*scale-1)
      if(!start||start.opacity<.045)continue
      const {x:ux,y:uy,speed,opacity}=start
      const line=[[x,y]]
      for(const sign of [-1,1]){
        let px=x,py=y,dx=ux,dy=uy
        for(let i=0;i<5;i++){
          px+=sign*step*dx
          py+=sign*step*dy
          const next=sample(px*scale-1,py*scale-1)
          if(!next||next.opacity<.045||next.x*dx+next.y*dy<.55)break
          if(sign<0)line.unshift([px,py])
          else line.push([px,py])
          dx=next.x
          dy=next.y
        }
      }
      if(line.length<4)continue
      paths.push({line,index,phase,arrow,opacity,color:windColors[Math.min(60,Math.round(speed))],
        rate:(9+Math.min(70,speed)*.75)/(step*(line.length-1))})
    }
  }
  return paths
}

function stroke(ctx,line,from,to,alpha,arrow){
  const last=line.length-1
  const start=Math.max(0,from)*last,end=Math.min(1,to)*last
  if(end<=start)return
  const i=Math.floor(start),j=Math.ceil(end)
  const a=line[i],b=line[i+1],c=line[j-1],d=line[j]
  const dx=d[0]-c[0],dy=d[1]-c[1],x=d[0]-dx*(j-end),y=d[1]-dy*(j-end)
  ctx.globalAlpha=alpha
  ctx.beginPath()
  ctx.moveTo(a[0]+(b[0]-a[0])*(start-i),a[1]+(b[1]-a[1])*(start-i))
  for(let k=i+1;k<j;k++)ctx.lineTo(line[k][0],line[k][1])
  ctx.lineTo(x,y)
  if(arrow&&to<=1){
    const scale=4.2/Math.hypot(dx,dy),u=dx*scale,v=dy*scale
    ctx.lineTo(x-u-v*.65,y-v+u*.65)
    ctx.moveTo(x,y)
    ctx.lineTo(x-u+v*.65,y-v-u*.65)
  }
  ctx.stroke()
}

function paintWind(ctx,paths,size,phases,elapsed,still){
  ctx.clearRect(0,0,size,size)
  ctx.lineCap=ctx.lineJoin='round'
  ctx.lineWidth=clamp(size/700,1.15,1.65)
  for(const p of paths){
    // Keep phase across reprojections. Multiplying an absolute clock by a
    // changing speed would make the streaks flicker during a pan or zoom.
    const head=still ? .66+p.phase*.28 : ((phases[p.index]??p.phase*1.5)+elapsed*p.rate)%1.5
    if(!still)phases[p.index]=head
    const alpha=p.opacity*(still?1:clamp(Math.min(head,1.5-head)*5,0,1))
    ctx.strokeStyle=p.color
    stroke(ctx,p.line,head-.5,head-.22,.35*alpha,false)
    stroke(ctx,p.line,head-.22,head,.92*alpha,p.arrow||still)
  }
  ctx.globalAlpha=1
}

export function atmosphere(canvas,reduced){
  const ctx=canvas.getContext('2d')
  const phases=[]
  let mode,items,rows=[],sample,paths=[],size=0,still=false,last=0,refine=false
  function resize(pixels){
    if(canvas.width!==pixels||canvas.height!==pixels)canvas.width=canvas.height=pixels
  }
  function heat(pixels){
    resize(pixels)
    paintTemperature(ctx,sample,pixels)
  }
  function update(layer,next,view,diameter){
    if(!ctx)return
    if(!diameter||!next?.length||(layer!=='wind'&&layer!=='wx')){
      if(mode){
        ctx.setTransform(1,0,0,1,0,0)
        ctx.clearRect(0,0,canvas.width,canvas.height)
      }
      mode=items=sample=undefined
      paths=rows=[]
      refine=false
      return
    }
    const isWind=layer==='wind'
    if(items!==next||layer!==mode)rows=observations(next,isWind)
    mode=layer
    items=next
    size=diameter
    sample=field(rows,view,isWind)
    still=reduced.matches
    const now=performance.now(),elapsed=clamp((now-last)/1000,0,.1)
    last=now
    refine=!isWind
    if(!isWind){
      heat(clamp(Math.round(size/5),96,148))
      return
    }
    const pixels=Math.min(2048,Math.round(size*Math.min(globalThis.devicePixelRatio||1,2)))
    resize(pixels)
    ctx.setTransform(pixels/size,0,0,pixels/size,0,0)
    paths=streamlines(sample,size)
    paintWind(ctx,paths,size,phases,elapsed,still)
  }
  function frame(now){
    if(refine&&now-last>100){
      heat(clamp(Math.round(size/2),180,320))
      refine=false
    }
    if(mode!=='wind'||!paths.length)return
    if(still===reduced.matches&&(still||now-last<15))return
    still=reduced.matches
    paintWind(ctx,paths,size,phases,clamp((now-last)/1000,0,.1),still)
    last=now
  }
  return {update,frame}
}
