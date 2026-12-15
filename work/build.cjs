const fs=require('node:fs'),esbuild=require('esbuild')
process.chdir(__dirname)
let debug=process.argv.includes('--test')
let read=f=>fs.readFileSync(f,'utf8'), files=['buildings','cars','pickup','bus','audio','resort','coast','scenery','steering','dials','cockpit','game']
let src="import * as THREE from 'three';\nimport {RGBELoader} from 'three/addons/loaders/RGBELoader.js';\nimport {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';\nimport {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';\n"+files.map(f=>read(f+'.js')).join('\n;\n')
if(debug)src+='\n'+read('debug.js')
let bundle=esbuild.buildSync({stdin:{contents:src,resolveDir:__dirname},write:false,bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'none'}).outputFiles[0].text
let html=read('index.html').replaceAll(/FONT\[([^\]]+)\]/g,(_,name)=>fs.readFileSync('node_modules/@fontsource/'+name.split('-latin')[0]+'/files/'+name+'.woff2').toString('base64'))
let licenses=['three','@fontsource/racing-sans-one','@fontsource/barlow-condensed'].map(n=>read('node_modules/'+n+'/LICENSE')).join('\n')
let assets=fs.readdirSync('textures').filter(x=>x.endsWith('.jpg')||x==='clouds.hdr').map(f=>'<script type="application/octet-stream" id="asset_'+f+'">'+fs.readFileSync('textures/'+f).toString('base64')+'</script>').join('\n')
html=html.replace('<!--BUNDLE-->',()=>assets+'\n<script>'+bundle.replace(/<\/script/gi,'<\\/script')+'<\/script>\n<!--\n'+licenses.replaceAll('--','—')+'\nCC0 surface and lighting assets from Poly Haven: https://polyhaven.com/a/aerial_beach_03 https://polyhaven.com/a/clean_asphalt https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky https://polyhaven.com/a/sand_03\n-->')
fs.writeFileSync(debug?'debug.html':'../outputs/PalmRush-Coast.html',html)
console.log('Built',html.length)
