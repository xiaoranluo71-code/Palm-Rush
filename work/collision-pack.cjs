const fs=require('fs'), z=require('zlib'), T=require('three'), assert=require('assert')
const src='work/impactOriginal/Assets/Resources/',dst='work/UnityCheck/Assets/Resources/'
const data=JSON.parse(fs.readFileSync(src+'SceneData.json')), input=z.gunzipSync(fs.readFileSync(src+'World.bytes'))
// Instrument the original procedural resort at each piece boundary. Preserve the
// original packed shading, vertex attributes and materials. No re-randomization.
const canvas=new Proxy({addColorStop(){}},{get:(o,k)=>o[k]||(()=>canvas)})
const document={createElement(){return {getContext:()=>canvas}}}
let script=fs.readFileSync('work/resort.js','utf8')
 .replace('let batch;', 'let batch,cur=null,items=[],bone=0;')
 .replace('function at(x,z,yaw=0,y=ground(x,z)){', 'function at(x,z,yaw=0,y=ground(x,z),type=0){cur=type?{type,x,y,z,yaw,group:[],spans:[],bones:[]}:null; if(cur)items.push(cur);bone=0;')
 .replace('const start=batch.p.length/3,idx=geo.index;', 'const start=batch.p.length/3,idx=geo.index; if(cur)cur.spans.push([batches.indexOf(batch),start,pos.count,bone]);')
 .replace('at(x,z,rand()*tau);','at(x,z,rand()*tau,ground(x,z),3);cur.size=r;')
 .replace('at(x,z,rot);ao(.04','at(x,z,rot,ground(x,z),1);ao(.04')
 .replace('const towel=rand()', 'cur.size=incline;const towel=rand()')
 .replace('at(x+.77,z,theta);','at(x+.77,z,theta,ground(x+.77,z),4);')
 .replace('at(x,z,rot);ao(0','at(x,z,rot,ground(x,z),2);ao(0')
 .replace('let dx=side*.102*b,stride=side*(funk-.42)*.26;',`
      let dx=side*.102*b,stride=side*(funk-.42)*.26;
      let leg=side===-1?2:6;bone=leg+1;
      cur.bones[leg]=[[.007,h*.525,side*.082*b],[stride*.46,.28*h,dx]];
      cur.bones[leg+1]=[cur.bones[leg][1],[stride,.053,dx]];`)
 .replace('bar([stride*.46,.272','bone=leg;bar([stride*.46,.272')
 .replace('bar(el,p,.067,skin,tapered,.067);bar(hand,el,',`cur.bones[leg+2]=[p,el];cur.bones[leg+3]=[el,hand];bone=leg+2;
      bar(el,p,.067,skin,tapered,.067);bone=leg+3;bar(hand,el,`)
 .replace('bar([el[0]*.57','bone=leg+2;bar([el[0]*.57')
 .replace('put(ball,skin,hand[0]', 'bone=leg+3;put(ball,skin,hand[0]')
 .replace('put(tube,shirt,0,h*.651','cur.bones[0]=[[0,h*.52,0],[0,h*.824,0]];cur.bones[1]=[[0,h*.824,0],[.013,h*.990,0]];bone=0;put(tube,shirt,0,h*.651')
 .replace('put(tube,skin,0,h*.854', 'bone=1;put(tube,skin,0,h*.854')
 .replace('shade.push([a.x','if(cur)cur.ao=shade.length;shade.push([a.x')
 .replace('return {boxes,update};','return {boxes,batches,shade,items};')
