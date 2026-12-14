import Lenis from 'lenis'
import {search} from './search.mjs'
import { initGlobe } from './globe.js'

const $ = selector => document.querySelector(selector)
const lang = document.documentElement.lang
const reduce = matchMedia('(prefers-reduced-motion: reduce)')

function navigation(){
  const toggle = $('.iv-menu-toggle')
  const menu = $('#iv-menu')
  const dropdowns = [...document.querySelectorAll('.iv-dropdown')]
  function close(except){
    dropdowns.forEach(node=>{ if(node!==except) node.open=false })
  }
  function expand(open){
    menu.classList.toggle('is-open',open)
    toggle.setAttribute('aria-expanded',String(open))
    close()
  }
  toggle.onclick = ()=>expand(!menu.classList.contains('is-open'))
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return
    const opened=dropdowns.find(node=>node.open)
    if(opened){ opened.open=false; opened.querySelector('summary').focus() }
    else if(menu.classList.contains('is-open')){expand(false);toggle.focus()}
  })
  document.addEventListener('click',e=>{
    if(e.target.closest('.iv-menu-toggle'))return
    const parent=e.target.closest('.iv-dropdown')
    if(parent && !e.target.closest('a')){
      close(parent)
      if(parent.classList.contains('iv-lang'))menu.classList.remove('is-open')
      toggle.setAttribute('aria-expanded',String(menu.classList.contains('is-open')))
    }else expand(false)
  })
  document.addEventListener('focusin',e=>{
    if(!e.target.closest('.iv-nav'))expand(false)
    else close(e.target.closest('.iv-dropdown'))
  })
  const links=[...document.querySelectorAll('#iv-menu [data-route]')]
  function current(route){
    for(const a of links){
      if(a.dataset.route===route)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    for(const a of document.querySelectorAll('.iv-lang a'))a.hash=route==='world'?'':route
  }
  document.addEventListener('infovisa:route',e=>current(e.detail))
  current(links.find(a=>a.hash===location.hash)?.dataset.route || 'world')
  $('[data-locate]').onclick=()=>document.dispatchEvent(new CustomEvent('infovisa:locate'))
}

function news(){
  const link=$('.wire-story a'),time=$('.wire-story time'),controls=$('.wire-controls')
  let articles=[],index=0
  function draw(){
    const item=articles[index]
    controls.hidden=articles.length<2
    if(!item)return
    link.textContent=item.title
    link.title=item.source+' — '+item.title
    link.href=item.url; link.target='_blank'; link.rel='noopener noreferrer'
    const date=new Date(item.date)
    const same=date.toDateString()===new Date().toDateString()
    time.dateTime=date.toISOString()
    time.textContent=date.toLocaleString(lang,same?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short'})
    time.title=date.toLocaleString(lang)
  }
  function update(data){
    const fresh=(data.items||[]).filter(a=>/^https?:\/\//i.test(a.url)&&a.title&&Number.isFinite(a.date))
    if(!fresh.length)return
    articles=fresh
    index=0
    draw()
  }
  controls.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(button){index=(index+Number(button.dataset.step)+articles.length)%articles.length;draw()}
  })
  document.addEventListener('infovisa:world-news',e=>update(e.detail))
  update(JSON.parse($('#world-news-data').textContent))
}

function sky(){
  const field=$('.atlas-sky'),canvas=document.createElement('canvas')
  field.append(canvas)
  const context=canvas.getContext('2d')
  new ResizeObserver(()=>{
    const {width:w,height:h}=field.getBoundingClientRect()
    if(!w||!h)return
    let seed=43
    const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
    const scale=Math.min(2,devicePixelRatio)
    canvas.width=w*scale; canvas.height=h*scale
    context.scale(scale,scale)
    for(let i=0;i<w*h/1020;i++){
      const radius=.32+Math.pow(rand(),6)*.9
      context.fillStyle='rgba(219,232,255,'+(.14+rand()*.5)+')'
      context.beginPath()
      context.arc(rand()*w,rand()*h,radius,0,Math.PI*2)
      context.fill()
    }
  }).observe(field)
}

navigation()
sky()
let globe
function startAtlas(){
  news()
  globe=initGlobe(window.atlasData,reduce,y=>scroll?scroll.scrollTo(y,{duration:.7}):window.scrollTo(0,y))
  search({countries:window.atlasData.countries,openCountry:globe.search})
}
if(window.atlasData)startAtlas()
else document.addEventListener('infovisa:atlas-ready',startAtlas,{once:true})
let scroll
function motion(){
  scroll?.destroy()
  scroll=reduce.matches?null:new Lenis({
    lerp:.135,
    virtualScroll:packet=>globe?.limitWheel(packet,scroll.targetScroll),
    prevent:node=>node.matches?.('dialog,.atlas-results,#iv-menu,.feed,.iv-extra,#vm,.atlas.expanded,.iv-flash-track') || $('#vw').hidden || !!$('dialog[open]'),
  })
}
motion()
reduce.addEventListener('change',motion)
for(const anchor of document.querySelectorAll('.wire a,.end-top')){
  anchor.addEventListener('click',e=>{
    if(!anchor.getAttribute('href').startsWith('#')||e.metaKey||e.ctrlKey||e.shiftKey)return
    e.preventDefault()
    const target=$(anchor.hash)
    if(!target)return
    if(scroll) scroll.scrollTo(target,{offset:-8,duration:.95,force:true})
    else target.scrollIntoView()
  })
}
function frame(now){
  scroll?.raf(now)
  globe?.frame(now)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
