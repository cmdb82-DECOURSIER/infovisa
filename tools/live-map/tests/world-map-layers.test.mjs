import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import {pointCard} from '../../../src/point-card.js';

const require=createRequire(import.meta.url);
const messages=require('../i18n.js');
const landing=require('../landing.cjs');
const template=await fs.readFile(new URL('../template.html',import.meta.url),'utf8');
const country={a3:'LUX',a2:'LU',fr:'Luxembourg',en:'Luxembourg',n:'442',ll:[49.75,6.17]};
const coordinates=[6.13,49.61];
const clock='2026-11-25T07:00';
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function fixture(t,{lang='fr',weather=[],quakes=[],events=[],cases=[]}={}){
  // Inject the same data tokens as build.js, without building any pages or contacting a provider.
  const source=template.slice(template.indexOf('const TOPO='),template.indexOf('</script>',template.indexOf('const TOPO=')));
  const data={
    TOPO:{objects:{countries:{}}}, COUNTRIES:[country], RISK:{LUX:1}, REASONS:{},
    S:{...messages[lang],lang}, CITIES:[['Luxembourg',49.61,6.13],['Paris',48.86,2.35]]
  };
  const script=source.replace('/*__RISKDATE__*/','2026-11-13')
    .replace(/\/\*__([A-Z]+)__\*\//g,(_,key)=>JSON.stringify(data[key]));
  const opening=landing(lang,messages[lang]);
  const html=template.replace('{{landing}}',opening.landing).replace('{{credits}}',opening.credits)
    .replace(/\{\{(\w+)\}\}/g,(token,key)=>data.S[key]??token);
  const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://test.invalid/'});
  t.after(()=>dom.window.close());
  const w=dom.window,doc=w.document,q=s=>doc.querySelector(s),updates=[];
  const feature={id:'442'};
  w.topojson={feature:()=>({features:[feature]})};
  w.d3={geoContains:(f,ll)=>f===feature && ll===coordinates};
  w.AbortController=AbortController;
  w.fetch=async url=>{
    if(url.includes('uap-cases.json'))return Response.json({cases});
    if(url.includes('earthquake.usgs.gov'))return Response.json({features:quakes});
    if(url.includes('eonet.gsfc.nasa.gov'))return Response.json({events});
    if(url.startsWith('/api/weather?'))return weather===null?new Response(null,{status:503}):Response.json(weather);
    if(url.startsWith('/api/news?'))return Response.json({items:[]});
    throw new Error('Unexpected request '+url);
  };
  doc.addEventListener('infovisa:layers',()=>updates.push(w.atlasData.activeLayer));
  w.eval(script);
  return {w,q,atlas:w.atlasData,updates,choose:key=>q('[data-map-layer="'+key+'"]').click()};
}

function mountCard(t,{q,atlas,w},fetch=w.fetch){
  const bindings={document:w.document,ResizeObserver:class{observe(){}},fetch};
  for(const [key,value] of Object.entries(bindings)){
    const previous=globalThis[key];
    t.after(()=>{if(previous===undefined)delete globalThis[key];else globalThis[key]=previous});
    globalThis[key]=value;
  }
  const card=pointCard(q('.atlas'),atlas,()=>card.hide());
  t.after(card.hide);
  return card;
}

test('six exclusive globe layers preserve focus and source status without an SVG map',async t=>{
  const {w,q,atlas,updates,choose}=fixture(t);
  const keys=['risk','quake','wind','wx','event','pan'];
  assert.equal(q('#mapwrap, #map, .world-map-card, #layers details'),null);
  q('#layer-panel').hidden=false;
  const buttons=[...q('#layers').children];
  assert.deepEqual(buttons.map(b=>b.dataset.mapLayer),keys);
  assert.deepEqual(buttons.map(b=>b.textContent),['Pays','Séismes','Vent','Météo','Événements naturels','PAN / OVNI']);
  assert.ok(buttons.every(b=>b.tagName==='BUTTON' && b.type==='button'));
  assert.equal(atlas.activeLayer,'risk');
  for(const key of [...keys,'pan','risk']){
    const button=buttons.find(b=>b.dataset.mapLayer===key);
    button.focus();
    choose(key);
    assert.equal(w.document.activeElement,button);
    assert.equal(atlas.activeLayer,key);
    assert.equal(updates.at(-1),key);
    assert.deepEqual(buttons.filter(b=>b.getAttribute('aria-pressed')==='true'),[button]);
    assert.equal(q('#map-alert-status').hidden,key!=='risk');
    assert.equal(q('#legend').children.length,5);
    assert.equal(q('#map-wind-status').hidden,key==='risk');
    if(key!=='risk')assert.match(q('#map-wind-status').textContent,/Chargement/);
  }
  await settle();
  for(const key of keys.slice(1)){
    choose(key);
    assert.equal(q('#map-wind-status').hidden,false);
    assert.match(q('#map-wind-status').textContent,/Aucun/);
  }
  assert.equal(atlas.countryOf(atlas.features[0]).a3,'LUX');
  assert.equal(atlas.countryAt(coordinates).a3,'LUX');
  assert.equal(atlas.date,'2026-11-13');
  assert.equal(atlas.riskName(country),messages.fr.lv[1][0]);
  const dialog=q('#country-dialog');
  dialog.showModal=()=>{dialog.open=true};
  atlas.openCountry(country);
  assert.equal(dialog.open,true);
  assert.match(q('#panel .cname').textContent,/Luxembourg/);
  assert.equal(q('#panel .badge .t').textContent,atlas.riskName(country));
  await settle();
});

test('wind and temperature publish geographical labels together while omitting missing values',async t=>{
  const {atlas,q,choose,updates}=fixture(t,{weather:[
    {current:{temperature_2m:20.3,weather_code:0,wind_speed_10m:25,wind_direction_10m:90,wind_gusts_10m:40,relative_humidity_2m:71,time:clock}},
    {current:{temperature_2m:null,wind_speed_10m:21,wind_direction_10m:null}}
  ]});
  choose('wind');
  const before=updates.length;
  await settle();
  assert.ok(updates.length>before);
  assert.equal(q('#map-wind-status').hidden,true);
  assert.equal(atlas.activeLayer,'wind');
  assert.equal(atlas.layers.wind.length,1);
  assert.equal(atlas.layers.wx.length,1);
  const [wind]=atlas.layers.wind,[wx]=atlas.layers.wx;
  assert.deepEqual([wind.lon,wind.lat],coordinates);
  assert.equal(wind.title,'Luxembourg');
  assert.equal(wind.label,'25');
  assert.equal(wind.angle,270);
  assert.match(wind.subtitle,/25 km\/h.*90°.*07:00 UTC.*MET Norway/);
  assert.equal(wx.label,'20°');
  assert.match(wx.subtitle,/20°C/);
  for(const point of [wx,wind]){
    assert.deepEqual([point.temp,point.code,point.condition,point.speed,point.angle,point.time,point.gust,point.humidity],
      [20.3,0,'Ciel dégagé',25,270,Date.parse(clock+'Z'),40,71]);
  }
  const empty=atlas.weatherReading({temperature_2m:0,wind_speed_10m:0,wind_direction_10m:null,relative_humidity_2m:101});
  assert.deepEqual([empty.temp,empty.speed,empty.angle,empty.gust,empty.humidity,empty.time,empty.condition],[0,0,null,null,null,null,null]);
  choose('wx');
  assert.equal(q('#map-wind-status').hidden,true);
});

test('a provider failure replaces the loading state and leaves all other layers available',async t=>{
  const {q,choose,atlas}=fixture(t,{lang:'en',weather:null});
  choose('wx');
  await settle();
  for(const key of ['wind','wx']){
    choose(key);
    assert.equal(q('#map-wind-status').hidden,false);
    assert.ok(q('#map-wind-status').textContent.includes(messages.en.wxUnavail));
    assert.equal(atlas.layers[key].length,0);
  }
  choose('risk');
  assert.equal(q('#map-wind-status').hidden,true);
});

test('world reports, archives and nearby locations keep their coordinates, attribution and identifiers',async t=>{
  const time=Date.now();
  const view=fixture(t,{
    quakes:[{geometry:{coordinates:[...coordinates,10.4]},properties:{mag:5.6,time,place:'Luxembourg',url:'https://earthquake.usgs.gov/event'}}],
    events:[{title:'Wildfire',geometry:[{type:'Point',coordinates,date:clock+'Z'}],categories:[{id:'wildfires'}],link:'javascript:bad()'}],
    cases:[{id:'case-1',lat:49.61,lon:6.13,location:'Luxembourg',observed:'2020-03-15',source:'GEIPAN'}]
  });
  const {atlas,w,q,choose,updates}=view;
  await settle();
  for(const key of ['event','quake','pan']){
    choose(key);
    assert.equal(q('#map-wind-status').hidden,true);
    const [point]=atlas.layers[key];
    assert.deepEqual([point.lon,point.lat],coordinates);
  }
  assert.equal(atlas.layers.quake[0].title,'Séisme M5.6');
  const [quake]=atlas.layers.quake;
  assert.deepEqual([quake.m,quake.depth,quake.time,quake.place],[5.6,10.4,time,'Luxembourg']);
  assert.equal(q('#quakes a').href,atlas.layers.quake[0].url);
  assert.match(q('#digest').textContent,/1 séismes/);
  assert.equal(atlas.layers.event[0].title,'Incendie');
  const [fire]=atlas.layers.event;
  assert.deepEqual([fire.category,fire.name,fire.time,fire.track.length],['wildfires','Wildfire',Date.parse(clock+'Z'),0]);
  assert.equal(atlas.layers.event[0].url,undefined);
  assert.equal(q('#events a'),null);
  assert.equal(atlas.layers.pan[0].id,'case-1');
  const send=(name,detail)=>w.document.dispatchEvent(new w.CustomEvent('infovisa:'+name,{detail}));
  const before=updates.length;
  send('news-markers',[{iso:'LUX',kind:'live',label:'Luxembourg · En direct · RTL'},{iso:'???',label:'Orphan'}]);
  send('nearby-place',{name:'Luxembourg',lon:6.13,lat:49.61});
  assert.equal(updates.length,before+2);
  assert.equal(atlas.activeLayer,'pan');
  choose('risk');
  assert.equal(atlas.layers.risk.length,1);
  const [item]=atlas.layers.risk;
  assert.deepEqual([item.iso,item.kind,item.title,item.subtitle],['LUX','live','Luxembourg','En direct · RTL']);
  assert.deepEqual([item.lat,item.lon],country.ll);
  assert.equal(atlas.layers.nearby[0].title,'Luxembourg');
  send('news-markers',[]);
  assert.equal(atlas.layers.risk.length,0);
  const card=mountCard(t,view);
  card.show({...quake,layer:'quake',item:quake});
  assert.match(q('.point-facts').textContent,/Luxembourg.*Profondeur.*10,4 km/);
  assert.match(q('.point-weather').textContent,/UTC.*USGS/);
  assert.equal(q('[data-point-source]').href,quake.url);
  card.show({...fire,layer:'event',item:fire});
  assert.equal(q('.point-facts').textContent,'Wildfire');
  assert.match(q('.point-weather').textContent,/25 nov.*07:00 UTC.*NASA EONET/);
  assert.equal(q('[data-point-source]').hidden,true);
});

test('storm tracks preserve valid dated fixes in chronological order across the antimeridian',async t=>{
  const view=fixture(t,{lang:'pt',events:[{
    title:'Cyclone A',categories:[{id:'severeStorms'}],geometry:[
      {type:'Point',coordinates:[-179,14],date:clock+'Z',magnitudeValue:58,magnitudeUnit:'kts'},
      {type:'Point',coordinates:[179,12],date:'2026-11-25T06:00Z'},
      {type:'Point',coordinates:[170,190],date:'2026-11-25T08:00Z'},
      {type:'Point',coordinates:[175,15],date:'invalid'}
    ],sources:[{url:'https://example.test/track'}]
  }]});
  await settle();
  const [storm]=view.atlas.layers.event;
  assert.deepEqual([storm.lon,storm.lat,storm.time,storm.category],[-179,14,Date.parse(clock+'Z'),'severeStorms']);
  assert.deepEqual(Array.from(storm.track,p=>[...p]),[[179,12],[-179,14]]);
  const card=mountCard(t,view);
  card.show({...storm,layer:'event',item:storm});
  assert.match(view.q('.point-facts').textContent,/Cyclone A.*Vento.*58 kts/);
  assert.equal(view.q('[data-point-source]').href,'https://example.test/track');
});

test('a coordinate forecast uses local hours and leaves the country quick view compact',async t=>{
  const view=fixture(t),{q}=view;
  const time=Date.parse(clock+'Z')/1000,requests=[];
  const card=mountCard(t,view,async path=>{
    if(path.startsWith('/api/news?'))return Response.json({items:[]});
    requests.push(new URL(path,'https://test.invalid').searchParams);
    return Response.json({timezone:'Europe/Luxembourg',current:{
      time,temperature_2m:0,wind_speed_10m:12,wind_direction_10m:90,weather_code:69,
      wind_gusts_10m:24,relative_humidity_2m:88,precipitation:0.4
    },hourly:{time:[0,1,2,3,4].map(i=>time+i*3600),temperature_2m:[0,2,4,5,6],wind_speed_10m:[12,13,14,15,16]}});
  });
  const point={lon:6.13,lat:49.61,country};
  card.show({...point,layer:'wx'});
  await settle();
  assert.equal(requests[0].get('latitude'),'49.610');
  assert.equal(requests[0].get('timeformat'),'unixtime');
  assert.equal(requests[0].get('hourly'),'temperature_2m');
  assert.match(q('.point-summary').textContent,/0 °C.*Pluie et neige/);
  assert.match(q('.point-metrics').textContent,/Rafales.*24 km\/h.*Humidité.*88 %.*0,4 mm\/h/);
  assert.match(q('.point-attribution').textContent,/08:00.*MET Norway/);
  assert.equal(q('.point-hours').children.length,4);
  assert.equal(q('.point-hours time').textContent,'09:00');
  assert.equal(q('.point-hours b').textContent,'2°C');
  assert.equal(q('[data-point-details]').hidden,false);
  card.show({...point,layer:'wind',item:{label:'12',speed:12,angle:270}});
  assert.match(q('#point-title').textContent,/Luxembourg/);
  assert.match(q('.point-summary').textContent,/12 km\/h.*Provenance.*E · 90°/);
  await settle();
  assert.equal(requests[1].get('hourly'),'wind_speed_10m');
  assert.equal(q('.point-hours b').textContent,'13 km/h');
  card.show({...point,layer:'risk'});
  await settle();
  assert.equal(requests[2].has('hourly'),false);
  assert.equal(q('.point-forecast'),null);
  assert.match(q('.point-weather').textContent,/0 °C · vent 12 km\/h.*MET Norway/);
});

test('an offline local reading keeps the measured value, hides missing fields and has a fallback title',async t=>{
  const view=fixture(t,{lang:'de',weather:null}),{q}=view;
  const card=mountCard(t,view);
  card.show({lon:0,lat:0,layer:'wind',item:{label:'0',speed:0,angle:180,humidity:null}});
  await settle();
  assert.equal(q('#point-title').textContent,'Ausgewählter Ort');
  assert.equal(q('.point-summary').textContent,'0 km/h');
  assert.equal(q('.point-metrics,.point-hours,.point-direction'),null);
  card.show({lon:0,lat:0,layer:'wx'});
  await settle();
  assert.equal(q('.point-weather').textContent,messages.de.wxUnavail);
});

test('a partial refresh keeps the same-hour temperature and a late response cannot replace a new selection',async t=>{
  const view=fixture(t,{lang:'es'}),{q}=view;
  const time=Date.parse(clock+'Z');
  let release;
  const card=mountCard(t,view,async path=>{
    if(path.includes('latitude=1.000'))return new Promise(resolve=>{release=resolve});
    return Response.json({timezone:'UTC',current:{time:time/1000,pressure_msl:1012,weather_code:3}});
  });
  card.show({lon:0,lat:1,layer:'wind'});
  card.show({lon:0,lat:2,layer:'wx',item:{time,label:'-3°',temp:-3}});
  await settle();
  release(Response.json({timezone:'UTC',current:{time:time/1000,wind_speed_10m:89}}));
  await settle();
  assert.match(q('.point-summary').textContent,/-3 °C.*Cubierto/);
  assert.match(q('.point-metrics').textContent,/Presión.*1012 hPa/);
});
