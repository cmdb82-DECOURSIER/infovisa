// Natural Earth 1:10m Roads, public domain.
// https://www.naturalearthdata.com/downloads/10m-cultural-vectors/roads/
// node scripts/globe-roads.mjs [local path to ne_10m_roads.geojson]
import {readFile,writeFile} from 'node:fs/promises'

const source='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_roads.geojson'
const output=new URL('../tools/live-map/design/assets/globe-roads.json',import.meta.url)
async function load(file){
  if(file)return JSON.parse(await readFile(file,'utf8'))
  const response=await fetch(source)
  if(!response.ok)throw Error('Natural Earth roads HTTP '+response.status)
  return response.json()
}

// Some ferry routes have featurecla=Road. Keep only the terrestrial classes.
// For unclassified roads the source's scale rank determines prominence.
function tier(p){
  if(p.featurecla!=='Road'||p.ignore||p.question)return
  if(!['Major Highway','Secondary Highway','Beltway','Bypass','Road','Unknown'].includes(p.type))return
  if(p.expressway)return 0
  if(p.type==='Major Highway'||p.type==='Secondary Highway'||p.scalerank<=4)return 1
  return 2
}

// Preserve network junctions and the full source geometry near Luxembourg.
// Douglas-Peucker distances are in degrees. Snap only the output to millidegrees.
const endpoints=new Set()
function simplify(line){
  const points=[]
  function push([lon,lat]){
    const x=Math.round(lon*1000),y=Math.round(lat*1000),last=points.at(-1)
    if(last&&Math.abs(last[0]-x)>180000)throw Error('Unsplit date-line crossing')
    if(!last||last[0]!==x||last[1]!==y)points.push([x,y])
  }
  function visit(a,b){
    const [x,y]=line[a],dx=line[b][0]-x,dy=line[b][1]-y
    const length2=dx*dx+dy*dy
    let split=0,max=.003**2
    for(let i=a+1;i<b;i++){
      const u=line[i][0]-x,v=line[i][1]-y
      const t=length2?Math.max(0,Math.min(1,(u*dx+v*dy)/length2)):0
      const distance2=(u-t*dx)**2+(v-t*dy)**2
      if(distance2>max){split=i;max=distance2}
    }
    if(split){visit(a,split);visit(split,b)}
    else push(line[b])
  }
  push(line[0])
  let start=0
  for(let i=1;i<line.length;i++){
    const [x,y]=line[i]
    if(endpoints.has(String(line[i]))||(x>=5&&x<=8&&y>=48&&y<=51)){
      visit(start,i)
      start=i
    }
  }
  return points
}

// Encoded polyline deltas, longitude then latitude. The alphabet starts at
// ASCII 63, so a semicolon safely separates the original independent parts.
function encode(delta){
  let value=delta<0?~(delta<<1):delta<<1,text=''
  while(value>=32){
    text+=String.fromCharCode(95+(value&31))
    value>>>=5
  }
  return text+String.fromCharCode(63+value)
}
const groups=new Map()
function add(line,tier){
  // Keep each chunk intact, sharing a vertex at each cut. A group's bounding
  // box may extend past its grid cell, so no road is lost at the viewport edge.
  for(let i=0;i<line.length-1;i+=32){
    const [lon,lat]=line[i],key=[Math.floor(lon/3000),Math.floor(lat/3000)].join()
    if(!groups.has(key))groups.set(key,[lon,lat,lon,lat,'','',''])
    const group=groups.get(key)
    let text='',prevX=0,prevY=0
    for(const [x,y] of line.slice(i,i+33)){
      text+=encode(x-prevX)+encode(y-prevY)
      prevX=x
      prevY=y
      group[0]=Math.min(group[0],x)
      group[1]=Math.min(group[1],y)
      group[2]=Math.max(group[2],x)
      group[3]=Math.max(group[3],y)
    }
    group[4+tier]+=(group[4+tier]?';':'')+text
  }
}

const {features}=await load(process.argv[2])
const roads=[]
for(const {properties,geometry} of features){
  const level=tier(properties)
  if(level===undefined)continue
  const {type,coordinates}=geometry
  if(type!=='LineString'&&type!=='MultiLineString')throw Error('Unexpected '+type)
  for(const line of type==='LineString'?[coordinates]:coordinates){
    endpoints.add(String(line[0]))
    endpoints.add(String(line.at(-1)))
    roads.push({line,level})
  }
}
for(const {line,level} of roads)add(simplify(line),level)
const json=JSON.stringify([...groups.values()])
await writeFile(output,json)
console.log(roads.length,'road parts,',groups.size,'spatial groups,',json.length,'bytes')
