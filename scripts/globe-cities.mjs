// Natural Earth 1:10m Populated Places v5.1.2, public domain.
// https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/
// Manual refresh only: node scripts/globe-cities.mjs [downloaded-file.geojson]
import {readFile, writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const source='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_populated_places_simple.geojson'
const hash='fd3fa867a320cbd5c5b6bb5bc550afeec2939fb2cef688e508007282a55ac42f'
const file=process.argv[2]
const raw=file ? await readFile(file) : await (await fetch(source)).arrayBuffer()
if(createHash('sha256').update(new Uint8Array(raw)).digest('hex')!==hash){
  throw Error('Unexpected Natural Earth data. Check the version and download.')
}

const {features}=JSON.parse(new TextDecoder().decode(raw))
const cities=features.sort((a,b)=>a.properties.scalerank-b.properties.scalerank ||
  b.properties.pop_max-a.properties.pop_max).map(({geometry,properties})=>{
  const [lon,lat]=geometry.coordinates
  const rank=properties.scalerank
  const name=properties.name.normalize('NFC').replace(/\p{Cf}/gu,'').trim().replace(/\s+/g,' ')
  if(!name||!Number.isFinite(lon)||Math.abs(lon)>180||!Number.isFinite(lat)||
     Math.abs(lat)>90||!Number.isInteger(rank)||rank<0||rank>10)throw Error('Invalid city '+name)
  return [name,+lon.toFixed(4),+lat.toFixed(4),rank]
})
const output=new URL('../tools/live-map/design/assets/globe-cities.json',import.meta.url)
await writeFile(output,JSON.stringify(cities)+'\n')
console.log(`Wrote ${cities.length} place labels to ${output.pathname}`)
