const cities=[
  ['LU',49.61,6.13],['PT',38.72,-9.14],['GB',51.51,-.13],['IT',41.9,12.5],['TR',41,29],
  ['SE',59.33,18.07],['EG',30.04,31.24],['MA',33.57,-7.59],['NG',6.5,3.38],['SA',24.7,46.6],
  ['RU',55.76,37.62],['KZ',43.2,76.8],['IS',64.15,-21.94],['IE',53.35,-6.27],
  ['IN',28.61,77.21],['CN',39.9,116.4],['JP',35.68,139.69],['TH',13.76,100.5],['ID',-6.2,106.8],
  ['AU',-33.87,151.21],['NZ',-36.85,174.76],['SG',1.35,103.82],['KR',37.6,126.98],
  ['ZA',-26.2,28.05],['KE',-1.29,36.82],['SN',14.72,-17.47],['AO',-8.84,13.23],
  ['BR',-23.55,-46.63],['AR',-34.6,-58.38],['PE',-12,-77],['CO',4.71,-74.07],
  ['MX',19.43,-99.13],['US',40.71,-74.01],['US',34.05,-118.24],['CA',45.5,-73.57],
  ['CA',49.28,-123.12],['US',21.31,-157.85],['FI',60.17,24.94],['FR',48.86,2.35],['DE',52.52,13.4]
]

export function globeMarkers(data){
  const byISO=new Map(data.countries.map(country=>[country.a3,country]))
  const byCode=new Map(data.countries.map(country=>[country.a2,country]))
  const local=cities.map(([code,lat,lon])=>{
    const country=byCode.get(code)
    return {country,lon,lat,title:country.fr,layer:'risk',highlight:code==='LU'}
  })
  const others=data.countries.filter(c=>!local.some(city=>city.country===c))
    .map(country=>({country,lon:country.ll[1],lat:country.ll[0],title:country.fr,layer:'risk',minor:true}))
  return ()=>{
    const layer=data.activeLayer
    const pins=data.layers[layer].map(item=>({...item,country:byISO.get(item.iso),item,layer}))
    const nearby=data.layers.nearby.map(item=>({...item,item,layer:'nearby'}))
    if(layer!=='risk')return [...nearby,...pins]
    const lux=local[0],luxNews=pins.find(p=>p.iso==='LUX')
    const rank={breaking:0,live:1,recent:2}
    const alerts=pins.filter(p=>p!==luxNews).sort((a,b)=>rank[a.kind]-rank[b.kind])
    return [...nearby,{...lux,kind:luxNews?.kind,item:luxNews},...alerts,
      ...local.slice(1).filter(p=>!alerts.some(a=>a.country===p.country)),...others.filter(p=>!alerts.some(a=>a.country===p.country))]
  }
}
const symbols={
  clear:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  cloud:'M6 17a4 4 0 0 1-.7-8A6 6 0 0 1 17 9a4 4 0 1 1 1 8Z',
  rain:'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 1 1 1 7ZM8 17l-2 4m7-4-2 4m7-4-2 4',
  snow:'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4M17 6l-1 4 4 1',
  storm:'M13 2 4 14h7l-1 8 10-13h-8Z',
  fog:'M2 7h15m-12 5h17M2 17h15',
  arrow:'M12 21V3M5 10l7-7 7 7',
  wildfires:'M12 22c-6 0-9-6-7-11 0 2 2 3 3 3-1-5 5-7 3-12 6 4 8 9 7 12l2-3c2 6-2 11-8 11Zm0-1c-4-1-2-5 1-8 0 3 5 6-1 8Z',
  volcanoes:'M2 21 9 9h6l7 12Zm5-8 4 2 3-2 3 2M12 5V2m-5 4L5 4m12 2 2-2',
  severeStorms:'M18 2C7 3 4 11 8 15c4 5 12 1 12-6M6 22c11-1 14-9 10-13C12 4 4 8 4 15M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  floods:'M2 7q3-3 6 0t6 0 7 0M2 12q3-3 6 0t6 0 7 0M2 17q3-3 6 0t6 0 7 0',
  other:'M12 3 2 21h20ZM12 10v4m0 3v.2'
}
function symbol(document,name){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('fill','none')
  path.setAttribute('stroke','currentColor')
  path.setAttribute('stroke-width','2')
  path.setAttribute('stroke-linecap','round')
  path.setAttribute('stroke-linejoin','round')
  path.setAttribute('d',symbols[name]||symbols.other)
  svg.append(path)
  return svg
}
function sky(code){
  if(code<=1)return 'clear'
  if(code<=3)return 'cloud'
  if(code<=48)return 'fog'
  if(code>=95)return 'storm'
  if((code>=71&&code<=77)||code===85||code===86)return 'snow'
  return 'rain'
}
export function markerButton(document,point,activate){
  const button=document.createElement('button')
  button.type='button'
  button.className='earth-pin'+(point.highlight?' highlight':'')
  button.hidden=true
  button.dataset.layer=point.layer
  const coordinates=point.lat?.toFixed(2)+'° · '+point.lon?.toFixed(2)+'°'
  const title=point.title||coordinates
  const detail=point.layer==='wind'?point.label+' km/h':point.layer==='wx'?[point.label+'C',point.condition].filter(Boolean).join(' · '):point.name||point.place
  button.setAttribute('aria-label',[title,detail].filter(Boolean).join(' · '))
  if(point.kind&&point.layer==='risk'){
    button.dataset.newsKind=point.kind
    button.dataset.newsCountry=point.country.a3
    if(point.kind==='breaking'){
      const urgent=document.createElement('b')
      urgent.textContent='!'
      button.append(urgent)
    }
  }
  if(point.layer==='event'||point.layer==='quake'){
    const tag=document.createElement('b')
    if(point.layer==='event'){
      const shades={wildfires:'#ff9759',volcanoes:'#ff746d',severeStorms:'#96dbff',floods:'#5fe6d4'}
      button.style.setProperty('--spot',shades[point.category]||'#cdb0ff')
      tag.append(symbol(document,point.category))
    }else{
      tag.textContent='M'+point.m.toFixed(1)
      button.style.setProperty('--spot',point.m>=6?'#ff625e':point.m>=5?'#ff9b55':'#ffd182')
    }
    button.append(tag)
  }else if(point.label){
    const value=document.createElement('b')
    value.textContent=point.label
    if(point.layer==='wind'&&Number.isFinite(point.angle)){
      const arrow=document.createElement('i')
      arrow.append(symbol(document,'arrow'))
      button.style.setProperty('--reading',point.speed>=60?'#ffd25c':point.speed>=40?'#b9ef9c':point.speed>=20?'#4be7da':'#7ceaff')
      arrow.style.transform='rotate('+point.angle+'deg)'
      value.prepend(arrow)
    }else if(point.layer==='wx'){
      button.style.setProperty('--reading',point.temp>=30?'#ff9a49':point.temp>=20?'#f8df72':point.temp>=10?'#44dfc9':'#73d3ff')
      if(Number.isFinite(point.code))value.prepend(symbol(document,sky(point.code)))
    }
    button.append(value)
  }
  const label=document.createElement('span')
  label.textContent=point.name||point.place||title
  button.append(label)
  // Mouse/touch are handled by pointer capture on the globe, so dragging may
  // begin on any pin. Keyboard and assistive activation still use click.
  button.onclick=e=>{if(e.detail===0)activate(point)}
  return button
}
