const fs=require('node:fs'),T=require('three'),Z=require('node:zlib'),assert=require('node:assert/strict')
const {road,loop,gems,ground,height}=require('./grove-road.cjs')
const src='work/BeforeGrove/Assets/Resources/',out=process.argv[2]?require('node:path').resolve(process.argv[2])+'/':'work/UnityCheck/Assets/Resources/'
fs.mkdirSync(out,{recursive:true})
const data=JSON.parse(fs.readFileSync(src+'SceneData.json')),bytes=Z.gunzipSync(fs.readFileSync(src+'World.bytes'))
const blocks=[],parts=[]
const save=(m,v,i)=>{
 if(!i.length)return
 assert(v.length%12===0&&v.length/12<800000&&i.length<4000000)
 parts.push({...m,n:v.length/12,k:i.length})
 blocks.push(Buffer.from(v.buffer,v.byteOffset,v.byteLength),Buffer.from(i.buffer,i.byteOffset,i.byteLength))
}
let off=0,removed=0
for(let m of data.parts){
 const v=new Float32Array(bytes.buffer,bytes.byteOffset+off,12*m.n);off+=v.byteLength
 const i=new Uint32Array(bytes.buffer,bytes.byteOffset+off,m.k);off+=i.byteLength
 if(m.part!=='Street'||m.lines){save(m,v,i);continue}
 let keep=[]
 for(let a=0;a<i.length;a+=3){
  let drop=false
  for(let j=a;j<a+3;j++){
    const b=i[j]*12,x=v[b],y=v[b+1],z=-v[b+2]
    if(x<-381){
     // Strip the original west skyline, roofs and garden, including the slab below the opening.
     if(z>-339&&z<446||y<13.5&&z>=-377&&!['Tex007','Tex008','Tex009'].includes(m.map))drop=true
     if(x===-411&&Math.abs(z)===405)drop=true
    }
  }
  if(!drop)keep.push(i[a],i[a+1],i[a+2]);else removed++
 }
 if(keep.length===m.k){save(m,v,i);continue}
 const indices=new Int32Array(m.n).fill(-1),compact=[]
 for(let j=0;j<keep.length;j++){
   let k=keep[j]
   if(indices[k]===-1){indices[k]=compact.length/12;compact.push(...v.subarray(12*k,12*k+12))}
   keep[j]=indices[k]
 }
 save(m,new Float32Array(compact),new Uint32Array(keep))
}
assert(off===bytes.length)
console.log('cleared triangles',removed)
const rail=data.city.findIndex(b=>b.x===-382.8&&b.d===772)
assert(rail>0)
data.city.splice(rail,1,{x:-382.8,z:(188+386)/2,w:.52,d:198,r:0},{x:-382.8,z:(172-386)/2,w:.52,d:558,r:0})
data.countryRoad=road;data.countryLoop=loop;data.gems.push(...gems)
data.art.push({name:'GroveSigns',repeat:false})
data.art.push({name:'GroveFoliage',repeat:false})
data.parkingModels=data.parked.map((_,i)=>i)
function park(x,z,model){
 const p=data.parked[model]
 data.parkingModels.push(model)
 data.parked.push({...p,x,z})
}
let ridge=false
const oldCity=data.city.length
function approach(x,z){return (z< -156&&x< -390)||(Math.abs(x+1029)<10 && z< -76)}
const {sin,cos,PI,atan2,hypot,abs,min,max,floor,round}=Math
let seed=498762
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[floor(rand()*a.length)],between=(a,b)=>a+rand()*(b-a)
function solid(x,z,w,d,r=0){if(!ridge&&w<3&&d<3&&approach(x,z))return;data.city.push({x,z,w,d,r})}
const bins=new Map(),stock=new Map(),identity=new T.Matrix4()
const mat=(x,y,z,w=1,h=1,d=1,ry=0,rz=0,rx=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(w,h,d))
const type={
  crown:{map:'GroveFoliage',role:'foliage',cut:.34},
  basic:{},road:{map:'asphalt',role:'country',shadow:false}, bank:{map:'sand',role:'gravel',shadow:false},soil:{map:'sand',role:'gravel',shadow:false},
  grass:{map:'Pasture',role:'pasture',shadow:false},canal:{map:'sand-n',role:'canal',shadow:false},flat:{shadow:false},
  signs:{map:'GroveSigns',unlit:true,shadow:false},wire:{shadow:false,unlit:true},bark:{map:'Tex010'},leaves:{map:'Tex011',cut:.38},
  ao:{map:'Tex006',unlit:true,alpha:.6,shadow:false}
}
function batch(style,x,z){
 let key=(ridge?'Hill':'')+style+'-'+floor(x/162)+'-'+floor(z/166)
 if(!bins.has(key))bins.set(key,{m:{model:ridge?'Ridge':'Grove',part:key,role:'',map:'',alpha:-1,cut:0,unlit:false,add:false,metal:0,rough:.82,shadow:true,kind:false,lines:false,...type[style]},n:0,k:0,blocks:[]})
 return bins.get(key)
}
function put(g,c,m,style='basic',uv=null){
 if(!ridge&&['bark','leaves','crown','wire','basic','ao','flat'].includes(style)&&approach(m.elements[12],m.elements[14]))return
 let {position:p,normal:n,color:colors,uv:u}=g.attributes
 let color=typeof c==='number'?new T.Color(c):c
 const a=m.elements,b=batch(style,a[12],a[14]),normal=new T.Matrix3().getNormalMatrix(m),pos=new T.Vector3()
 let v=new Float32Array(p.count*12),i=new Uint32Array(g.index?g.index.count:p.count)
 for(let j=0;j<p.count;j++){
   let k=j*12
   pos.fromBufferAttribute(p,j).applyMatrix4(m);v[k]=pos.x;v[k+1]=pos.y;v[k+2]=-pos.z
   pos.fromBufferAttribute(n,j).applyNormalMatrix(normal)
   v[k+3]=pos.x;v[k+4]=pos.y;v[k+5]=-pos.z
   if(u){
     v[k+6]=uv?uv[0]+uv[2]*u.getX(j):u.getX(j)
     v[k+7]=uv?uv[1]+uv[3]*u.getY(j):u.getY(j)
   }
   v[k+8]=color.r*(colors?colors.getX(j):1)
   v[k+9]=color.g*(colors?colors.getY(j):1)
   v[k+10]=color.b*(colors?colors.getZ(j):1)
 }
 const flip=m.determinant()>0
 for(let j=0;j<i.length;j++){
   const r=flip?j%3===1?j+1:j%3===2?j-1:j:j
   i[j]=b.n+(g.index?g.index.getX(r):r)
 }
 b.blocks.push({v,i});b.n+=p.count;b.k+=i.length
}
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(1,1),tube=new T.CylinderGeometry(1,1,1,7),ball=new T.IcosahedronGeometry(1,0)
function box(x,y,z,w,h,d,c,ry=0,rz=0,rx=0,style='basic'){put(cube,c,mat(x,y,z,w,h,d,ry,rz,rx),style)}
function post(x,y,z,h,r,c){put(tube,c,mat(x,y,z,r,h,r))}
function beam(a,b,w,c,style='basic',width=w){
 const av=new T.Vector3(...a),bv=new T.Vector3(...b),v=bv.clone().sub(av)
 put(cube,c,new T.Matrix4().compose(av.lerp(bv,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()),new T.Vector3(w,v.length(),width)),style)
}
function quad(style,p,c,uv){
 const x=p[0][0],z=p[0][2],geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p.flatMap(q=>[q[0]-x,q[1],q[2]-z]),3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv||[0,0,1,0,1,1,0,1],2))
 geo.setIndex([0,2,1,0,3,2]);geo.computeVertexNormals()
 put(geo,c,mat(x,0,z),style)
}
function pad(x,z,w,d,y,col,style='flat',tile=1){
 put(plane,col,mat(x,y,z,w,d,1,0,0,-PI/2),style,[x/tile,z/tile,w/tile,d/tile])
}
const distance=(x,z)=>{let best=1e8; for(let p of road){let a=x-p.x,b=z-p.y;best=min(best,a*a+b*b)}return Math.sqrt(best)}
function finish(){
 let verts=0,tris=0
 for(let b of bins.values()){
   const v=new Float32Array(b.n*12),idx=new Uint32Array(b.k)
   let a=0,j=0
   for(let p of b.blocks){v.set(p.v,a);idx.set(p.i,j);a+=p.v.length;j+=p.i.length}
   assert(v.every(Number.isFinite))
   save(b.m,v,idx)
   verts+=b.n;tris+=b.k/3
 }
 console.log('rural batches',bins.size,'vertices',verts,'triangles',tris,'solids',data.city.length-oldCity)
 data.parts=parts
 fs.writeFileSync(out+'SceneData.json',JSON.stringify(data))
 fs.writeFileSync(out+'World.bytes',Z.gzipSync(Buffer.concat(blocks),{level:4}))
}
// Fields are cut out for the canal. The bridge deck follows the physics profile.
data.art.push({name:'Pasture',repeat:true})
function field(x0,x1,z0,z1){
 for(let x=x0;x<x1;x+=132)for(let z=z0;z<z1;z+=124){
   let w=min(132,x1-x),d=min(124,z1-z)
   pad(x+w/2,z+d/2,w,d,.145,0xffffff,'grass',7.71)
 }
}
field(-1780,-640,-160,660)
field(-606,-408,-160,610)
// Meet the last mountain cell once, without two coplanar grass layers.
const {cityWest,cityNorth}=require('./ridge-land.cjs')
field(cityWest,-369.28,cityNorth,-160)
field(-408,-369.28,-160,405)
// Taper the verge at the western street edge under the asphalt and its gravel shoulders.
for(let z=-405;z<405;z+=90){
 const u=-369.28/7.71,v=z/7.71,du=.63/7.71,dv=90/7.71
 quad('grass',[[-369.28,.145,z],[-368.65,-.013,z],[-368.65,-.013,z+90],[-369.28,.145,z+90]],
      0xffffff,[u,v,u+du,v,u+du,v+dv,u,v+dv])
}
pad(-623,237.5,34,795,-.18,0xffffff,'canal',45)
for(const side of [-1,1]){
 let x=-623+17*side
 for(let z=-160;z<615;z+=15){
   quad('bank',[[x,.145,z],[x-4*side,-.3,z],[x-4*side,-.3,z+15],[x,.145,z+15]],0xdecd95,[0,0,1,0,1,3,0,3])
 }
}
const paint=0xe3dbbd,steel=0x8c9394,tar=0x464441,pine=0x594534,white=0xe1dbca
function fence(x,z,u,v,kind=0,hit=true) {
 const rail=kind===1,log=kind===2,L=hypot(u-x,v-z),dx=(u-x)/L,dz=(v-z)/L
 const N=Math.ceil(L/(rail?4.1:log?5:6.4))
 if(hit)solid((x+u)*.5,(z+v)*.5,abs(u-x)+.17,abs(v-z)+.17)
 const here=(i,h)=>[x+(u-x)*i/N,.145+h,z+(v-z)*i/N]
 for(let i=0;i<=N;i++){
   let p=here(i,rail?.39:.59)
   box(...p,.16,rail?.85:1.23,.16,rail?steel:log?pine:0xd4c9ac)
   if(rail&&i%2===0)box(...here(i,.84),.185,.084,.18,0xfeb832)
   if(i===N)continue
   for(let h of (rail?[.56,.78]:log?[.47,.92]:[.54,.97]))
     beam(here(i,h),here(i+1,h),rail?.13:.096,rail?0xbdc3c2:log?0x876749:0xe7dfcc)
 }
}
fence(-1275,352,-383,352)
fence(-1275,-155,-1275,352)
for(let x of [-641,-605]){
 fence(x,-155,x,175.8,1);fence(x,184.2,x,352,1)
}
for(let s of [-1,1]){
 let z=180+s*4.29
 solid(-623,z,80.2,.31)
 for(let i=0;i<40;i++){
   let x=-663+2*i,y=height(x),h=height(x+2)
   beam([x,y+.17,z],[x+2,h+.17,z],.32,0xbeb9ae,'basic',.31)
   beam([x,y+.98,z],[x+2,h+.98,z],.108,0xd5d8d0)
   beam([x,y+.68,z],[x+2,h+.68,z],.07,0xb3c4bd)
   box(x,y+.66,z,.125,.72,.14,0x94a6a4)
   if(i%4===0)box(x,y+1.07,z,.19,.14,.16,0xffb130)
 }
 for(let x of [-663,-583]){
  box(x,.72,z,.52,1.15,.54,0xc9c6ba);box(x,1.32,z,.56,.115,.565,0xeae4d4)
  for(let i=0;i<5;i++)box(x,.36+i*.175,z,.534,.175,.435,i%2?0x403d3a:0xf8ac28)
 }
}
for(let x of [-640,-606])for(let s of [-1,1])box(x,.46,180+s*3.6,1,1.72,.9,0x817e73)
let along=0
const path=[{x:-368.65,y:180},{x:-369.28,y:180},...road.filter(p=>p.x< -369.28&&!(p.x< -583&&p.x> -663))]
let index=path.findIndex(p=>p.x< -663)
path.splice(index,0,...Array.from({length:81},(_,k)=>({x:-583-k,y:180})))
while(path.at(-1).y>175)path.pop()
path.push({x:-802.95,y:176.14})
const pointAt=(i,offset,dy=0)=>{
 let a=path[max(0,i-1)],b=path[min(path.length-1,i+1)],p=path[i],dx=b.x-a.x,dz=b.y-a.y,L=hypot(dx,dz)
 return [p.x-dz/L*offset,(i===0?.014:height(p.x))+dy,p.y+dx/L*offset]
}
for(let i=0;i<path.length-1;i++){
 const a=path[i],b=path[i+1],length=hypot(a.x-b.x,a.y-b.y),v=along/8,w=(along+length)/8
 let bridge=(a.x+b.x)*.5> -663&&(a.x+b.x)*.5< -583
 quad('road',[pointAt(i,-4),pointAt(i,4),pointAt(i+1,4),pointAt(i+1,-4)],bridge?0xfff8ee:0xf3f2ef,[0,v,1,v,1,w,0,w])
 for(let s of [-1,1]){
   let off=s*(bridge?4.47:4.72+.08*sin(i*.52))
   quad(bridge?'flat':'soil',[pointAt(i,s*4),pointAt(i,off,-.015),pointAt(i+1,off,-.015),pointAt(i+1,s*4)],
      bridge?0x9d9b8e:0xdbcdab,[0,2*v,.22,2*v,.22,2*w,0,2*w])
   if(bridge)quad('flat',[pointAt(i,off,-.015),pointAt(i,off,-.55),pointAt(i+1,off,-.55),pointAt(i+1,off,-.015)],0x9e9b91)
 }
 along+=length
}
pad(-803,174.3,7.3,.28,.188,paint)
pad(-803,175.58,8.4,1.1,.164,0x63605d)
const bark=new T.CylinderGeometry(.144,.285,1,7,5)
for(let j=0;j<bark.attributes.position.count;j++){
 let pos=bark.attributes.position, t=pos.getY(j)+.5
 pos.setX(j,pos.getX(j)+.66*t*t)
}
bark.computeVertexNormals()
const leaf=new T.PlaneGeometry(1,1,6,1)
for(let j=0;j<leaf.attributes.position.count;j++){
 const pos=leaf.attributes.position,t=pos.getX(j)+.5
 pos.setXYZ(j,t,.217*sin(PI*t)-.26*t*t,pos.getY(j)*.45)
}
leaf.computeVertexNormals()
const palmColors=[0x365021,0x51651f,0x566728,0x6d832c,0x486423,0x72813a,0x263d1b]
const foliage=[0x425e28,0x344d25,0x516323,0x56762b,0x324923,0x708337]
const trees=[]
function palm(x,z,h,hit=true,size=1){
 const a=rand()*PI*2,w=between(.87,1.2)*size
 const u=x+.66*cos(a)*w,v=z-.66*sin(a)*w
 put(bark,0xe1dacf,mat(x,.12+h/2,z,w,h,w,a),'bark')
 put(ball,0x59432c,mat(u,h+.15,v,.45,.68,.45))
 for(let n=0;n<(size<.8?11:18);n++){
   const l=between(3.2,4.75)*size*(n>14?.78:1)
   put(leaf,pick(palmColors),mat(u,h+.22,v,l,l,l,n*2.399+a,n<5?-.43+rand()*.17:n<10?-.16+rand()*.26:n<15?.12+rand()*.37:.66+rand()*.2,between(-.59,.59)),'leaves')
 }
 if(hit){
   solid(x,z,.5*w,.5*w,.25*w)
   put(plane,0xffffff,mat(x,.16,z,3.7,3.7,1,0,0,-PI/2),'ao')
 }
 trees.push([x,z])
}
function canopy(x,y,z,w,h,r,tint,id,n){
 const uv=[(id+.004)/3,.004,.992/3,.992]
 for(let i=0;i<n;i++){
   const a=r+i*PI/n
   put(plane,tint,mat(x,y,z,w,h,1,a,0,((i&1)?1:-1)*.23), 'crown',uv)
 }
}
function bush(x,z,r,h,bright=false){
 let tint=bright?pick([0xffef9b,0xe4ffbd,0xfff3be]):pick([0xceebdf,0xb3d6c9,0xeedfb3,0xeefcd3,0xc9d9c5,0xfffada])
 let w=between(.85,1.3),angle=rand()*6,lean=rand()*.45
 let high=h>3
 canopy(x,h*.54+.04,z,r*w*2.23,h*1.48,angle,tint,high?2:0,high?3:4)
 if(!high)put(plane,0xffffff,mat(x,.162,z,r*3.26,r*2.91,1,angle,0,-PI/2),'ao')
}
function fan(x,z,size){
 for(let j=0;j<9;j++){
   const s=between(.9,1.8)*size
   put(leaf,pick(palmColors),mat(x,.178,z,s,s,s,j*2.4+size,between(.3,1.46),rand()-.5),'leaves')
 }
}
function orange(x,z,fruit=true,hit=true){
 const h=between(1.6,2.32),w=between(1.5,2.7),a=rand()*6
 post(x,.11+h/2,z,h,.17,0x534331)
 if(hit)solid(x,z,.34,.34,.17)
 for(let k=0;k<5;k++){
  let px=x+w*.47*cos(k*1.25+a),pz=z+w*.47*sin(k*1.25+a),y=h+rand()*.78
  let shade=pick([0xddf2ce,0xf2f4da,0xfdeecb,0xc1e0c7]),stretch=rand(),phase=rand()
  if(k<3){
   beam([x,h*.52,z],[px,y,pz],.091,0x654c39)
   canopy(px,y,pz,1.77*w,2.8+stretch,phase*PI,shade,fruit||k===0?1:0,3)
  }
  if(fruit)for(let q=0;q<3;q++){
   const t=k*1.25+a+rand()-.5
   const hue=pick([0xff9222,0xee7921,0xf3bb39]),lift=rand()-.54
   if(k<3&&q===0)put(ball,hue,mat(px+w*.375*cos(t),y+lift,pz+w*.33*sin(t),.09,.094,.086))
  }
 }
 if(hit)put(plane,0xffffff,mat(x,.159,z,6,6,1,0,0,-PI/2),'ao')
}
function picture(id,x,y,z,w,angle){
 put(plane,0xffffff,mat(x,y,z,w,w*.5,1,angle),'signs',[(id%2)/2+.001,1-(1+floor(id/2))/4+.001,.498,.248])
}
function sign(id,x,z,w,r,base=1.51){
 const a=cos(r),b=sin(r),mid=base+w*.25,wood=id===2||id===5
 const sides=w<2.7?[0]:[-.31,.31]
 for(let f of sides){
   let px=x+a*w*f,pz=z-b*w*f
   box(px,mid*.5+.09,pz,wood?.18:.103,mid,.118,wood?pine:steel,r)
   solid(px,pz,.19,.19,.06)
 }
 box(x,mid,z,w+.085,w*.5+.074,.138,wood?0x634e32:0x828882,r)
 picture(id,x+b*.079,mid,z+a*.079,w,r)
 for(let v of [-.14,.14])box(x-b*.105,mid+w*v,z-a*.105,w*.92,.085,.08,wood?0x917653:0xa5aaa3,r)
}
const east=PI/2,west=-PI/2
sign(7,-10.4,202.5,3.15,0,2.52)
sign(0,-285,170.12,3.2,east,2.12)
sign(0,-376,172.96,3.64,east,1.76)
sign(1,-396,186.45,3.18,west)
sign(1,-580,187.15,3.05,west)
sign(2,-705,171.8,5.65,east,.96)
sign(5,-789,172.92,3.81,east,1.18)
sign(6,-810,163.1,3.22,PI,1.76)
sign(1,-731,186.9,3.36,west)
for(let i=0;i<15;i++)bush(-705+between(-1.1,1.16),171.68+between(-3.2,3.2),between(.32,.8),between(.42,.89),true)
function building(group,x,z,r){
 const c=cos(r),s=sin(r)
 group.position.set(x,.145,z);group.rotation.y=r
 group.updateMatrixWorld(true)
 group.traverse(obj=>{if(obj.geometry)put(obj.geometry,obj.material.color,obj.matrixWorld)})
 for(const p of group.userData.solids)solid(x+c*p.x+s*p.z,z-s*p.x+c*p.z,abs(c)*p.w+abs(s)*p.d,abs(c)*p.d+abs(s)*p.w)
 const f=group.userData.sign
 if(f)picture(3,x+c*f.x+s*(f.z+.019),.145+f.y,z-s*f.x+c*(f.z+.019),f.w,r)
}
const home=require('./grove-homes.cjs')
let homes=0
function cottage(x,z,s){
 const sign=homes%2===0?1:-1
 if([0,2,5,6,9,10,13,14,16].includes(homes))park(x-s*sign*7.859,z-s*7.35,[3,4,7,2,5,9,8][homes%7])
 building(home(homes++),x,z,s<0?0:PI)
 for(let q of [-1,1]){
  let px=x+q*between(10.89,12.9)
  if(rand()<.86)palm(px,z-s*between(3,9),between(6.4,10.7))
  for(let j=0;j<5;j++)bush(px+rand(),z-s*(j*1.42+2),.95,1.14)
 }
 orange(x+between(-9,9),z+s*12,true)
 if(rand()>.35)palm(x+between(-13,13),z+s*10,between(6,10))
}
for(let i=0;i<8;i++){
 cottage(-840-32*i,162.5,-1)
 if(i!==3&&i!==6)cottage(-844-32*i,197.5,1)
}
for(let i=0;i<3;i++)cottage(i===1?-1090:-1000-29*i,-90.45,-1)
if(fs.existsSync('work/grove-market.cjs'))building(require('./grove-market.cjs')(),-774,200,PI)
pad(-774,190,26,10,.151,0xe7d7b4,'soil',6)
park(-783,190,2);park(-766,190,4)
for(const dx of [-16,16])palm(-774+dx,199,between(8,12))
// A riveted elevated water tank on open cross-braced legs.
function tower(x,z){
 const r=1.13
 for(let j=0;j<6;j++){
  let a=j*PI/3,b=(j+1)*PI/3
  const leg=(a,y)=>[x+(5.45-.075*y)*cos(a),y,z+(5.45-.075*y)*sin(a)]
  beam(leg(a,.14),leg(a,23),.32,0xb0bdb3)
  const f=leg(a,.14)
  solid(f[0],f[2],.72,.72)
  box(f[0],.6,f[2],.78,1,.78,0xa6a394)
  for(let y=0;y<21;y+=7){
    if(y>1)beam(leg(a,y),leg(b,y),.13,0x65857f)
    beam(leg(a,y),leg(b,y+7),.062,0x778884)
    beam(leg(b,y),leg(a,y+7),.062,0x778884)
  }
 }
 post(x,11,z,22,.465,0x85aaa3);solid(x,z,1,1,.5)
 put(new T.CylinderGeometry(6.2,1.1,4,32),0x82aca6,mat(x,21.4,z))
 put(new T.CylinderGeometry(6.2,6.2,6.5,32),0xc1dbd1,mat(x,26.48,z))
 put(new T.ConeGeometry(6.42,2,32),0x3b8788,mat(x,30.74,z))
 for(let y of [23.25,23.68,29.32,29.81])put(new T.CylinderGeometry(6.29,6.29,.138,32),0x437f79,mat(x,y,z))
 for(let i=0;i<34;i++)post(x+cos(i*.185)*6.6,23.87,z+sin(i*.185)*6.6,1.13,.033,steel)
 for(let y of [23.3,24.4])put(new T.TorusGeometry(6.62,.066,5,38).rotateX(PI/2),steel,mat(x,y,z))
 for(let j=0;j<3;j++){
    let dir=r+2*PI*j/3
    for(let k=0;k<16;k++){
      let a=dir-.70+k*.0875+.04375
      put(plane,0xffffff,mat(x+sin(a)*6.23,26.52,z+cos(a)*6.23,.55,4.33,1,a),'signs',[.001+.498*k/16,.251,.498/16,.248])
    }
 }
 post(x,32.1,z,1.2,.057,steel)
}
tower(-703,94)
function safe(x,z,r){
 if(distance(x,z)<r||abs(x+623)<20||abs(x+803)<13&&abs(z-180)<14)return false
 return !data.city.slice(oldCity).some(b=>abs(b.x-x)<b.w*.5+1.9 && abs(b.z-z)<b.d*.5+1.9)
}
// Irregular paired specimens and lower clumps, with denser crowns at the village approach.
let anchor=0
for(let i=5;i<road.length-2;i++){
 const p=road[i],q=road[i+1],a=atan2(q.y-p.y,q.x-p.x)
 anchor+=hypot(q.x-p.x,q.y-p.y)
 if(anchor<16+rand()*4)continue
 anchor=0
 if((p.x>-667&&p.x< -579)||p.x> -390||(p.x< -816&&p.x> -1085&&p.y>140)||(p.y< -57&&p.x< -986&&p.x> -1087))continue
 for(let side of [-1,1]){
   if(rand()<.13)continue
   let lateral=between(6.3,9.4),slip=between(-3,3),x=p.x+side*sin(a)*lateral+slip*cos(a),z=p.y-side*cos(a)*lateral+slip*sin(a)
   if(!safe(x,z,6.1))continue
   palm(x,z,between(6.25,12.46))
   if(rand()<.56)fan(x+between(-1.08,1.08),z+between(-1.42,1.42),1.02)
   if(rand()>.5)for(let k=1;k<=5;k++)bush(x+side*sin(a)*(2.1+k*.58)+cos(a)*between(-3,3),z-side*cos(a)*(2.1+k*.58)+sin(a)*between(-3,3),between(.5,1.69),between(.58,1.34),true)
 }
}
for(let [x,z,h] of [[-386,172,8.2],[-387,188,11],[-411,170.3,10.6],[-417,188,9.6],[-698,168,9.5],[-709,168.7,10],[-1077,171,7.2],[-1095,187,8.5]])if(safe(x,z,5.9))palm(x,z,h)
// Swaying power lines down the inland side of County Road 6.
let last
for(let i=7;i<road.length-3;i+=14){
 let p=road[i],q=road[i+1],a=atan2(q.y-p.y,q.x-p.x),x=p.x+sin(a)*8.04,z=p.y-cos(a)*8.04
 if(x> -385||x< -1145||abs(x+623)<42||!safe(x,z,6.6))continue
 const top=8.11+rand()*.43
 post(x,top/2,z,top,.127,0x605141);solid(x,z,.258,.258,.129)
 box(x,top-.63,z,2.15,.141,.151,0x594337,-a+PI/2)
 let points=[]
 for(let j of [-1,1]){
    let u=x+j*.84*sin(a),v=z-j*.84*cos(a)
    post(u,top-.435,v,.286,.075,0x464b42)
    points.push([u,top-.31,v])
 }
 if(last&&hypot(last[0][0]-x,last[0][2]-z)<84)for(let k=0;k<2;k++){
   let p=last[k],q=points[k]
   const pt=t=>p.map((v,j)=>v+(q[j]-v)*t-(j===1?3.3*t*(1-t):0))
   for(let j=0;j<10;j++)beam(pt(j*.1),pt((j+1)*.1),.028,0x4a4237,'wire')
 }
 last=points
}
for(let x of [-597,-650]){
 for(let z=-135;z<338;z+=19+10*rand()){
   if(abs(z-180)<18)continue
   palm(x+between(-2,2),z,between(5.9,11))
   for(let j=0;j<6;j++)bush(x+between(-2,2),z+between(-5,7),between(.55,2),between(.7,1.9))
 }
}
// Stands of cypress and low palms give the open land a receding tree line.
const crown=new T.IcosahedronGeometry(1,0)
for(let j=0;j<388;j++){
 let x=between(-1310,-421),z=j<169?between(-208,-162):j<330?between(361,403):between(-168,360)
 if(j>=330)x=between(-1343,-1287)
 if(abs(x+623)<18)continue
 if(j%5===0)palm(x,z,between(6,13),false,.79)
 for(let k=0;k<3;k++)bush(x+between(-4,4),z+between(-2,3),between(3,7),between(3,11))
}
for(let j=0;j<95;j++){
 let x=between(-573,-426),z=between(-128,325)
 if(distance(x,z)<28)continue
 for(let k=0;k<4;k++)bush(x+between(-4,4),z+between(-5,5),between(2.4,4.2),between(1.9,4.7))
 if(j%2===0)palm(x,z,between(6,12))
}
function orchard(x,z,n,m,dx,dz){
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  let u=x+i*dx,v=z+j*dz
  if(distance(u,v)<9||abs(u+803)<16&&abs(v-180)<20)continue
  orange(u,v,i===0||i===n-1||j===0||j===m-1)
 }
}
orchard(-827,224,14,5,-15,12)
orchard(-1177,5,7,10,12,11)
orchard(-966,70,8,6,14,12)
orchard(-703,209,6,7,-10,12)
orchard(-574,120,9,4,12,-12)
for(let [x,z,u,v] of [[-1192,44,-1192,97],[-1189,119,-1081,119],[-978,55,-844,55],[-977,55,-977,130],[-843,55,-843,128],[-1160,132,-1110,132],[-1084,217,-912,217],[-892,217,-715,217],[-698,207,-698,291],[-467,128,-581,128]])fence(x,z,u,v,2)
for(let j=0;j<59;j++){
 const x=between(-1247,-681),z=between(-137,322)
 if(distance(x,z)<40||!safe(x,z,38))continue
 palm(x,z,between(5,10))
 for(let k=0;k<6;k++)bush(x+between(-7,8),z+between(-5,4),between(1.4,3.25),between(1.4,3.72),k%3===1)
}
// Clumps of wiry dune grass at the shoulders and along the canal.
const blade=new T.BufferGeometry()
blade.setAttribute('position',new T.Float32BufferAttribute([-.032,0,0,.032,0,0,.22,1,0],3))
blade.setIndex([0,1,2]);blade.computeVertexNormals()
for(let i=5;i<road.length;i++){
 let p=road[i],q=road[i-1],a=atan2(p.y-q.y,p.x-q.x)
 if(abs(p.x+623)<42||p.x> -388||(abs(p.x+803)<16&&p.y>160))continue
 for(let side of [-1,1]){
  let o=between(5,7.5),x=p.x+side*sin(a)*o,z=p.y-side*cos(a)*o
  if(distance(x,z)<4.95)continue
  if(rand()<.25&&o>6&&!(z>140&&x< -834&&x> -1100))bush(x,z,.71,between(.45,1.03),true)
  for(let k=0;k<10;k++){
    let tint=pick([0x998b44,0x788741,0x51612b,0xb5ad63,0x889343]), m=mat(x+between(-.5,.5),.136,z+between(-.54,.54),.7,between(.10,.34),1,rand()*PI*2,rand()*.79)
    if(!approach(x,z)&&(p.x>-825||p.x< -1090||p.y<140))put(blade,tint,m,'flat')
  }
 }
}
for(let j=0;j<380;j++){
 let x=-623+(j%2?-1:1)*between(15.4,16.94),z=between(-160,371)
 if(abs(z-180)<7)continue
 for(let k=0;k<9;k++)put(blade,pick(foliage),mat(x+between(-.27,.27),-.11,z+between(-.44,.45),1.22,between(.71,1.95),1,rand()*PI*2,rand()*.39),'flat')
}
console.log('palms',trees.length,'houses',homes)
for(let b of data.city.slice(oldCity)){
 if(b.x> -360)continue
 const d=Math.min(...road.map(p=>hypot(max(0,abs(p.x-b.x)-b.w*.5),max(0,abs(p.y-b.z)-b.d*.5))))
 if(d<3.97)console.log('narrow',d.toFixed(1),b)
}
ridge=true
require('./ridge-model.cjs')({T,fs,type,mat,put,box,post,beam,quad,pad,solid,plane,tube,ball,data,canopy,out})
finish()
