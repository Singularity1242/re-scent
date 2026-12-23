// Bundles the interface into ../site. The result is committed, so publishing needs no build step.
import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({entryPoints:{app:'main.tsx'},outdir:'../site',bundle:true,minify:true,format:'esm',target:'es2022',jsx:'automatic',
 define:{'process.env.NODE_ENV':'"production"'},external:['*.png','*.webp'],legalComments:'eof',logLevel:'info'})
await copyFile('index.html','../site/index.html')
