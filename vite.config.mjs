import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const proxy = { '/api/': { target:'https://www.infovisa.lu', changeOrigin:true } }

// Cookiebot is registered for the public site. Do not serve its domain-specific
// banner or request advertising on loopback. Never alter the files in dist.
function localPage(html) {
  return html.replace(/<script\b[^>]*\bsrc="https:\/\/(?:consent\.cookiebot\.com|pagead2\.googlesyndication\.com)\/[^"]*"[^>]*>\s*<\/script>/gi,'')
}
function previewOnly(server) {
  const dist=path.resolve(server.config.root,server.config.build.outDir)
  server.middlewares.use(async(req,res,next)=>{
    const pathname=req.url.split('?')[0]
    const file=pathname.endsWith('/')?pathname+'index.html':pathname
    if(!/^\/(?:[a-z]{2}\/(?:live\/)?)?[\w-]+\.html$/.test(file))return next()
    try {
      const html=await readFile(path.join(dist,file),'utf8')
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.end(localPage(html))
    } catch {next()}
  })
}

export default defineConfig({
  publicDir:false,
  plugins:[{
    name:'local-preview',
    apply:'serve',
    transformIndexHtml:{order:'pre', handler:localPage},
    configurePreviewServer:previewOnly
  }],
  css:{ postcss:{ plugins:[] } },
  server:{ host:'127.0.0.1',port:5183,strictPort:true,proxy },
  preview:{ host:'127.0.0.1',port:4183,strictPort:true,proxy },
  build:{
    chunkSizeWarningLimit:800,
    rolldownOptions:{
      input:'src/main.js',
      output:{entryFileNames:'assets/scene/main.js',chunkFileNames:'assets/scene/[name]-[hash].js'}
    }
  }
})
