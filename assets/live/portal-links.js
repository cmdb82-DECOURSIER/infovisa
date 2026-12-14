// Named links and the existing dashboard controls share a single navigation path.
export function initPortalLinks(){
  const buttons={world:'[data-v="world"]',markets:'[data-market-view="crypto"]',stocks:'[data-market-view="stocks"]'}
  for(const name of ['local','weather','marine','webcams','traffic','media','health','uap']) buttons[name]='[data-extra="'+name+'"]'
  const media=document.getElementById('media-anchor')
  // Both readers live in the same section. Place the requested one first so
  // the tab order follows the page and a bookmark never needs a scroll offset.
  const readers={'media/tv':'tv','media/radio':'radio',media:'radio'}
  for(const name of Object.keys(readers))buttons[name]=buttons.media
  function open(route,focus=false){
    if(!Object.hasOwn(buttons,route))return
    const button=document.querySelector(buttons[route])
    if(!button)return
    button.click()
    if(media&&Object.hasOwn(readers,route)){
      const reader=media.querySelector('section.'+readers[route])
      if(reader){
        if(media.firstElementChild!==reader)media.prepend(reader)
        const title=reader.querySelector('h2')
        if(focus&&title){
          title.tabIndex=-1
          title.focus({preventScroll:true})
        }
      }
    }
    history.replaceState(null,'','#'+route)
    document.dispatchEvent(new window.CustomEvent('infovisa:route',{detail:route}))
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[data-live-route],a[data-route]')
    if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button>0)return
    const route=link.dataset.liveRoute||link.dataset.route
    if(!Object.hasOwn(buttons,route))return
    e.preventDefault()
    if(location.hash!=='#'+route)history.pushState(null,'','#'+route)
    open(route,true)
  })
  window.addEventListener('hashchange',()=>open(location.hash.slice(1)||'world'))
  const initial=location.hash.slice(1)
  if(initial)open(initial)
  if(initial==='carte')document.getElementById('map-area')?.scrollIntoView()
}
