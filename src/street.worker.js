import {decodeTile} from './street-data.mjs'

const running=new Map()
let endpoint,queue=[]
async function source(){
  const response=await fetch('https://tiles.openfreemap.org/planet',{credentials:'omit',signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error('Tile metadata unavailable')
  const template=(await response.json()).tiles[0]
  if(!template.startsWith('https://tiles.openfreemap.org/planet/'))throw Error('Invalid tile host')
  return template
}
async function request(tile){
  const {key,x,y,z,lang}=tile
  const controller=new AbortController()
  running.set(key,controller)
  const timeout=setTimeout(()=>controller.abort(),16000)
  try{
    endpoint??=source().catch(err=>{endpoint=null;throw err})
    const url=(await endpoint).replace('{x}',x).replace('{y}',y).replace('{z}',z)
    const response=await fetch(url,{credentials:'omit',signal:controller.signal})
    if(!response.ok)throw Error('No tile')
    const bytes=await response.arrayBuffer()
    const result=decodeTile(new Uint8Array(bytes),tile,lang)
    self.postMessage({key,result},Object.values(result.groups).map(a=>a.buffer))
  }catch{
    if(!controller.signal.aborted||queue.some(t=>t.key===key))self.postMessage({key,failed:true})
  }finally{
    clearTimeout(timeout)
    running.delete(key)
    pump()
  }
}
function pump(){
  while(running.size<5&&queue.length){
    const tile=queue.shift()
    if(!running.has(tile.key))request(tile)
  }
}
self.onmessage=({data})=>{
  queue=data
  for(const [key,controller] of running)if(!data.some(t=>t.key===key))controller.abort()
  pump()
}
