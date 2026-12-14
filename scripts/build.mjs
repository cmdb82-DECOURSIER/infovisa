import { build } from 'vite'
import { cpSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const generator = 'tools/live-map'
function generate(...args) {
  execFileSync(process.execPath, args, {cwd:generator,stdio:'inherit'})
}
if (!existsSync(generator+'/node_modules/world-atlas/countries-50m.json')) {
  execFileSync('npm',['ci','--no-audit','--no-fund'],{cwd:generator,stdio:'inherit'})
}
generate('build.js')
generate('publish-generated.js')

await build()
const pages = ['index.html','en/live/index.html','de/live/index.html','es/live/index.html','pt/live/index.html']
const staticFiles = ['assets','en','fr','pt','es','de','404.html','index.html','ads.txt','llms.txt','robots.txt','sitemap.xml','manifest.webmanifest',...readdirSync('.').filter(p=>/^google\w+\.html$/.test(p))]
for(const file of staticFiles)cpSync(file,'dist/'+file,{recursive:true})
const version=createHash('sha256').update(readFileSync('dist/assets/scene/main.js')).digest('hex').slice(0,12)
for(const page of pages){
  const html=readFileSync(page,'utf8').replace(/\/src\/main\.js\?v=\w+/,'/assets/scene/main.js?v='+version)
  writeFileSync('dist/'+page,html)
}
