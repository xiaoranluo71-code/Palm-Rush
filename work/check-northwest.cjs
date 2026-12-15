// Verify the final Unity stream, not just the procedural sources.
// Run "node work/check-northwest.cjs" from the project parent.
const path=require('node:path'), fs=require('node:fs'), z=require('node:zlib'), assert=require('node:assert/strict')
const folder=process.argv[2]||'work/UnityCheck/Assets/Resources'
const read=name=>fs.readFileSync(path.join(folder,name))
const d=JSON.parse(read('SceneData.json'))
const grid=read('Highland.bytes'),world=z.gunzipSync(read('World.bytes'))
const height=(x,s)=>grid.readFloatLE(4*((x+1420)/2.5+465*(s+1300)/2.5))
let off=0,n=0,overlap=0,overRoad=0,townPines=0,art=0,checks=0
let north=new Set,west=new Set
for(let m of d.parts){
 const a=new Float32Array(world.buffer,world.byteOffset+off,m.n*12);off+=m.n*48
 const b=new Uint32Array(world.buffer,world.byteOffset+off,m.k);off+=m.k*4
 if(m.part.startsWith('Pollos '))art++
 if(m.model!=='Ridge')continue
 if(m.role==='pine'){
  for(let j=0;j<a.length;j+=12)if(a[j]>-369&&-a[j+2]>-386)townPines++
 }
 if(m.role!=='terrain')continue
 for(let j=0;j<b.length;j+=3){
   const p=12*b[j],q=12*b[j+1],r=12*b[j+2]
   assert(p<a.length&&q<a.length&&r<a.length)
   const east=Math.max(a[p],a[q],a[r]),south=Math.max(-a[p+2],-a[q+2],-a[r+2])
   if(east>-400&&south>-405)overlap++
   if(east>-382.8&&south>-385.8)overRoad++
   n++
 }
 for(let j=0;j<a.length;j+=12){
  const x=a[j],y=a[j+1],s=-a[j+2]
  if(x===-400&&s>=-405)west.add(s)
  if(s===-405&&x>=-400)north.add(x)
  if(x>=-600&&x<=-260&&s>=-600&&s<=-160){
    assert(Math.abs(y-height(x,s))<.0002,'render and physical height mismatch')
    checks++
  }
 }
}
assert.equal(off,world.length)
console.log({n,overlap,overRoad,townPines,checks,west:west.size,north:north.size,art})
console.log('Street elevations',[-360,-270].map(x=>[-360,-270,-180].map(s=>height(x,s))))
assert.equal(art,9)
assert.equal(overRoad,0)
assert.equal(overlap,0)
assert.equal(townPines,0)
assert.equal(west.size,99)
assert.equal(north.size,57)
for(let x=-367.5;x<=-260;x+=2.5)for(let s=-367.5;s<=-160;s+=2.5)assert.equal(height(x,s),0)
assert.equal(d.city.filter(a=>a.x===-382.8&&a.z===-107).length,1)
console.log('Northwest geometry checks passed')
