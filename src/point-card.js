import {clamp} from './projection.mjs'

const met='https://api.met.no/weatherapi/locationforecast/2.0/documentation'
const labels={
  fr:{wind:'Vent',from:'Provenance',gust:'Rafales',temp:'Température',humidity:'Humidité',rain:'Précipitations',pressure:'Pression',depth:'Profondeur',cached:'En cache'},
  en:{wind:'Wind',from:'From',gust:'Gusts',temp:'Temperature',humidity:'Humidity',rain:'Precipitation',pressure:'Pressure',depth:'Depth',cached:'Cached'},
  de:{wind:'Wind',from:'Aus',gust:'Böen',temp:'Temperatur',humidity:'Luftfeuchte',rain:'Niederschlag',pressure:'Luftdruck',depth:'Tiefe',cached:'Im Cache'},
  es:{wind:'Viento',from:'Procedencia',gust:'Ráfagas',temp:'Temperatura',humidity:'Humedad',rain:'Precipitación',pressure:'Presión',depth:'Profundidad',cached:'En caché'},
  pt:{wind:'Vento',from:'Origem',gust:'Rajadas',temp:'Temperatura',humidity:'Humidade',rain:'Precipitação',pressure:'Pressão',depth:'Profundidade',cached:'Em cache'}
}
const flags=code=>String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))
const coords=(lon,lat,lang)=>[lat,lon].map(n=>n.toLocaleString(lang,{minimumFractionDigits:2,maximumFractionDigits:2})+'°').join('  ·  ')
const valid=url=>/^https?:\/\//i.test(url)
function node(tag,cls='',content=''){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  el.textContent=content
  return el
}
function link(url,title){
  const a=document.createElement('a')
  a.href=url
  a.target='_blank'
  a.rel='noopener noreferrer'
  a.textContent=title
  return a
}
async function json(url,signal){
  const response=await fetch(url,{signal})
  if(!response.ok)throw Error(response.status)
  return response.json()
}

