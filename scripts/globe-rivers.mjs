// Natural Earth 1:10m, public domain. The Europe supplement adds the Sûre and Sarre.
// node scripts/globe-rivers.mjs [directory containing both original GeoJSON files]
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const source='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
const output=new URL('../tools/live-map/design/assets/globe-rivers.json',import.meta.url)
const lines=[],junctions=new Set()

for(const name of ['ne_10m_rivers_lake_centerlines.geojson','ne_10m_rivers_europe.geojson']){
  let geo
  if(process.argv[2])geo=JSON.parse(await readFile(join(process.argv[2],name),'utf8'))
  else{
    const response=await fetch(source+name)
    if(!response.ok)throw Error(name+' HTTP '+response.status)
    geo=await response.json()
  }
  for(const {properties,geometry} of geo.features){
    // Omit seasonal channels and the artificial connections across open lakes.
    if(properties.featurecla!=='River')continue
    const {type,coordinates}=geometry
    if(type!=='LineString'&&type!=='MultiLineString')throw Error('Unexpected '+type)
    for(const line of type==='LineString'?[coordinates]:coordinates){
      junctions.add(String(line[0]))
      junctions.add(String(line.at(-1)))
      lines.push(line)
    }
  }
}

// Douglas-Peucker on each individual part, retaining tributary junctions and
// every original bend in the Luxembourg region. Never join separate paths.
function simplify(line){
  const result=[]
  function push([lon,lat]){
    const x=+lon.toFixed(3),y=+lat.toFixed(3),prev=result.at(-1)
    if(prev&&Math.abs(prev[0]-x)>180)throw Error('Unsplit date-line crossing')
    if(!prev||prev[0]!==x||prev[1]!==y)result.push([x,y])
  }
  function visit(start,end){
    const [x,y]=line[start],dx=line[end][0]-x,dy=line[end][1]-y
    const length2=dx*dx+dy*dy
    let split=0,max=.015**2
    for(let i=start+1;i<end;i++){
      const u=line[i][0]-x,v=line[i][1]-y
      const t=length2?Math.min(1,Math.max(0,(u*dx+v*dy)/length2)):0
      const d=(u-t*dx)**2+(v-t*dy)**2
      if(d>max){split=i;max=d}
    }
    if(!split&&length2>1&&end>start+1)split=Math.floor((start+end)/2)
    if(split){visit(start,split);visit(split,end)}
    else push(line[end])
  }
  push(line[0])
  if(String(line[0])===String(line.at(-1))){
    line.slice(1).forEach(push)
    return result
  }
  let start=0
  for(let i=1;i<line.length;i++){
    const [x,y]=line[i]
    if(junctions.has(String(line[i]))||(x>=5&&x<=8&&y>=48&&y<=51)){
      visit(start,i)
      start=i
    }
  }
  return result
}
const rivers=lines.map(simplify).filter(line=>line.length>1)
const json=JSON.stringify(rivers)
await writeFile(output,json)
console.log(rivers.length,'river paths,',json.length,'bytes')
