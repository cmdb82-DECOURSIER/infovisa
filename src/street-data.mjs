import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'

const kinds={
  motorway:8,trunk:8,primary:7,secondary:6,tertiary:5,
  minor:4,service:3,path:2,track:2,pedestrian:3
}
const ranks={city:0,town:1,village:2,hamlet:3,suburb:4,neighbourhood:5,isolated_dwelling:6}

// Decode away from the render thread. Transfer only visible classes, coordinates
// and useful names. Tile buffers may contain parts outside the tile itself.
export function decodeTile(bytes,{x,y,z},lang){
  const layers=new VectorTile(new Pbf(bytes)).layers
  const n=2**z, groups={},places=[],names=[]
  const longitude=x=>x/n*360-180
  const latitude=y=>Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI
  for(const key of ['water','landcover','building','waterway','boundary','transportation','transportation_name','place']){
    const layer=layers[key]
    if(!layer||((key==='building'||key==='landcover')&&z<12))continue
    for(let i=0;i<layer.length;i++){
      const feature=layer.feature(i),props=feature.properties,cls=props.class
      let style=key
      const isPlace=key==='place',isName=key==='transportation_name'
      if(isPlace&&!(cls in ranks))continue
      if(key==='transportation'||isName){
        const level=kinds[cls]
        if(!level||feature.type!==2||(level<=3&&z<13)||(level===2&&z<14))continue
        if(isName&&(level<4||z<11))continue
        style='road'+level
      }
      if(key==='boundary'&&props.admin_level>6)continue
      if(key==='landcover'&&cls!=='wood'&&cls!=='grass')continue
      if(key==='waterway'&&z<11&&cls!=='river')continue
      const label=props['name:'+lang]||props.name||props['name:latin']||props.ref
      if((isPlace||isName)&&!label)continue
      const e=feature.extent
      for(const path of feature.loadGeometry()){
        if(!path.length)continue
        if(isPlace||isName){
          const p=path[path.length>>1]
          if(p.x<0||p.y<0||p.x>=e||p.y>=e)continue
          const a=path[0],b=path[path.length-1]
          const lon=longitude(x+p.x/e),lat=latitude(y+p.y/e)
          if(isPlace)places.push([label,lon,lat,ranks[cls]])
          else if(Math.hypot(b.x-a.x,b.y-a.y)>e*.08)names.push([label,lon,lat,kinds[cls]])
          continue
        }
        const points=groups[style]??=[]
        for(const p of path)points.push(longitude(x+p.x/e),latitude(y+p.y/e))
        points.push(NaN,NaN)
      }
    }
  }
  for(const key in groups)groups[key]=new Float64Array(groups[key])
  return {groups,places,names}
}
