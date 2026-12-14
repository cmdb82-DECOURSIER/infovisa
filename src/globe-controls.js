export function globeControls(atlas,data,{closePoint,redraw,resize,zoom}){
  const $=s=>atlas.querySelector(s)
  const toggle=$('[data-layers]'),panel=$('#layer-panel'),expand=$('[data-earth=expand]')
  const advisory=$('#advisory'),date=$('.advisory-settings time')
  const label=toggle.querySelector('span'),defaultLabel=label.textContent
  const tools=$('.atlas-tools')
  const modes=[...atlas.querySelectorAll('[data-mode]')]
  for(const button of modes){
    const option=$('[data-map-layer='+button.dataset.mode+']')
    button.title=option.textContent
    button.setAttribute('aria-label',button.title)
    button.querySelector('span').textContent=button.title
    button.onclick=()=>{
      const active=data.activeLayer===button.dataset.mode
      ;(active?$('[data-map-layer=risk]'):option).click()
      button.focus({preventScroll:true})
    }
  }
  date.dateTime=data.date
  date.textContent=new Date(data.date+'T12:00Z').toLocaleDateString(document.documentElement.lang,{day:'numeric',month:'short',year:'numeric'})
  function setPanel(open,focus=false){
    panel.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
    if(open){
      closePoint()
      panel.scrollTop=0
      const {top,bottom}=toggle.getBoundingClientRect()
      panel.classList.toggle('below',innerHeight-bottom>top)
      const space=panel.classList.contains('below')?innerHeight-bottom:top-(atlas.classList.contains('expanded')?0:document.querySelector('.iv-nav').offsetHeight)
      panel.style.maxHeight=Math.max(150,space-18)+'px'
      if(focus)$('#layers [aria-pressed=true]').focus({preventScroll:true})
    }else if(focus)toggle.focus({preventScroll:true})
  }
  toggle.onclick=e=>setPanel(panel.hidden,!e.detail)
  $('[data-close-layers]').onclick=()=>setPanel(false,true)
  advisory.onchange=()=>{redraw();setPanel(false,true)}
  $('#layers').addEventListener('click',e=>{
    if(!e.target.closest('[data-map-layer]'))return
    const current=$('#layers [aria-pressed=true]')
    label.textContent=data.activeLayer==='risk'?defaultLabel:current.textContent
    toggle.classList.toggle('active',data.activeLayer!=='risk')
    for(const button of modes)button.setAttribute('aria-pressed',String(data.activeLayer===button.dataset.mode))
    setPanel(false,true)
  })
  document.addEventListener('pointerdown',e=>{
    if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))setPanel(false)
    if(!e.target.closest('.earth,.atlas-pop,dialog,.atlas-tools'))closePoint()
  })
  panel.addEventListener('focusout',e=>{
    if(e.relatedTarget&&!panel.contains(e.relatedTarget)&&!toggle.contains(e.relatedTarget))setPanel(false)
  })
  let inert=[],position=0
  function fullscreen(open){
    setPanel(false)
    atlas.classList.toggle('expanded',open)
    expand.setAttribute('aria-pressed',String(open))
    expand.title=open?expand.dataset.shrink:expand.dataset.expand
    expand.setAttribute('aria-label',expand.title)
    if(open){
      position=window.scrollY
      inert=[...document.querySelectorAll('body > header, #vw > :not(.atlas-runway), .atlas-scene > .wire, body > footer, body > .iv-explore')].filter(el=>!el.inert)
      inert.forEach(el=>{el.inert=true})
    }else{
      inert.forEach(el=>{el.inert=false})
      window.scrollTo({top:position,behavior:'instant'})
    }
    expand.focus({preventScroll:true})
    resize()
  }
  tools.onclick=e=>{
    const action=e.target.closest('button')?.dataset.earth
    if(action==='expand')fullscreen(!atlas.classList.contains('expanded'))
    else if(action)zoom(action)
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||document.querySelector('dialog[open]'))return
    if(!panel.hidden)setPanel(false,true)
    else if(atlas.classList.contains('has-point'))closePoint(true)
    else if(atlas.classList.contains('expanded')&&$('#countries').hidden)fullscreen(false)
  },true)
  document.addEventListener('infovisa:route',()=>{
    if(atlas.classList.contains('expanded'))fullscreen(false)
    setPanel(false)
    closePoint()
  })
}
