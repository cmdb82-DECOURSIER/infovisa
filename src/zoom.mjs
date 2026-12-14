import {clamp} from './projection.mjs'

// Same ray as unproject(), before rotating into geographic coordinates.
// Rationalising the intersection keeps the scale accurate at high zoom.
function ray(x,y,h,d){
  const scale=Math.sqrt(d*d-1)/(d+h)
  return {east:x*scale,up:-y*scale,depth:(1+d*h)/(d+h)}
}

export function zoomAt(view,x,y,d){
  const rr=x*x+y*y
  if(d===view.d||rr===0||rr>1+Number.EPSILON)return {...view,d}
  const h=Math.sqrt(Math.max(0,1-rr))
  const before=ray(x,y,h,view.d), after=ray(x,y,h,d)
  const c=Math.cos(view.lat),s=Math.sin(view.lat)
  const north=before.up*c+before.depth*s
  const forward=before.depth*c-before.up*s

  // Latitude rotates the up/depth plane. Preserve the anchor's north
  // component and keep the same side of the pole when two solutions exist.
  // Zooming out can make its polar circle too small for the new east offset.
  // At that limit the nearest attainable latitude has zero forward component.
  const remaining=forward*forward+(before.east-after.east)*(before.east+after.east)
  const nextForward=(forward<0?-1:1)*Math.sqrt(Math.max(0,remaining))
  const tilt=Math.atan2(north,nextForward)-Math.atan2(after.up,after.depth)
  const lat=clamp(tilt,-Math.PI/2,Math.PI/2)

  // At a pole the meridian is undefined. Retain the heading rather than
  // spinning the globe by half a turn to follow the other latitude solution.
  if(x===0)return {lon:view.lon,lat,d}
  const z=lat===tilt?nextForward:after.depth*Math.cos(lat)-after.up*Math.sin(lat)
  const heading=view.lon+Math.atan2(before.east,forward)-Math.atan2(after.east,z)
  return {lon:Math.atan2(Math.sin(heading),Math.cos(heading)),lat,d}
}
