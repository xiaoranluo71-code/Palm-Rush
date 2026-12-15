const fs=require('node:fs'),esbuild=require('esbuild')
process.chdir(__dirname)
let read=f=>fs.readFileSync(f,'utf8'), files=['buildings','cars','audio','scenery','game']
let src="import * as THREE from 'three';\n"+files.map(f=>read(f+'.js')).join('\n;\n')
let bundle=esbuild.buildSync({stdin:{contents:src,resolveDir:__dirname},write:false,bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'none'}).outputFiles[0].text
let html=read('index.html').replaceAll(/FONT\[([^\]]+)\]/g,(_,name)=>fs.readFileSync('node_modules/@fontsource/'+name.split('-latin')[0]+'/files/'+name+'.woff2').toString('base64'))
let licenses=['three','@fontsource/racing-sans-one','@fontsource/barlow-condensed'].map(n=>read('node_modules/'+n+'/LICENSE')).join('\n')
html=html.replace('<!--BUNDLE-->',()=>'<script>'+bundle.replace(/<\/script/gi,'<\\/script')+'<\/script>\n<!--\n'+licenses.replaceAll('--','—')+'\n-->')
fs.writeFileSync('../outputs/PalmRush.html',html)
console.log('Built',html.length)
