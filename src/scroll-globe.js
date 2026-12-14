import {clamp} from './projection.mjs'

// A finite stretch of page travel moves the existing globe and search box.
// Only the globe itself can claim the wheel once the move has finished.
export function scrollGlobe(atlas,advance,resize){
  const scene=atlas.parentElement, runway=scene.parentElement
  const nav=document.querySelector('.iv-nav'),copy=atlas.querySelector('.atlas-copy')
  const root=atlas.querySelector('.earth'),form=copy.querySelector('form')
  const desktop=matchMedia('(pointer:fine) and (min-height:620px) and (prefers-reduced-motion:no-preference)')
  const stacked=matchMedia('(max-width:760px), (max-width:1100px) and (max-aspect-ratio:9/10)')
  let start=0,travel=0,progress=-1,ready=false
  function move(){
    if(atlas.classList.contains('expanded'))return
    const t=travel?clamp((scrollY-start)/travel,0,1):0
    ready=t>=.995&&scrollY<=start+travel+3
    if(progress===t)return
    progress=t
    const p=t*t*(3-2*t)
    atlas.style.setProperty('--travel',p)
    atlas.classList.toggle('exploring',t>.55)
    atlas.classList.toggle('enlarged',t>=.995)
    resize()
  }
  function measure(){
    if(atlas.classList.contains('expanded')||!atlas.offsetHeight)return
    travel=desktop.matches?Math.round(clamp(innerHeight*.54,320,660)):0
    runway.classList.toggle('scrollable',!!travel)
    runway.style.setProperty('--run',travel+'px')
    const lift=Math.max(0,copy.offsetTop+form.offsetTop-25)
    // On a stacked layout, let the headline leave the screen before pinning
    // the search controls. Touch-only screens retain ordinary page scrolling.
    runway.classList.toggle('stacked',stacked.matches)
    const dock=nav.offsetHeight-(stacked.matches?lift:0)
    runway.style.setProperty('--dock',dock+'px')
    start=Math.max(0,runway.getBoundingClientRect().top+scrollY-dock)
    atlas.style.setProperty('--lift',(stacked.matches?0:lift)+'px')
    atlas.style.setProperty('--scale-end',stacked.matches?1.46:Math.min(innerWidth*.93,innerHeight*1.48,1750)/root.offsetWidth)
    progress=-1
    move()
  }
  const observer=new ResizeObserver(measure)
  for(const node of [atlas,nav,form,copy,root])observer.observe(node)
  window.addEventListener('scroll',move,{passive:true})
  window.addEventListener('resize',measure,{passive:true})
  desktop.addEventListener('change',measure)
  atlas.querySelector('.atlas-scroll').onclick=()=>advance(start+travel)
  measure()
  return {
    canZoom:()=>atlas.classList.contains('expanded')||ready,
    limitWheel(packet,target){
      // Keep momentum from throwing the enlarged globe past the viewport.
      // Scrolling beside it or over the news strip always scrolls the page.
      const {event,deltaY}=packet,end=start+travel
      if(!travel||ready||event.type!=='wheel'||event.ctrlKey||event.metaKey||
          deltaY<=0||target>end+1||!atlas.contains(event.target)||event.target.closest('[data-lenis-prevent],.atlas-results'))return
      if(target>=end){
        // A zero delta would fall through to native scrolling while Lenis
        // finishes its last few frames, especially on a trackpad.
        if(event.cancelable)event.preventDefault()
        return false
      }
      packet.deltaY=Math.min(deltaY,end-target)
    }
  }
}
