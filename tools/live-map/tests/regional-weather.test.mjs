import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {regionalWeather} from '../../../src/regional-weather.mjs'
import {project,radians} from '../../../src/projection.mjs'

// Use the very same conversion as the world city pins.
const template=readFileSync(new URL('../template.html',import.meta.url),'utf8')
const source=template.match(/function weatherReading\(current\)\{[\s\S]*?\n\}/)[0]
const weatherReading=Function('weatherCondition','return '+source)(code=>code===3?'Nuageux':null)
const current={temperature_2m:9.6,wind_speed_10m:14.3,wind_direction_10m:210,
  wind_gusts_10m:19,relative_humidity_2m:76,weather_code:3,time:1800000000}
const batch=()=>Array.from({length:25},()=>({current}))
const ok=rows=>({ok:true,json:async()=>rows})
const flush=()=>new Promise(resolve=>setImmediate(resolve))

function setup(t,respond=()=>ok(batch())){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1800000000000})
  const calls=[],updates=[],view={lat:.56,lon:.13,d:1.04}
  t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    calls.push({url:new URL(url,'https://infovisa.test'),signal})
    return respond(calls.length)
  })
  const update=regionalWeather({weatherReading},(points,loading)=>updates.push({points,loading}))
  return {view,calls,updates,update,tick:ms=>t.mock.timers.tick(ms)}
}

test('only a stationary, visible, zoomed weather layer triggers one projected batch',async t=>{
  const {update,view,calls,updates,tick}=setup(t)
  update('risk',view,true)
  update('wx',{...view,d:1.6},true)
  update('wind',view,false)
  tick(1000)
  assert.equal(updates.length,0)
  view.lat=89.8*radians
  for(let i=0;i<5;i++){
    view.lon=(179+i*.2)*radians
    update('wx',view,true)
    tick(700)
  }
  assert.equal(calls.length,0)
  assert.deepEqual(updates,[{points:[],loading:true}])
  update('wx',view,true)
  tick(100)
  await flush()
  assert.equal(calls.length,1)
  const {url}=calls[0]
  assert.equal(url.pathname,'/api/weather')
  assert.equal(url.searchParams.get('timeformat'),'unixtime')
  const lats=url.searchParams.get('latitude').split(',').map(Number)
  const lons=url.searchParams.get('longitude').split(',').map(Number)
  assert.equal(lats.length,25)
  assert.equal(lons.length,25)
  for(let i=0;i<25;i++){
    assert.ok(Math.abs(lons[i])<=180&&Math.abs(lats[i])<=90)
    const [x,y]=project(lons[i]*radians,lats[i]*radians,view)
    assert.ok(Math.abs(x-(i%5-2)*.34)<.0001)
    assert.ok(Math.abs(y-(Math.floor(i/5)-2)*.34)<.0001)
  }
  for(let i=0;i<100;i++)update('wx',view,true)
  tick(5000)
  assert.equal(calls.length,1)
  assert.equal(updates.length,2)
  assert.equal(updates.at(-1).loading,false)
})

test('temperature and wind share readings, skip missing values, and reset on exit',async t=>{
  const rows=batch()
  rows[0]={error:true}
  rows[1]={current:{...current,temperature_2m:null}}
  rows[2]={current:{...current,wind_direction_10m:null}}
  const {update,view,calls,updates,tick}=setup(t,()=>ok(rows))
  update('wx',view,true)
  tick(800)
  await flush()
  const wx=updates.at(-1).points
  assert.equal(wx.length,23)
  const {lat,lon,...sample}=wx[1]
  assert.deepEqual(sample,{temp:9.6,code:3,condition:'Nuageux',angle:30,speed:14.3,
    humidity:76,gust:19,time:1800000000000,label:'10°'})
  update('wind',view,true)
  assert.equal(updates.at(-1).points.length,23)
  assert.equal(updates.at(-1).points[0].label,'14')
  for(const leave of [()=>update('wind',view,false),()=>update('wind',{...view,d:2.4},true),()=>update('quake',view,true)]){
    leave()
    assert.deepEqual(updates.at(-1),{points:[],loading:false})
    update('wx',{...view,lon:view.lon+.001},true)
    assert.equal(updates.at(-1).points,wx)
  }
  tick(900001)
  update('wx',view,true)
  tick(800)
  await flush()
  assert.equal(calls.length,2)
})

test('leaving the viewport cancels timers and late responses cannot overwrite another region',async t=>{
  let release
  const first=new Promise(resolve=>{release=resolve})
  const {update,view,calls,updates,tick}=setup(t,n=>n===1?first:ok(batch()))
  update('wx',view,true)
  tick(750)
  update('wx',view,false)
  tick(1000)
  assert.equal(calls.length,0)
  assert.deepEqual(updates.at(-1),{points:[],loading:false})
  update('wx',view,true)
  tick(800)
  update('wind',view,true)
  assert.equal(calls[0].signal.aborted,false)
  view.lon=2.3
  update('wind',view,true)
  assert.equal(calls[0].signal.aborted,true)
  tick(2000)
  assert.equal(calls.length,1)
  tick(1000)
  await flush()
  assert.equal(calls.length,2)
  const wind=updates.at(-1)
  assert.equal(wind.points[12].label,'14')
  assert.ok(Math.abs(wind.points[12].lon-2.3/radians)<.0001)
  release(ok([]))
  await flush()
  assert.equal(updates.at(-1),wind)
})

test('provider cooldown prevents repeated failed lookups, including after switching layers',async t=>{
  const {update,view,calls,updates,tick}=setup(t,()=>({ok:false,headers:new Headers({'Retry-After':'600'})}))
  update('wx',view,true)
  tick(800)
  await flush()
  assert.deepEqual(updates.at(-1),{points:[],loading:false})
  for(let i=0;i<5;i++){
    tick(60000)
    update(i%2?'wind':'wx',{...view,lon:i},true)
  }
  assert.equal(calls.length,1)
  assert.equal(updates.length,2)
})
