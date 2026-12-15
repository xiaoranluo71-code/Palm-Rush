const fs=require('node:fs'),esbuild=require('esbuild')
process.chdir(__dirname)
let debug=true
let read=f=>fs.readFileSync(f,'utf8'), files=['buildings','cars','pickup','bus','audio','resort','coast','scenery','steering','dials','cockpit','game']
let src="import * as THREE from 'three';\nimport {RGBELoader} from 'three/addons/loaders/RGBELoader.js';\nimport {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';\nimport {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';\n"+files.map(f=>read(f+'.js')).join('\n;\n')
if(debug)src+='\n'+read('export-src.js')
src=src.replace('const paint=C(color,.694)','lacquer.name="lacquer";stops.name="brake";reverse.name="reverse"; const paint=C(color,.694)').replace('const weather=initCoast(scene,renderer),city=buildCity(scene),scenery=createScenery(scene,city),resort=buildResort(scene,ground)','let estate=(n,fn)=>{let k=scene.children.length,r=fn();for(let a of scene.children.slice(k))a.name=n;return r};const weather=estate("Coast",()=>initCoast(scene,renderer)),city=estate("District",()=>buildCity(scene)),scenery=estate("Street",()=>createScenery(scene,city)),resort=estate("Resort",()=>buildResort(scene,ground))')
 .replace('return {texture,update}', 'texture.name="dials";texture.image=base.canvas;return {texture,update}')
 .replace('const main=screen(radio.texture','radio.texture.name="radio"; const main=screen(radio.texture')
 .replace('return {root,origin,paint,steering','backup.name="backup";main.name="main";paint.name="bonnet";return {root,origin,paint,steering')
 .replaceAll('requestAnimationFrame(animate)','')
let bundle=esbuild.buildSync({stdin:{contents:src,resolveDir:__dirname},write:false,bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'none'}).outputFiles[0].text
let html=read('index.html').replaceAll(/FONT\[([^\]]+)\]/g,(_,name)=>fs.readFileSync('node_modules/@fontsource/'+name.split('-latin')[0]+'/files/'+name+'.woff2').toString('base64'))
let licenses=['three','@fontsource/racing-sans-one','@fontsource/barlow-condensed'].map(n=>read('node_modules/'+n+'/LICENSE')).join('\n')
let assets=fs.readdirSync('textures').filter(x=>x.endsWith('.jpg')||x==='clouds.hdr').map(f=>'<script type="application/octet-stream" id="asset_'+f+'">'+fs.readFileSync('textures/'+f).toString('base64')+'</script>').join('\n')
html=html.replace('<!--BUNDLE-->',()=>assets+'\n<script>'+bundle.replace(/<\/script/gi,'<\\/script')+'<\/script>\n<!--\n'+licenses.replaceAll('--','—')+'\nCC0 surface and lighting assets from Poly Haven: https://polyhaven.com/a/aerial_beach_03 https://polyhaven.com/a/clean_asphalt https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky https://polyhaven.com/a/sand_03\n-->')
fs.writeFileSync(debug?'export.html':'../outputs/PalmRush-Coast.html',html)
console.log('Built',html.length)
