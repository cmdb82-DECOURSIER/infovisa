import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {JSDOM} from 'jsdom'
import landing from '../landing.cjs'
import messages from '../i18n.js'
import {initPortalLinks} from '../design/portal-links.js'
import {broadcastAccess} from '../design/broadcast.js'

const template=await readFile(new URL('../template.html',import.meta.url),'utf8')
const readers=template.slice(template.indexOf('<div id="media-anchor">'),template.indexOf('<div id="vm"'))
const moduleSource=template.split('import {broadcastAccess}')[1].split('</script>')[0]
const controls=moduleSource.slice(moduleSource.indexOf('(function(){'))
const tick=()=>new Promise(resolve=>setImmediate(resolve))

function fixture(t,lang,hash=''){
  const copy=messages[lang]
  const {nav,landing:opening}=landing(lang,copy)
  const translate=html=>html.replace(/\{\{(\w+)\}\}/g,(token,key)=>copy[key]??token)
  const dom=new JSDOM(translate(`<html lang="${lang}"><body>${nav}
    <button data-extra="media"></button><button data-v="world"></button><div id="vw">${opening}${readers}
    </body></html>`),{runScripts:'outside-only',url:'https://test.invalid'+copy.path+hash})
  const w=dom.window,q=selector=>w.document.querySelector(selector)
  t.after(()=>w.close())
  for(const key of ['window','document','history','location']){
    const old=globalThis[key]
    globalThis[key]=w[key]
    t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old})
  }
  const plays=[],requests=[]
  let visible,renewals=0
  w.IntersectionObserver=class{constructor(fn){visible=()=>fn([{isIntersecting:true}])}observe(){}}
  w.Cookiebot={consent:{marketing:false},renew(){renewals++}}
  w.HTMLMediaElement.prototype.play=function(){plays.push(this.id);return Promise.resolve()}
  w.HTMLMediaElement.prototype.pause=function(){}
  w.HTMLMediaElement.prototype.load=function(){}
  w.HTMLMediaElement.prototype.canPlayType=()=>'probably'
  w.fetch=async (url,{signal})=>{
    requests.push({url,signal})
    return Response.json(url.endsWith('/countries')?[{iso_3166_1:'LU',stationcount:5,name:'Luxembourg'}]:[])
  }
  w.localStorage.setItem('iv_radio','RTL Radio Lëtzebuerg')
  w.broadcastAccess=broadcastAccess
  w.eval(translate(controls))
  q('[data-extra=media]').onclick=()=>{
    q('#vw').classList.add('only-media')
    w.history.replaceState(null,'',copy.path)
  }
  q('[data-v=world]').onclick=()=>q('#vw').classList.remove('only-media')
  initPortalLinks()
  return {w,q,plays,requests,visible,renewals:()=>renewals}
}

for(const lang of ['fr','en','de','es','pt']){
  test(`both direct media links work on ${lang} pages without starting playback`,async t=>{
    const {w,q,plays,requests}=fixture(t,lang,'#media/tv')
    assert.ok(q('#vw.only-media #media-anchor > .tv:first-child'))
    assert.equal(w.location.hash,'#media/tv')
    assert.equal(w.location.pathname,messages[lang].path)
    for(const mode of ['radio','tv']){
      const selector='a[href="#media/'+mode+'"]'
      const link=q('.atlas-broadcast '+selector)
      assert.ok(link.textContent.trim())
      assert.ok(q('#iv-menu '+selector))
      link.click()
      assert.equal(w.location.hash,'#media/'+mode)
      assert.equal(w.document.activeElement,q('#media-anchor > .'+mode+':first-child h2'))
    }
    w.location.hash='media'
    await new Promise(resolve=>w.addEventListener('hashchange',resolve,{once:true}))
    assert.ok(q('#media-anchor > .radio:first-child'))
    assert.equal(w.location.hash,'#media')
    assert.equal(q('#media-anchor [src]'),null)
    assert.deepEqual(plays,[])
    assert.deepEqual(requests,[])
  })
}

test('consent gates streams and directory requests, granting access never starts media, revocation releases both readers',async t=>{
  const {w,q,visible,plays,requests,renewals}=fixture(t,'fr','#media/radio')
  visible()
  q('#rplay').click()
  q('#tvch button').click()
  q('#rq').value='RTL'
  q('#rform').dispatchEvent(new w.Event('submit',{cancelable:true}))
  assert.ok(q('.tv .broadcast-notice:not([hidden])'))
  q('.radio .broadcast-notice button').click()
  assert.equal(renewals(),1)
  assert.deepEqual(plays,[])
  assert.deepEqual(requests,[])
  w.Cookiebot.consent.marketing=true
  w.dispatchEvent(new w.Event('CookiebotOnAccept'))
  await tick()
  assert.equal(q('.broadcast-notice:not([hidden])'),null)
  assert.equal(requests.length,1)
  assert.match(requests[0].url,/\/countries$/)
  q('#rcountry').value='LU'
  q('#rcountry').dispatchEvent(new w.Event('change'))
  await tick()
  q('#rstation').value='0'
  q('#rstation').dispatchEvent(new w.Event('change'))
  assert.deepEqual(plays,[])
  q('#rplay').click()
  q('#tvch button').click()
  assert.deepEqual(plays,['raudio','tvv'])
  w.Cookiebot.consent.marketing=false
  w.dispatchEvent(new w.Event('CookiebotOnDecline'))
  assert.equal(q('#media-anchor [src]'),null)
  assert.ok(requests.every(r=>r.signal.aborted))
})