// The quick view describes the actual coordinates. The detailed country
// dialog has its own forecast for the capital and its own news feed.
export function pointCard(atlas,data,onClose){
  const lang=document.documentElement.lang,words=labels[lang]||labels.en
  const card=atlas.querySelector('.atlas-pop'),dot=atlas.querySelector('.earth-target')
  const $=s=>card.querySelector(s)
  const title=$('#point-title'),location=$('.point-location'),facts=$('.point-facts')
  const weather=$('.point-weather'),report=$('.point-report'),text=card.dataset
  const details=$('[data-point-details]'),alerts=$('[data-point-alerts]'),file=$('[data-point-case]')
  const nearby=$('[data-point-nearby]'),source=$('[data-point-source]')
  const dispatch=(name,detail)=>document.dispatchEvent(new CustomEvent('infovisa:'+name,{detail}))
  let controller,timeout,clock,point,anchor
  $('[data-close-point]').onclick=()=>onClose(true)
  details.onclick=()=>data.openCountry(point.country)
  alerts.onclick=()=>dispatch('news-open',point.country.a3)
  file.onclick=()=>dispatch('official-case',point.item.id)
  nearby.onclick=()=>dispatch('nearby-open-news')

  function attribution(time,provider,zone='UTC'){
    const meta=node('div','point-attribution')
    if(Number.isFinite(time)){
      const date=new Date(time)
      const stamp=node('time','',date.toLocaleString(lang,{
        timeZone:zone,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
      })+(zone==='UTC'?' UTC':''))
      stamp.dateTime=date.toISOString()
      stamp.title=zone
      meta.append(stamp)
    }
    meta.append(provider)
    return meta
  }

  function reportEvent(layer,item){
    const quake=layer==='quake'
    facts.textContent=(quake?item.place:item.name)||''
    const magnitude=item.magnitudeValue,unit=item.magnitudeUnit
    if(quake&&Number.isFinite(item.depth)){
      facts.append(node('div','point-depth',words.depth+' · '+item.depth.toLocaleString(lang,{maximumFractionDigits:1})+' km'))
    }else if(Number.isFinite(magnitude)){
      const label=item.category==='severeStorms'?words.wind+' · ':''
      const speed=label&&unit==='kts'?' · '+Math.round(magnitude*1.852).toLocaleString(lang)+' km/h':''
      facts.append(node('div','point-depth',label+magnitude.toLocaleString(lang)+(unit?' '+unit:'')+speed))
    }
    weather.replaceChildren(attribution(item.time,quake?'USGS':'NASA EONET'))
  }

  function forecast(reading,wind,zone='UTC',hourly,stale=false){
    const {temp,speed,angle,gust,humidity,condition,time,rain}=reading
    const view=node('div','point-forecast')
    const summary=node('div','point-summary')
    const primary=wind?speed:temp
    if(Number.isFinite(primary)){
      const figure=node('strong','',Math.round(primary))
      figure.append(node('small','',wind?' km/h':' °C'))
      summary.append(figure)
    }
    if(wind&&Number.isFinite(angle)&&speed>0){
      const from=Math.round(angle+180)%360
      const compass=lang==='en'?'N NE E SE S SW W NW':lang==='de'?'N NO O SO S SW W NW':'N NE E SE S SO O NO'
      const bearing=compass.split(' ')[Math.round(from/45)%8]
      const direction=node('span','point-direction',words.from)
      direction.append(node('b','',bearing+' · '+from+'°'))
      summary.append(direction)
    }else if(condition)summary.append(node('span','',condition))
    if(summary.childElementCount)view.append(summary)

    const metrics=node('dl','point-metrics')
    function metric(name,value,unit,fraction=0){
      if(!Number.isFinite(value))return
      const row=node('div')
      row.append(node('dt','',name),node('dd','',value.toLocaleString(lang,{maximumFractionDigits:fraction})+' '+unit))
      metrics.append(row)
    }
    if(!wind)metric(words.wind,speed,'km/h')
    metric(words.gust,gust,'km/h')
    if(wind)metric(words.temp,temp,'°C')
    metric(words.humidity,humidity,'%')
    metric(words.rain,rain,'mm/h',1)
    if(metrics.childElementCount<4)metric(words.pressure,reading.pressure,'hPa')
    if(metrics.childElementCount)view.append(metrics)

    const hours=node('div','point-hours')
    const values=wind?hourly?.wind_speed_10m:hourly?.temperature_2m
    if(Array.isArray(values)&&Array.isArray(hourly.time)){
      const format=new Intl.DateTimeFormat(lang,{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
      for(let i=0;i<hourly.time.length&&hours.childElementCount<4;i++){
        const ts=hourly.time[i],value=values[i]
        if(!Number.isFinite(ts)||!Number.isFinite(value)||ts*1000<=time)continue
        const cell=node('div')
        cell.append(node('time','',format.format(ts*1000)),node('b','',Math.round(value)+(wind?' km/h':'°C')))
        hours.append(cell)
      }
    }
    if(hours.childElementCount)view.append(hours)
    if(!view.childElementCount)return false
    const source=link(met,'MET Norway')
    if(stale)source.prepend(words.cached+' · ')
    view.append(attribution(time,source,zone))
    weather.replaceChildren(view)
    return true
  }

  async function conditions({lon,lat,item,layer},signal,detailed){
    const wind=layer==='wind'
    const preview=detailed&&item&&forecast(item,wind)
    if(!preview)weather.textContent=text.weather
    const query=new URLSearchParams({latitude:lat.toFixed(3),longitude:lon.toFixed(3),
      current:'temperature_2m,wind_speed_10m',timezone:'auto'})
    if(detailed){
      query.set('current','temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,precipitation,pressure_msl')
      query.set('hourly',wind?'wind_speed_10m':'temperature_2m')
      query.set('forecast_hours','5')
      query.set('timeformat','unixtime')
    }
    try{
      const {current,timezone,hourly,source}=await json('/api/weather?'+query,signal)
      if(signal.aborted)return
      if(detailed){
        const reading=data.weatherReading(current)
        reading.rain=current.precipitation
        reading.pressure=current.pressure_msl
        // A partial response can fill gaps without discarding the marker's
        // readings, provided both forecasts describe the same hour.
        if(item&&reading.time!=null&&reading.time===item.time){
          for(const key of Object.keys(reading))reading[key]??=item[key]
        }
        if(!forecast(reading,wind,timezone,hourly,source?.stale))throw Error('Missing forecast')
      }else{
        const {temperature_2m:temp,wind_speed_10m:speed}=current
        if(!Number.isFinite(temp)&&!Number.isFinite(speed))throw Error('Missing forecast')
        const metrics=[]
        if(Number.isFinite(temp))metrics.push(Math.round(temp)+' °C')
        if(Number.isFinite(speed))metrics.push(text.wind+' '+Math.round(speed)+' km/h')
        weather.replaceChildren(metrics.join(' · '),link(met,'MET Norway'))
      }
      if(timezone){
        const formatter=new Intl.DateTimeFormat(lang,{timeZone:timezone,hour:'2-digit',minute:'2-digit'})
        const time=document.createElement('time')
        time.title=text.time+' · '+timezone
        const update=()=>{time.textContent=formatter.format(new Date())}
        update()
        location.append(' · ',time)
        clock=setInterval(update,15000)
      }
    }catch{if(signal===controller?.signal&&!preview)weather.textContent=text.unavailable}
  }

  async function headline(country,signal){
    const params=new URLSearchParams({lang:text.language,q:'"'+country.fr+'"'})
    try{
      const {items}=await json('/api/news?'+params,signal)
      const story=items.find(a=>a.title&&valid(a.url))
      if(signal.aborted||!story)return
      const a=link(story.url,story.title)
      a.title=story.title
      const meta=document.createElement('small')
      meta.textContent=[story.source,Number.isFinite(story.date)&&new Date(story.date).toLocaleDateString(lang,{day:'numeric',month:'short'})].filter(Boolean).join(' · ')
      report.replaceChildren(meta,a)
    }catch{ /* The point and country details remain available offline. */ }
  }

  function show(selection){
    hide()
    card.scrollTop=0
    point=selection
    const {country,lon,lat,item,layer}=point
    const news=country&&data.layers.risk.find(p=>p.iso===country.a3)
    const marked=item&&layer!=='risk'
    const detailed=layer==='wx'||layer==='wind'
    const label=country?flags(country.a2)+' '+country.fr:text.point
    title.textContent=selection.city||((marked&&item.title)?item.title:label)
    location.textContent=coords(lon,lat,lang)
    facts.textContent=selection.city&&country?label:detailed?'':marked ? item.subtitle||'' : [
      country?.cap&&text.capital+' · '+country.cap,
      country&&atlas.querySelector('#advisory').checked&&data.riskName(country)
    ].filter(Boolean).join(' · ')
    details.hidden=!country
    alerts.hidden=!news
    file.hidden=layer!=='pan'
    nearby.hidden=layer!=='nearby'
    source.hidden=!valid(item?.url)||layer==='pan'
    if(!source.hidden)source.href=item.url
    report.textContent=''
    weather.textContent=''
    controller=new AbortController()
    timeout=setTimeout(()=>controller?.abort(),12000)
    if(detailed)conditions(point,controller.signal,true)
    else if(marked&&(layer==='quake'||layer==='event'))reportEvent(layer,item)
    else if(!marked){
      conditions(point,controller.signal,false)
      if(news?.headline&&valid(news.url)){
        const meta=document.createElement('small')
        meta.textContent=news.source+' · '+new Date(news.publishedAt).toLocaleString(lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
        const article=link(news.url,news.headline)
        article.title=news.headline
        report.replaceChildren(meta,article)
      }else if(news)report.textContent=news.subtitle
      else if(country)headline(country,controller.signal)
    }
    card.classList.toggle('has-actions',!!card.querySelector('.point-actions > :not([hidden])'))
    atlas.classList.add('has-point')
  }

  // Keep the tap visible. On small screens the card flips above or below the
  // point. On wide screens it can also sit to the side near the horizon.
  function position(x,y){
    if(!point)return
    if(!Number.isFinite(x)||!Number.isFinite(y)){
      card.hidden=dot.hidden=true
      anchor=null
      return
    }
    anchor=[x,y]
    card.hidden=dot.hidden=false
    dot.style.left=x+'px'
    dot.style.top=y+'px'
    const box=atlas.getBoundingClientRect(),expanded=atlas.classList.contains('expanded')
    const stage=atlas.querySelector('.atlas-stage').getBoundingClientRect()
    const inset=12, gap=24
    const top=Math.max(inset,(expanded?0:document.querySelector('.iv-nav').offsetHeight)-box.top+inset)
    const bottom=Math.min(box.height-inset,innerHeight-box.top-inset)
    const width=card.offsetWidth
    const left=expanded||atlas.classList.contains('exploring')||stage.top>box.top+1?inset:Math.min(box.width-width-inset,box.width*.444)
    const toolbar=atlas.querySelector('.atlas-tools').getBoundingClientRect()
    const roomAbove=y-gap-top
    const roomBelow=Math.min(bottom,toolbar.top-box.top-10)-gap-y
    const side=x-gap-width>=left||x+gap+width<=box.width-inset
    // Reserve room for the incoming headline so loading it cannot shift the
    // card from one side of the pin to the other.
    const preferred=Math.max(card.scrollHeight+2,weather.textContent?278:145)
    const above=roomBelow<preferred&&roomAbove>roomBelow
    const beside=side&&Math.max(roomBelow,roomAbove)<preferred
    const maxHeight=beside?bottom-top:Math.max(roomAbove,roomBelow)
    card.style.maxHeight=Math.max(130,maxHeight)+'px'
    const height=card.offsetHeight
    let cx=clamp(x-width/2,left,box.width-width-inset),cy
    if(beside){
      cx=x-gap-width>=left?x-gap-width:x+gap
      cy=clamp(y-height/2,top,bottom-height)
    }else cy=above?y-height-gap:y+gap
    card.style.left=cx+'px'
    card.style.top=clamp(cy,inset,box.height-height-inset)+'px'
  }

  function hide(){
    controller?.abort()
    controller=anchor=point=null
    clearTimeout(timeout)
    clearInterval(clock)
    card.hidden=dot.hidden=true
    atlas.classList.remove('has-point')
  }
  new ResizeObserver(()=>{if(anchor)position(...anchor)}).observe(card)
  return {show,hide,position}
}
