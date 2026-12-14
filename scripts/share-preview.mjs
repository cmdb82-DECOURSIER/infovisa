import { chromium } from 'playwright-core'

const browser=await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.goto('http://127.0.0.1:5183/scripts/share-preview.html')
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'assets/img/og-infovisa.jpg',type:'jpeg',quality:94})
}finally{
  await browser.close()
}
