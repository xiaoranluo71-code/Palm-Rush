// Split the 1.2 packed waterfront into individual rigid props, retaining their authored UVs and linear colors.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),T=require('three')
const src='work/BeforeShoreProps/Assets/Resources/',out='work/UnityCheck/Assets/Resources/'
const data=JSON.parse(fs.readFileSync(src+'SceneData.json')),buf=zlib.gunzipSync(fs.readFileSync(src+'World.bytes'))
const ground=new Function(fs.readFileSync('work/coast.js','utf8').split('function initCoast')[0]+'\nreturn ground')()
const start=data.beachItems.length, objs=[],parts=[],chunks=[]
function add(kind,x,z,to=z,size=0){
 const y=ground(x,z)
 objs.push({kind,x,y,z,size,id:start+objs.length,groups:new Map(),counts:{}})
 data.beachItems.push({kind,position:{x,y:ground(x,to),z:-to},yaw:0,size,axis:[]})
}
for(let z=-360;z<=360;z+=90){
 add(6,14.6,z+10.9,z==360?349.1:z+10.9)
 if(z===360)continue
 for(const off of [20,51]){
   add(5,14.32,z+off)
   add(7,13.95,z+off+2.18)
 }
 if(z%180===0)add(8,10.45,z-23)
}
for(let edge of [-1,1]) for(let x of [27,52,74])add(6,x,edge*368,edge*358.5,1)
const before=data.obstacles.length
data.obstacles=data.obstacles.filter(b=>!objs.some(o=>Math.abs(o.x-b.x)<1e-5&&Math.abs(o.z-b.z)<1e-5&&(o.kind===5&&b.w===.65&&b.d===2.32||o.kind===6&&b.w===.32&&b.d===.32)))
assert.equal(before-data.obstacles.length,25)
function store(m,v,i) {
 if(!i.length)return
 parts.push({...m,n:v.length/12,k:i.length})
 chunks.push(Buffer.from(v.buffer,v.byteOffset,v.byteLength),Buffer.from(i.buffer,i.byteOffset,i.byteLength))
}
function region(m,o,x,y,z) {
 const w=x-o.x,d=z-o.z,dx=Math.abs(w),dz=Math.abs(d),tex=m.map
 if(o.kind===5)return !tex&&dx<.37&&dz<1.16&&y>.11&&y<1.24
 if(o.kind===7)return !tex&&dx<.4&&dz<.4&&y>.06&&y<1.23
 if(o.kind===8) {
    if(tex==='Tex020')return dz<.27 && dx<8.1
    return !tex&&((dx<.16&&dz<.16&&y>.03&&y<7.74)||(y>5.88&&y<8.45&&w>=-8.05&&w<.15&&dz<.27))
 }
 if(o.size)return tex==='Tex022'?dx<1.25&&dz<.12:!tex&&dx<.067&&dz<.067&&y>o.y-.1&&y<o.y+3.06
 return tex==='Tex019'?dx<1.35&&dz<.05:!tex&&((dx<.067&&dz<.067&&y>=-.01&&y<3.01)||(dx<1.35&&dz<.036&&y>1.97&&y<3.17))
}
function groupFor(o,m){
 let key=m.map
 if(!o.groups.has(key))o.groups.set(key,{m:{...m,model:'Beach',part:'Item'+o.id,shadow:!m.map},v:[],i:[]})
 return o.groups.get(key)
}
let offset=0
for(let m of data.parts) {
 if(m.part==='Street'&&m.map==='Tex021')m.role='breakwater'
 const v=new Float32Array(buf.buffer,buf.byteOffset+offset,m.n*12);offset+=v.byteLength
 const i=new Uint32Array(buf.buffer,buf.byteOffset+offset,m.k);offset+=i.byteLength
 if(m.part!=='Street'||m.lines||m.unlit&&m.map===''||!['','Tex019','Tex020','Tex022'].includes(m.map)){store(m,v,i);continue}
 let groups=[],ids=new Int32Array(m.n),remap=new Int32Array(m.n),remaining={m,v:[],i:[]}
 groups.push(remaining)
 for(let j=0;j<m.n;j++) {
  let k=j*12, x=v[k],y=v[k+1],z=-v[k+2]
  let which=x>2.3&&x<76&&y<8.5?objs.findIndex(o=>region(m,o,x,y,z)):-1
  let o=objs[which],g=remaining
  if(o){
    g=groupFor(o,m)
    groups[which+1]=g
    let type=m.map||(m.shadow?'cylinder':'box')
    o.counts[type]=(o.counts[type]||0)+1
  }
  ids[j]=which+1;remap[j]=g.v.length/12
  g.v.push(x-(o?.x||0),y-(o?.y||0),-z+(o?.z||0), ...v.subarray(k+3,k+12))
 }
 for(let k=0;k<i.length;k+=3) {
   let a=i[k],b=i[k+1],c=i[k+2]
   assert(ids[a]===ids[b]&&ids[b]===ids[c],'crossing triangle '+JSON.stringify([m.map,m.shadow,k,[a,b,c].map(r=>[ids[r],v[r*12],v[r*12+1],-v[r*12+2]])]))
   groups[ids[a]].i.push(remap[a],remap[b],remap[c])
 }
 if(m.map)assert.equal(remaining.i.length,0)
 store(m,new Float32Array(remaining.v),new Uint32Array(remaining.i))
}
assert.equal(offset,buf.length)
let printed=new Set()
for(const o of objs){
 let k=o.kind+'-'+o.size
 if(!printed.has(k))console.log('kind, size, positions',k, o.counts)
 printed.add(k)
 const expect=o.kind===5?{box:14*24}:o.kind===7?{cylinder:104}:o.kind===8?{cylinder:52,box:13*24,Tex020:4}:o.size?{cylinder:52,Tex022:4}:{box:24,cylinder:52,Tex019:4}
 assert.deepEqual(o.counts,expect,'unexpected geometry '+o.id)
}
// Fit a solid reverse to the thin signs and finish surfaces normally hidden when upright.
function enrich(o){
 const g=o.groups.get('')
 function geo(shape,color,x,y,z,rot=0,slope=0){
    const c=new T.Color(color)
    const geom=shape.rotateZ(slope).rotateY(rot).translate(x,y,z)
    const {position:p,normal:n,uv}=geom.attributes
    let base=g.v.length/12
    for(let j=0;j<p.count;j++)g.v.push(p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),n.getZ(j),uv.getX(j),uv.getY(j),c.r,c.g,c.b,1)
    for(let k of geom.index.array)g.i.push(base+k)
 }
 const box=(color,x,y,z,w,h,d,r=0)=>geo(new T.BoxGeometry(w,h,d),color,x,y,z,r)
 const disk=(color,y,r,h,n=16)=>geo(new T.CylinderGeometry(r,r,h,n),color,0,y,0)
 const steel=0x6a7376,edge=0xa3acaf,foot=0x303a3c
 if(o.kind===5){
   for(let side of [-1,1]){
      const z=.78*side
      box(foot,-.015,.415,z,.62,.058,.105)
      box(foot,0,.028,z,.609,.052,.137)
      box(steel,-.08,.305,z,.32,.052,.068)
      for(let x of [-.22,.242])box(edge,x,.532,z,.018,.01,.018)
      for(let y of [.611,.823,1.026])box(edge,-.216,y,z,.011,.021,.021)
   }
   box(0x453933,-.18,.235,0,.08,.073,1.61)
 }
 if(o.kind===7){
   disk(0x2c3736,.04,.368,.081)
   disk(0x415d52,.111,.357,.022)
   disk(0x8f9e95,.914,.363,.023)
   disk(0x283839,.967,.372,.037)
   disk(0x253635,1.028,.39,.095)
   disk(0x556258,1.095,.38,.042)
   disk(0x171f23,1.118,.241,.01)
   geo(new T.TorusGeometry(.249,.013,6,18).rotateX(Math.PI/2),0x7e857d,0,1.121,0)
   for(let k=0;k<8;k++){
     let r=(k+.5)*Math.PI/4
     function plate(color,u,y,w,h,l=.336){
       box(color,Math.sin(r)*l+Math.cos(r)*u,y,Math.cos(r)*l-Math.sin(r)*u,w,h,.009,r)
     }
     if(k%2===0){
       plate(0x224037,0,.605,.21,.275)
       plate(0xd8e5db,0,.675,.14,.016,.345)
       plate(0xd8e5db,0,.698,.066,.022,.345)
       plate(0xd8e5db,0,.585,.111,.13,.345)
       for(let u of [-.029,.0,.029])plate(0x355448,u,.586,.011,.093,.351)
     }
     for(let u of [-.116,.116])plate(0x567666,u,.51,.013,.731)
   }
 }
 if(o.kind===6){
   const yellow=o.size===1,sgn=o.z>0?1:-1
   const cy=yellow?2.7:2.57-o.y
   const z=yellow?sgn*.103:-.105
   const front=yellow?sgn:-1
   // Put the enamel face in front of the pole, not through its centre.
   const panel=o.groups.get(yellow?'Tex022':'Tex019').v
   for(let j=2;j<panel.length;j+=12)panel[j]=z+front*.041
   if(!yellow){
     for(let j=2;j<24*12;j+=12){
       assert(Math.abs(Math.abs(g.v[j])-.035)<.00003)
       g.v[j]+=z
     }
   }
   if(yellow)box(0x777671,0,cy,z,2.486,1.245,.064)
   const back=z-front*.052
   for(let y of [cy-.34,cy+.34]){
     box(steel,0,y,back,2.21,.065,.035)
     box(edge,0,y,back-front*.015,.224,.155,.135)
     for(let side of [-1,1])box(foot,side*.081,y,back-front*.086,.024,.024,.016)
   }
   disk(0x71797a,.061,.112,.122,10)
   disk(0x504e48,.107,.119,.032,10)
   for(let y of [.24,.41])disk(0xe8e6d7,y,.069,.064,10)
 }
 if(o.kind===8){
   box(steel,0,.061,0,.47,.132,.47)
   disk(edge,.187,.178,.144)
   for(let y of [.46,.73])disk(0xf1d996,y,.158,.12)
   for(let x of [-.18,.18])for(let z of [-.18,.18])box(foot,x,.14,z,.052,.067,.052)
 }
}
for(let o of objs){
 enrich(o)
 let j=0
 for(const [tex,g] of o.groups){
   const m={...g.m,role:'Piece'+(j++)}
   assert(g.i.every(idx=>idx>=0&&idx<g.v.length/12))
   assert(g.v.every(Number.isFinite))
   store(m,new Float32Array(g.v),new Uint32Array(g.i))
 }
}
assert.equal(objs.length,51)
data.parts=parts
console.log('packed props',objs.length,'all beach items',data.beachItems.length,'fixed obstacles',data.obstacles.length,'city',data.city.length)
fs.writeFileSync(out+'World.bytes',zlib.gzipSync(Buffer.concat(chunks),{level:5}))
fs.writeFileSync(out+'SceneData.json',JSON.stringify(data))
