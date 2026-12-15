const fs=require('node:fs'), T=require('three'), zlib=require('node:zlib'), assert=require('node:assert')
const src='work/BeforeOpenCity/Assets/Resources/',dest='work/UnityCheck/Assets/Resources/'
const meta=JSON.parse(fs.readFileSync(src+'SceneData.json')),buf=zlib.gunzipSync(fs.readFileSync(src+'World.bytes'))
const canvas=new Proxy({addColorStop(){},createImageData(w,h){return {data:new Uint8Array(4*w*h)}}},{get:(o,k)=>o[k]||(()=>canvas)})
const document={createElement(){return {getContext:()=>canvas}}}
const load=name=>fs.readFileSync('work/'+name+'.js','utf8')
const coast=load('coast').split('function initCoast')[0]
const cityScript=load('buildings')
 .replace('const c=col(color),a=w*.5,b=d*.5;',`const c=col(color),a=w*.5,b=d*.5;
    if(y<.35 && y+h>.4)shapes.push({x,z,w,d,r:round})`)
let shapes=[]
const cityscene=new T.Scene()
const city=new Function('THREE','document','scene','shapes',cityScript+'\nreturn buildCity(scene)')(T,document,cityscene,shapes)
const rounded=v=>Math.round(v*1000)/1000
function shape(b){return {x:rounded(b.x),z:rounded(b.z),w:rounded(b.w),d:rounded(b.d),r:rounded(b.r||0)}}
let buildings=shapes.filter(b=>b.w>20&&b.d>20).map(shape)
assert.equal(buildings.length,128)
const mask=shapes.filter(b=>Math.max(b.w,b.d)>2&&Math.min(b.w,b.d)<1).map(shape)
const columns=shapes.filter(b=>b.w<1&&b.d<1 && (b.w>=.47 || b.d>=.47))
const pillars=[...new Map(columns.sort((a,b)=>b.w*b.d-a.w*a.d).map(b=>[b.x.toFixed(0)+'/'+b.z.toFixed(0),shape(b)])).values()]
console.log('buildings',buildings.length,'planters',mask.length,'pilasters',pillars.length,buildings.slice(-4))
let offset=0
const read=meta.parts.map(m=>{
 let vs=new Float32Array(buf.buffer,buf.byteOffset+offset,m.n*12)
 offset+=m.n*48
 let idx=new Uint32Array(buf.buffer,buf.byteOffset+offset,m.k)
 offset+=m.k*4
 return {m,vs,idx}
})
assert(offset===buf.length)
let district=read.find(b=>b.m.map==='Tex002')
let off=0
for(const mesh of cityscene.children.filter(m=>m.castShadow)){
 const pos=mesh.geometry.attributes.position
 console.log(mesh.geometry.attributes.position.count,Array.from(pos.array.slice(0,3)),Array.from(district.vs.slice(off,off+3)))
 for(let i=0;i<pos.count;i++){
  assert(Math.abs(pos.getX(i)-district.vs[off])<.0001&&Math.abs(pos.getZ(i)+district.vs[off+2])<.0001&&Math.abs(pos.getY(i)-district.vs[off+1])<.0001,'building mismatch at '+off)
  off+=12
 }
}
assert.equal(off,district.vs.length)
const streetScript=load('scenery')
const streetScene=new T.Scene(),revisedScene=new T.Scene()
const generate=(script,scene)=>new Function('THREE','document','scene','city',coast+script+'\nreturn createScenery(scene,city)')(T,document,scene,city)
const street=generate(streetScript,streetScene)
const updated=streetScript
  .replace('palm(x+46,z+10.86*k','palm(x+38.6,z+10.86*k')
  .replace('palm(-10.8,z+14+j*31','palm(-10.8,z+(j===1?38.6:14+j*31)')
  .replace('lamp(x+9.83,z+44','lamp(x+9.83,z+38.6')
  .replace('box(-180,1,375*sign','box(-180,-3,388.2*sign')
  .replace('box(-180,1.95,375*sign','box(-180,-2.05,388.2*sign')
  .replace('box(-375,1,0','box(-385.6,-3,0')
  .replace('parkStrip(-374.4,z','parkStrip(-385.3,z')
  .replace('parkStrip(x,374.4*side','parkStrip(x,388*side')
const revised=generate(updated,revisedScene)
let props=revised.props.filter(p=>p.x<0).map(p=>shape({x:p.x,z:p.z,w:2*p.r,d:2*p.r,r:p.r}))
let expected=revised.props.filter(p=>p.x>0).map(p=>({x:p.x,z:p.z,w:p.w||2*p.r,d:p.d||2*p.r}))
assert.deepEqual(expected,meta.obstacles.slice(-expected.length))
for(let z=-360;z<360;z+=90)for(let d of [20,70])props.push({x:-10.62,z:z+d,w:1.26,d:5.35,r:.025})
const boundary=[{x:-382.8,z:0,w:.52,d:772,r:0}]
for(const sign of [-1,1]){
 boundary.push({x:-183.15,z:385.8*sign,w:399.82,d:.52,r:0})
 boundary.push({x:16.5,z:379.4*sign,w:.52,d:13.32,r:0})
}
meta.city=[...buildings,...mask,...pillars,...props,...boundary]
console.log('props',props.length,'city shapes',meta.city.length)
fs.writeFileSync(dest+'SceneData.json',JSON.stringify(meta))
console.log(streetScene.children.length,revisedScene.children.length)
// Match the original packed street batches. Change only the positions of the
// instances which moved; retain the shipped lighting, materials, UVs and indices.
function groups(scene){
 let all=new Map()
 scene.updateMatrixWorld(true)
 scene.traverse(obj=>{
  if(!obj.geometry)return
  let m=obj.material
  let key=[m.map?.id??null,m.isMeshBasicMaterial||m.isLineBasicMaterial,m.transparent?m.opacity:-1,m.blending,m.alphaTest,obj.castShadow,!!obj.isLineSegments].join(',')
  if(!all.has(key))all.set(key,[])
  let list=all.get(key),v=new T.Vector3(),matrix=new T.Matrix4(),instance=new T.Matrix4()
  for(let i=0;i<(obj.isInstancedMesh?obj.count:1);i++){
   matrix.copy(obj.matrixWorld)
   if(obj.isInstancedMesh){obj.getMatrixAt(i,instance);matrix.multiply(instance)}
   let pos=obj.geometry.attributes.position
   for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(matrix)
     list.push(v.x,v.y,-v.z)
   }
  }
 })
 return [...all.values()]
}
let initial=groups(streetScene),next=groups(revisedScene)
let batches=read.filter(m=>m.m.part==='Street')
assert(initial.length===batches.length,initial.map(a=>a.length/3))
let edited=0
for(let i=0;i<batches.length;i++){
 let a=initial[i],b=next[i],p=batches[i]
 assert.equal(a.length,p.m.n*3,JSON.stringify(p.m))
 assert.equal(b.length,a.length)
 for(let j=0;j<a.length;j++){
  let k=Math.floor(j/3)*12+j%3
  if(i===3&&j>=69432)continue // Animated gull flock, unrelated to solid scenery.
  assert(Math.abs(a[j]-p.vs[k])<.0001,JSON.stringify([i,j,a[j],p.vs[k]]))
  if(Math.abs(b[j]-a[j])<1e-7)continue
  assert(Math.abs(b[j]-a[j])<15,JSON.stringify([i,j,a[j],b[j]]))
  p.vs[k]=b[j];edited++
 }
}
console.log('street vertices checked, coordinates moved',edited)
fs.writeFileSync(dest+'World.bytes',zlib.gzipSync(buf,{level:5}))
