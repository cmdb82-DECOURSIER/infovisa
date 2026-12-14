// Direct links choose the reader. Only its playback controls may start a stream.
const copy={
  fr:['Autorisez les cookies médias pour utiliser le lecteur et rechercher des stations.','Préférences cookies'],
  en:['Allow media cookies to use the player and search for radio stations.','Cookie preferences'],
  de:['Erlauben Sie Medien-Cookies für den Player und die Sendersuche.','Cookie-Einstellungen'],
  es:['Permite las cookies de medios para usar el reproductor y buscar emisoras.','Preferencias de cookies'],
  pt:['Autorize os cookies de multimédia para utilizar o leitor e pesquisar estações.','Preferências de cookies']
}

export function broadcastAccess(section,stop,onReady){
  const [notice,preferences]=copy[document.documentElement.lang]||copy.en
  const allowed=()=>window.Cookiebot?.consent?.marketing===true
  const message=document.createElement('div')
  message.className='broadcast-notice'
  message.hidden=true
  message.dataset.i18nSkip=''
  const text=document.createElement('span')
  text.setAttribute('role','status')
  const button=document.createElement('button')
  button.type='button'
  button.textContent=preferences
  button.onclick=()=>window.Cookiebot?.renew?.()
  message.append(text,button)
  section.querySelector('h2').after(message)
  let requests=new AbortController(),visible=false
  function update(){
    button.hidden=typeof window.Cookiebot?.renew!=='function'
    if(allowed()){
      message.hidden=true
      if(visible)onReady?.()
    }else{
      requests.abort()
      requests=new AbortController()
      stop()
    }
  }
  for(const name of ['CookiebotOnConsentReady','CookiebotOnAccept','CookiebotOnDecline'])window.addEventListener(name,update)
  if(onReady&&window.IntersectionObserver){
    // Load the directory only when someone reaches the radio controls.
    const observer=new window.IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      if(visible&&allowed())onReady()
    })
    observer.observe(section)
  }
  return {
    allowed,
    get signal(){return requests.signal},
    request(){
      if(allowed())return true
      button.hidden=typeof window.Cookiebot?.renew!=='function'
      message.hidden=false
      text.textContent=notice
      if(!button.hidden)button.focus()
      else message.scrollIntoView({block:'nearest'})
      return false
    }
  }
}