const coast=fs.readFileSync('work/coast.js','utf8').split('function initCoast')[0]
const resort=new Function('THREE','document',coast+'\n'+script+'\nreturn buildResort(new THREE.Scene(),ground)')(T,document)
const {items,batches,shade}=resort
const parked=data.parked=data.obstacles.splice(-11)
assert.deepStrictEqual(resort.boxes,data.obstacles.slice(0,resort.boxes.length))
data.obstacles=data.obstacles.filter(o=>![.35,2.38,2.16].includes(o.w))
console.log('rebuild',items.length,shade.length,resort.boxes.length,data.obstacles.length,batches.map(b=>b.p.length/3))
const vec=([x,y,z])=>({x,y,z:-z})
data.beachItems=items.map(o=>({kind:o.type,position:vec([o.x,o.y,o.z]),yaw:-o.yaw,size:o.size||0,axis:o.bones.flat().map(vec)}))
let parts=[],chunks=[],offset=0
function save(meta,v,idx) {
 if(meta.model.startsWith("Parked")&&meta.add&&meta.alpha>.5)return
 if(!idx.length)return
 parts.push({...meta,n:v.length/12,k:idx.length})
 chunks.push(Buffer.from(v.buffer,v.byteOffset,v.byteLength),Buffer.from(idx.buffer,idx.byteOffset,idx.byteLength))
}
function separate(meta,v,idx,which,configure){
 let groups=new Map(),lut=new Int32Array(which.length)
 for(let i=0;i<which.length;i++){
    const key=which[i]
    if(key<0)continue
    if(!groups.has(key))groups.set(key,{vs:[],tris:[]})
    lut[i]=groups.get(key).vs.push(i)-1
 }
 for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2],key=which[a]
   assert(key===which[b]&&key===which[c])
   if(key>=0)groups.get(key).tris.push(lut[a],lut[b],lut[c])
 }
 for(let [key,g] of groups){
   const buf=new Float32Array(g.vs.length*12)
   for(let i=0;i<g.vs.length;i++)buf.set(v.subarray(g.vs[i]*12,g.vs[i]*12+12),i*12)
   let m={...meta}
   configure(key,m,buf)
   save(m,buf,new Uint32Array(g.tris))
 }
}
function localize(buf,x,y,z,yaw){
 let c=Math.cos(yaw),s=Math.sin(yaw)
 for(let j=0;j<buf.length;j+=12){
   let a=buf[j]-x,b=buf[j+2]+z,n=buf[j+3],q=buf[j+5]
   buf[j]=c*a-s*b;buf[j+1]-=y;buf[j+2]=s*a+c*b
   buf[j+3]=c*n-s*q;buf[j+5]=s*n+c*q
 }
}
for(const m of data.parts){
 const v=new Float32Array(input.buffer,input.byteOffset+offset,m.n*12);offset+=v.byteLength
 const idx=new Uint32Array(input.buffer,input.byteOffset+offset,m.k);offset+=idx.byteLength
 if(m.part==='Resort'&&m.map==='Tex024'){
    let off=0
    for(let b of batches){
      b.offset=off
      for(let i=0;i<b.p.length;i+=3){
        assert(Math.abs(v[off*12]-b.p[i])<.0001&&Math.abs(v[off*12+1]-b.p[i+1])<.0001&&Math.abs(v[off*12+2]+b.p[i+2])<.0001,'resort mesh mismatch '+off)
        off++
      }
    }
    assert.equal(off,m.n)
    let ids=new Int32Array(m.n)
    items.forEach((item,i)=>{for(let [batch,start,n,bone] of item.spans){let a=batches[batch].offset+start;ids.fill(1+16*i+bone,a,a+n)}})
    separate(m,v,idx,ids,(key,meta,buf)=>{
       if(!key)return
       let i=(key-1)>>4,bone=(key-1)%16,o=items[i]
       meta.model='Beach';meta.part='Item'+i;meta.role='Piece'+bone
       localize(buf,o.x,o.y,o.z,-o.yaw)
    })
 }else if(m.part==='Resort'&&m.map==='Tex025'){
    let ids=new Int32Array(m.n)
    assert.equal(m.n,shade.length*4)
    for(let o of items)if(o.ao!=null)ids.fill(-1,4*o.ao,4*o.ao+4)
    separate(m,v,idx,ids,()=>{})
 }else if(m.part==='Parked'){
    let ids=new Int32Array(m.n)
    for(let j=0;j<m.n;j++){
       let best=Infinity
       for(let i=0;i<parked.length;i++){
         let p=parked[i],d=Math.hypot(v[j*12]-p.x,v[j*12+2]+p.z)
         if(d<best){best=d;ids[j]=i}
       }
       assert(best<7.5)
    }
    separate(m,v,idx,ids,(i,meta,buf)=>{
       meta.model='Parked'+i;meta.part='Shell';localize(buf,parked[i].x,0,parked[i].z,Math.PI)
    })
 }else save(m,v,idx)
}
assert.equal(offset,input.length)
data.parts=parts
console.log(parts.length,'blocks,',items.reduce((a,o)=>(a[o.type]=(a[o.type]||0)+1,a),{}))
fs.writeFileSync(dst+'World.bytes',z.gzipSync(Buffer.concat(chunks),{level:5}))
fs.writeFileSync(dst+'SceneData.json',JSON.stringify(data))
