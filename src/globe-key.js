// One key for the active layer. All event records, including overlapping
// markers and those beyond the horizon, remain reachable with the arrows.
export function globeKey(atlas,select){
  const key=atlas.querySelector('.atlas-key')
  const scale=key.querySelector('.atlas-scale'),note=key.querySelector('.scale-note')
  const events=key.querySelector('.atlas-events'),action=events.querySelector('[data-show-event]')
  let layer,items=[],index=0
  function describe(){
    const item=items[index]
    if(!item||events.hidden)return
    const title=layer==='quake'?item.place:item.name
    action.querySelector('small').textContent=item.title+'  ·  '+(index+1)+' / '+items.length
    action.querySelector('span').textContent=title||item.subtitle||item.title
    action.title=action.innerText
  }
  events.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button||!items.length)return
    index=(index+Number(button.dataset.eventStep||0)+items.length)%items.length
    describe()
    select(items[index])
  })
  function update(mode,points){
    if(mode!==layer||points!==items)index=0
    layer=mode
    items=points
    const wind=layer==='wind'
    scale.hidden=!(wind||layer==='wx')
    events.hidden=!(layer==='event'||layer==='quake')||!items.length
    key.hidden=scale.hidden&&events.hidden
    atlas.dataset.layer=mode
    if(!scale.hidden){
      scale.querySelector('strong').textContent=atlas.querySelector('[data-map-layer='+mode+']').textContent+' · '+(wind?'km/h':'°C')
      scale.querySelector('.scale-row span').textContent='MET Norway'
      const stops=wind?['0','20','40','60+']:['−10','0','10','20','30','40+']
      scale.querySelector('.scale-stops').replaceChildren(...stops.map(s=>{
        const el=document.createElement('span')
        el.textContent=s
        return el
      }))
    }
    describe()
  }
  function focus(item){
    if(events.hidden||!item)return
    const next=items.indexOf(item)
    if(next>=0){index=next;describe()}
  }
  return {update,focus,loading:active=>{note.textContent=active?note.dataset.refining:note.dataset.idle}}
}
