import { chromium } from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
try {
 const page = await browser.newPage({viewport:{width:950,height:900}})
 page.on('console',m=>console.log(m.text()))
 page.on('pageerror',console.warn)
 await page.goto('http://127.0.0.1:5183/scripts/earth-check.html')
 await page.waitForFunction(()=>window.poster,undefined,{timeout:15000})
 await page.screenshot({path:'/tmp/iv-textures/render.png'})
 const data = await page.evaluate(()=>window.poster)
 await writeFile('assets/textures/earth.webp',Buffer.from(data.split(',')[1],'base64'))
} finally { await browser.close() }
