// Common local spellings supplement the English capital names in world-countries.
const capitals={
  BEL:['Bruxelles','Brüssel','Bruselas','Bruxelas'],PRT:['Lisbonne','Lissabon','Lisboa'],
  ESP:['Madri'],FRA:['París'],GBR:['Londres','Londra'],ITA:['Roma','Rom'],
  POL:['Varsovie','Warschau','Varsovia','Varsóvia'],LUX:['Luxemburgo','Luxemburg'],
  CHE:['Berne','Berna'],AUT:['Vienne','Wien','Viena'],NLD:['Amesterdão','Ámsterdam'],
  DEU:['Berlim','Berlín'],CZE:['Prag','Praga'],IRL:['Dublín','Dublim'],
  DNK:['Copenhague','Kopenhagen','Copenhaga'],SWE:['Stockholmo','Estocolmo'],
  GRC:['Athènes','Athen','Atenas'],HUN:['Budapeste'],ROU:['Bucarest','Bukarest','Bucareste'],
  UKR:['Kiev','Kiew'],RUS:['Moscou','Moskau','Moscú','Moscovo'],
  CHN:['Pékin','Peking','Pekín','Pequim'],JPN:['Tokio','Tóquio'],KOR:['Séoul','Seúl'],
  EGY:['Le Caire','Caire','Kairo','El Cairo','Cairo'],IND:['Neu-Delhi','Nueva Delhi','Nova Deli'],
  MEX:['Mexico','Mexiko-Stadt','Ciudad de México','Cidade do México']
}
export function search({countries,openCountry},document=window.document){
  const $ = selector => document.querySelector(selector)
  const lang = document.documentElement.lang || 'fr'
  const form=$('.atlas-search'),input=$('#q'),list=$('#countries')
  const clean=value=>(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[-’']/g,' ').trim()
  const indexed=countries.map(country=>({
    country, names:[country.fr,country.en,country.cap,country.a2,country.a3,...(capitals[country.a3]||[])].map(clean)
  })).sort((a,b)=>a.country.fr.localeCompare(b.country.fr,lang))
  const quick=['LUX','FRA','BEL','DEU','PRT']
  let matches=[],cursor=-1
  function hide(){
    list.hidden=true
    input.setAttribute('aria-expanded','false')
    input.removeAttribute('aria-activedescendant')
    cursor=-1
  }
  function select(index){
    cursor=index
    Array.from(list.children).forEach((el,i)=>el.setAttribute('aria-selected',String(index===i)))
    input.setAttribute('aria-activedescendant','country-'+index)
    const el=list.children[index]
    if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop
    else if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight
  }
  function show(){
    const term=clean(input.value)
    const score=names=>names[0]===term?-1:names.includes(term)?0:names[0].startsWith(term)?1:names.some(n=>n.startsWith(term))?2:names.some(n=>n.includes(term))?3:4
    matches=term ? indexed.map(row=>({...row,rank:score(row.names)})).filter(row=>row.rank<4).sort((a,b)=>a.rank-b.rank).slice(0,12).map(row=>row.country) : quick.map(code=>countries.find(c=>c.a3===code)).filter(Boolean)
    list.replaceChildren()
    if(!matches.length){
      const p=document.createElement('p'); p.setAttribute('role','status')
      p.textContent=list.dataset.empty
      list.append(p)
    }
    matches.forEach((c,i)=>{
      const row=document.createElement('div')
      row.id='country-'+i
      row.setAttribute('role','option')
      row.setAttribute('aria-selected','false')
      const cap=document.createElement('small')
      cap.textContent=c.cap
      row.append(c.fr,cap)
      row.addEventListener('pointermove',()=>select(i))
      row.addEventListener('click',()=>choose(c))
      list.append(row)
    })
    list.classList.toggle('above',document.defaultView.innerHeight-form.getBoundingClientRect().bottom<280 && form.getBoundingClientRect().top>290)
    list.hidden=false
    list.scrollTop=0
    input.setAttribute('aria-expanded','true')
    input.removeAttribute('aria-activedescendant')
    cursor=-1
  }
  function choose(c){
    hide()
    input.value=c.fr
    openCountry(c)
  }
  input.addEventListener('focus',()=>input.select())
  input.addEventListener('click',()=>{if(list.hidden)show()})
  input.addEventListener('input',show)
  input.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if(e.key==='Escape'){hide();return}
    if(e.key==='Enter'){
      e.preventDefault()
      form.requestSubmit()
      return
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key))return
    e.preventDefault()
    if(list.hidden)show()
    if(matches.length)select(e.key==='ArrowDown'?(cursor+1)%matches.length:cursor<=0?matches.length-1:cursor-1)
  })
  form.onsubmit=e=>{
    e.preventDefault()
    if(list.hidden)show()
    if(!input.value.trim() && cursor<0){input.focus();return}
    if(matches.length)choose(matches[Math.max(0,cursor)])
  }
  form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget))hide()})
  list.addEventListener('mousedown',e=>e.preventDefault())
  document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))hide()})
}

