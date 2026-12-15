const {road,dist,altitudes:H,idxAt,river,riverAt,map,L,lerp,clamp,S}=require('./ridge-road.cjs')
const {near,at,noise,crags,heights,shadows,step,nx,nz,ox,oz,save,natural,cityWest,cityNorth}=require('./ridge-land.cjs')
const {PI,abs,hypot,sin,cos,atan2,min,max,round,floor,pow}=Math
module.exports=({T,fs,type,mat,put,box,post,beam,quad,pad,solid,plane,tube,ball,data,canopy,out})=>{
save(out)
let seed=92241
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[floor(rnd()*a.length)],range=(a,b)=>a+rnd()*(b-a)
const start=data.city.length
data.gems.push(...map.gems)
Object.assign(data,{...map,gems:data.gems})
data.art.push({name:'RidgeRock',repeat:true},{name:'Whitewater',repeat:true},{name:'RidgeSigns',repeat:false},{name:'RidgeTrees',repeat:false})
Object.assign(type,{
  terrain:{map:'Pasture',role:'terrain',shadow:false},skyline:{map:'Pasture',role:'terrain',shadow:false},
  granite:{map:'RidgeRock',role:'stone'},pine:{map:'RidgeTrees',role:'pine',cut:.36},
  spring:{map:'Whitewater',role:'stream',shadow:false},moss:{map:'RidgeRock',role:'stone',shadow:false},
  board:{map:'RidgeSigns',unlit:true,shadow:false},tarmac:{map:'asphalt',role:'alpine',shadow:false}
})
const geo=(a,dim)=>new T.Float32BufferAttribute(a,dim)
function mesh(style,o,p,n,uv,c,idx){
 let g=new T.BufferGeometry()
 g.setAttribute('position',geo(p,3));g.setAttribute('uv',geo(uv,2))
 if(c)g.setAttribute('color',geo(c,3))
 g.setIndex(idx)
 if(n)g.setAttribute('normal',geo(n,3));else g.computeVertexNormals()
 put(g,0xffffff,mat(...o),style)
}
function landscape(x0,z0,cols,rows,tile,far=false){
 // The last tiles may straddle both edges. Split the corner tile into two
 // rectangles sharing a row. Never draw highland triangles under city streets.
 if(x0+cols*tile>cityWest && z0+rows*tile>cityNorth){
  const westCols=max(0,(cityWest-x0)/tile),northRows=max(0,(cityNorth-z0)/tile)
  if(northRows)landscape(x0,z0,cols,northRows,tile,far)
  if(westCols)landscape(x0,z0+northRows*tile,westCols,rows-northRows,tile,far)
  return
 }
 let p=[],n=[],uv=[],c=[],idx=[]
 const elevation=(x,z)=>at(x,z)
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  let x=x0+i*tile,z=z0+j*tile,alt=elevation(x,z)
  let dx=elevation(x-tile,z)-elevation(x+tile,z),dz=elevation(x,z-tile)-elevation(x,z+tile)
  let k=hypot(dx,2*tile,dz)
  p.push(i*tile,alt,j*tile);n.push(dx/k,2*tile/k,dz/k)
  uv.push(x*.086,z*.086)
  const steep=S(.18,.66,hypot(dx,dz)/(2*tile)),t=noise(x,z,57)*.5+noise(x,z,16)*.31+noise(x,z,6)*.19
  const light=clamp(.60+t*.55),moss=S(.2,.78,light),rock=S(.25,.96,steep+t*.25)
  let forest=new T.Color(0x314639).lerp(new T.Color(0x829343),moss)
  forest.lerp(new T.Color(0x8f8776).lerp(new T.Color(0x424744),light),rock)
  forest.lerp(new T.Color(0xa1b35a),.86*S(253,160,-z))
  if(!far){
    // Feather the treeline into the pale verge outside the west guardrail.
    const verge=S(36,0,hypot(max(0,cityWest-x),max(0,cityNorth-z)))
    if(verge>0)forest.lerp(new T.Color(0xe9ebce),verge)
    let shade=.91
    for(let s of [10,22,48,90])if(elevation(x+s,z+s*.76)>alt+s*1.23)shade*=.89
    forest.multiplyScalar(shade)
  }
  c.push(forest.r,forest.g,forest.b)
  if(i&&j){
   let a=j*(cols+1)+i,b=a-1,d=a-cols-1,e=d-1
   idx.push(e,b,a,e,a,d)
  }
 }
 mesh(far?'skyline':'terrain',[x0,0,z0],p,n,uv,c,idx)
}
for(let i=0;i<nx-1;i+=64)for(let j=0;j<nz-1;j+=64)
 landscape(ox+i*step,oz+j*step,min(64,nx-1-i),min(64,nz-1-j),step)
// Continue the far skyline with a lower resolution apron behind the playable ridges.
for(let i=0;i<10;i++)for(let j=0;j<9;j++){
 let x=-2220+i*200,z=-2100+j*200
 if(z>=-1300&&x>=-1420&&x< -420)continue
 if(x>=-420&&z>=-500)continue
 if(z>=-1300&&x===-420)landscape(-260,z,4,20,10,true)
 else landscape(x,z,20,20,10,true)
}
// A surface ribbon ordered from spring to village. V increases with downstream arc length.
let arc=0
for(let i=0;i<river.length-1;i++){
 let a=river[i],b=river[i+1],len=hypot(b.x-a.x,b.y-a.y,b.h-a.h)
 function mark(o,f){return [o.x+f*o.z,o.h,o.y]}
 for(let k=0;k<6;k++){
  let u=k/3-1,v=(k+1)/3-1
  quad('spring',[mark(a,u),mark(a,v),mark(b,v),mark(b,u)],0xffffff,[u,arc,v,arc,v,arc+len,u,arc+len])
 }
 arc+=len
}
const end=road.at(-1)
function point(i,d=0,dh=0){
 const p=road[i],a=road[max(0,i-1)],b=road[min(i+1,road.length-1)]
 const dx=b.x-a.x,dz=b.y-a.y,len=hypot(dx,dz)
 return [p.x-dz*d/len,H[i]+dh,p.y+dx*d/len]
}
const roadEdge=(p,q,r=.17)=>solid((p[0]+q[0])/2,(p[2]+q[2])/2,abs(p[0]-q[0])+r,abs(p[2]-q[2])+r,r*.45)
function rail(p,q,i,hit=true){
 const up=(a,h)=>[a[0],a[1]+h,a[2]]
 beam(up(p,.685),up(q,.685),.17,0xa8ada5,'basic',.235)
 beam(up(p,.78),up(q,.78),.038,0xd0d6ce,'basic',.21)
 if(hit){
   const k=Math.ceil(hypot(q[0]-p[0],q[2]-p[2])/.98)
   const part=j=>p.map((v,i)=>lerp(v,q[i],j/k))
   for(let j=0;j<k;j++)roadEdge(part(j),part(j+1))
 }
 if(i%2===0){
  box(p[0],p[1]+.31,p[2],.154,1.09,.154,0x5e6864)
  if(i%4===0)box(p[0],p[1]+.864,p[2],.171,.104,.171,0xffbe3c)
 }
}
for(let i=0;i<road.length-1;i++){
 let v=dist[i]/8,w=dist[i+1]/8
 if(i>=1){
   const cut=i===1?.003:0
   if(i===1){
     quad('flat',[[-1033,.165,-77],[-1025,.165,-77],point(2,4),point(2,-4)],0x746e64)
     continue
   }
   quad('tarmac',[point(i,-4),point(i,4),point(i+1,4),point(i+1,-4)],0xe3e2db,[0,v,1,v,1,w,0,w])
 }
 for(let s of [-1,1]){
  if(i<2)continue
  quad('soil',[point(i,s*4),point(i,s*5.34,-.06),point(i+1,s*5.34,-.06),point(i+1,s*4)],0xb9ab8e,[0,2*v,.22,2*v,.22,2*w,0,2*w])
  quad('bank',[point(i,s*5.34,-.06),point(i,s*5.34,-.53),point(i+1,s*5.34,-.53),point(i+1,s*5.34,-.06)],0x7b7764)
  let pp=point(i,s*4.98),q=point(i+1,s*4.98)
  if(dist[i]<149||dist[i+1]>L-14.3)continue
  rail(pp,q,i)
 }
}
let disc=new T.CircleGeometry(15.65,88)
put(disc,0xcfc3a4,mat(end.x,228.019,end.y,1,1,1,0,0,-PI/2),'soil',[0,0,5,5])
for(let i=0;i<50;i++){
 let a=-PI+.405+(2*PI-.81)*i/50,b=a+(2*PI-.81)/50
 let f=t=>[end.x+15.23*cos(t),228,end.y+15.23*sin(t)]
 rail(f(a),f(b),i)
}
// Low split-rail fences trace the perimeter. The old fence across the river has been removed.
function guard(x,z,u,v){
 let total=Math.ceil(hypot(x-u,z-v)/3.4)
 let f=i=>{let a=lerp(x,u,i/total),b=lerp(z,v,i/total);return [a,at(a,b),b]}
 for(let i=0;i<total;i++){
   const p=f(i),q=f(i+1)
   box(p[0],p[1]+.45,p[2],.21,1.68,.21,0x68513c)
   for(let y of [.43,.97])beam([p[0],p[1]+y,p[2]],[q[0],q[1]+y,q[2]],.128,0x8c7a58)
 }
 solid((x+u)*.5,(z+v)*.5,abs(x-u)+.21,abs(z-v)+.21)
}
// Hand off to the existing concrete perimeter at its northwest corner.
guard(-1275,-155,-1275,-1150);guard(-1275,-1150,-383,-1150);guard(-383,-1150,-383,-385.8)
// Natural boulder barriers follow both banks. The lip of the spring closes the channel.
const variants=[]
for(let k=0;k<10;k++){
 let g=new T.IcosahedronGeometry(1,1),pos=g.attributes.position
 for(let j=0;j<pos.count;j++){
   let [x,y,z]=[pos.getX(j),pos.getY(j),pos.getZ(j)]
   let shape=1/(.86*pow(pow(abs(x),4)+pow(abs(y),4)+pow(abs(z),4),.25)+.14)
   const val=shape*(1+.22*noise(4*x+1.3*z+k*7,5*y-z,2.5))
   pos.setXYZ(j,x*val+y*.15,val*y*.94,val*z+x*.25)
 }
 g.computeVertexNormals()
 variants.push(g)
}
function boulder(x,h,z,w,y,d,style='moss'){
 put(variants[abs(floor(x*7+z*21))%10],pick([0x8a8678,0x6e7166,0x797d72,0x8b9083,0x59635d]),mat(x,h,z,w,y,d,range(0,6),range(-.31,.31),range(-.2,.2)),style)
}
for(let side of [-1,1]){
 let prev
 for(let i=river.length-1;i>=0;i-=2){
   let r=river[i],x=r.x+side*(r.z+1.28),z=r.y,y=at(x,z)
   if(prev)roadEdge(prev,[x,y,z],.55)
   prev=[x,y,z]
   let plunge=abs(z+391)<11||abs(z+669)<11||abs(z+921)<11
   let w=range(1.33,2.41),t=range(1.1,2.28)
   if(plunge){w*=1.33;t*=2.64}
   if(z< -997)t*=.73
   boulder(x,max(r.h,y)-.48,z,w,t,w*1.35)
   if(rnd()<.26)boulder(x+side*w,max(r.h,y)-.3,z,w*.9,t*.74,w*.86)
 }
 roadEdge(prev,[river[0].x,river[0].h,-1101.5],.7)
}
for(let z of [-391,-669,-921]){
 const r=riverAt(-z)
 for(let i=0;i<34;i++){
   let side=i%2?1:-1,x=r.x+side*(r.z+range(3,16)),p=z+range(-10,10),h=at(x,p)
   boulder(x,h,p,range(2.6,7.1),range(4,12),range(3,7),'granite')
 }
}
// An exposed cleft at the eastern rim feeds the basin. Small shelves break up the lip.
for(let layer=0;layer<3;layer++){
  const h=layer*3.3+227.3
  for(let j=-4;j<=4;j++){
    let x=-766+layer*3.5+Math.abs(j)*.86
    if(Math.abs(j)<=1)continue
    boulder(x,h,-1030+j*3.23,range(3.8,6.8),range(2.7,6.7),range(3.3,5),'granite')
  }
}
boulder(-753,231,-1030,6.8,7,6,'granite')
for(let j=-2;j<=2;j++)boulder(-761,230,-1030+j*2.28,5.4,3.7,3.88,'granite')
const sourcePath=[[-757,235.45,2.82],[-760,234.96,3.6],[-765,234.11,4.3],[-766.3,232.9,4.08],[-766.9,229,4.58],[-767.7,227.7,4.55],[-770.1,227.505,5.76],[-776,227.41,6.7]]
let running=0
for(let i=1;i<sourcePath.length;i++){
 let [x,y,w]=sourcePath[i-1],[u,h,d]=sourcePath[i],next=running+hypot(x-u,y-h)
 quad('spring',[[x,y,-1030-w],[x,y,-1030+w],[u,h,-1030+d],[u,h,-1030-d]],0xffffff,[-1,running,1,running,1,next,-1,next])
 running=next
}
for(let j=0;j<116;j++){
 const q=j*2.4,dx=cos(q)*range(14,46),dz=sin(q)*range(13,33),x=-752+dx,z=-1034+dz
 if(x< -764&&abs(z+1030)<9)continue
 let y=at(x,z)
 if(y>227.45)canopy(x,y+1.4,z,range(3,7),range(2.9,6.6),rnd()*PI,0x849a7d,2,3)
}

// Brown timber parking signs and reflective direction boards.
function sign(id,x,y,z,w,a,base=1.05,rev=false){
 const rect=[[0,.5,.5,.5],[.5,.5,.5,.5],[0,0,.5,.5],[.5,0,.25,.5],[.75,0,.25,.5]][id]
 const h=id<3?w*.5:w,c=cos(a),s=sin(a),mid=y+base+h*.5,wood=id===1||id===2
 for(let off of w>2?[-.31,.31]:[0]){
  const X=x+c*w*off,Z=z-s*w*off
  let d=wood?.218:.117
  box(X,y+(base+h*.55)*.5-.4,Z,d,base+h*.55+.88,d,wood?0x67503a:0x88867c,a)
  solid(X,Z,d,d,.03)
 }
 box(x,mid,z,w+.055,h+.052,.145,wood?0x533722:0x5c6464,a)
 let [u,v,du,dv]=rect
 put(plane,0xffffff,mat(x+s*.122,mid,z+c*.122,w,h,1,a),'board',[rev?u+du-.002:u+.002,v+.003,(rev?-1:1)*(du-.004),dv-.006])
}
const orient=i=>atan2(road[i-1].x-road[i+1].x,road[i-1].y-road[i+1].y)
sign(0,-1021.4,.145,-81.3,4.13,.22,1.52)
sign(4,-1023,.145,-138,1.19,0)
sign(0,-1022.88,.145,-163,3.76,0,1.4)
sign(1,-865.5,228,-1061.75,5.46,-1.32,.94)
for(let m of [305,594,857]){
 let i=idxAt(m)
 sign(2,...point(i,6.13),3.45,orient(i),1.15)
}
const warn=[[-1,190],[-1,322],[1,345],[1,475],[-1,604],[-1,643],[1,736],[1,781],[-1,870],[-1,890],[1,963]]
for(let [s,d] of warn){
 let i=idxAt(d)
 let a=orient(i)
 for(let k=0;k<3;k++,i+=5){
   if(i>=road.length-2)break
   a=orient(i)
   let bend=Math.sin(orient(min(i+6,road.length-2))-orient(max(1,i-6)))
   sign(3,...point(i,bend>0?5.6:-5.6),1.16,a+(bend>0?-.44:.44),1.13,bend<0)
 }
}
// The upper pool has a small timber jetty with a viewing shelter above the water.
let timber=0x74523c
for(let i=0;i<37;i++){
 let x=-858+i*.443
 box(x,227.98,-1050,.431,.16,i<20?3.76:8.4,pick([0x957056,0x9c795b,0x806552]))
 for(let s of [-1,1])if(i%4===0){
  let z=-1050+s*(i<20?1.78:4.08)
  post(x,226.53,z,5.18,.115,timber)
  if(i>0&&i!==20)beam([x,229,z],[x-4*.443,229,z],.11,timber)
 }
}
for(let s of [-1,1])for(let q of [-1,1])box(-846.04+s*2.9,229.47,-1050+q*3.5,.219,3.12,.219,timber)
for(let s of [-1,1])box(-846.04,231.77,-1050+s*2.15,7.62,.218,4.67,0x385d51,0,0,s*.34)
box(-846.04,232.56,-1050,7.85,.24,.28,0x333f33)
for(let x=-827;x< -789;x+=3)boulder(x,227.46,-1094+range(-3,2),4.88,range(1.9,7),4.1,'granite')
// Broad groups of conifers on folded slopes, with scattered rock outcrops.
let count=0
function tree(x,z,height,hit=false){
 const r=riverAt(-z)
 if(z< -155&&z>=-1102&&abs(x-r.x)<r.z+5)return
 let a=near(x,z)
 if(a.d<8.8||z< -1000&&x> -906&&x< -755||x> -1039&&x< -1019&&z> -179)return
 if(x> -1027&&z< -266&&x< -670&&((z> -417&&z< -272)||(z> -700&&z< -558)||(z> -936&&z< -839))&&x>road[a.index].x-6&&a.d<96)return
 const before=at(x,z,natural),slope=hypot(at(x+.8,z,natural)-before,at(x,z+.8,natural)-before)
 if(slope>1.34||before< -.2)return
 let kind=floor(rnd()*3),ang=rnd()*PI,w=height*range(.416,.617)
 let col=pick([0xcedbd1,0x91ad9a,0xe2e8da,0xe6edcf,0xabc3ab,0xffffff])
 // Consume the seeded choices above even if this billboard touched town.
 if(x+w*.5> -383 && z+w*.5> -386)return
 const h=at(x,z)
 let close=a.d<44
 for(let k=0;k<(close?3:2);k++){
  put(plane,col,mat(x,h+height*.463-.18,z,w,height,1,ang+k*PI/(close?3:2)),'pine',[kind/3+.002,.001,.329,.997])
 }
 if(close){
   post(x,h+height*.157-.32,z,height*.37+.6,height*.011,0x554538)
   if(hit)solid(x,z,height*.027,height*.027,height*.013)
 }
 count++
}
for(let i=0;i<990;i++){
 let x=range(-1440,-399),z=range(-1220,-170)
 if(noise(x,z,54)<-.41)continue
 for(let k=0;k<11;k++)tree(x+range(-28,28),z+range(-28,28),range(8,22),true)
}
for(let i=8;i<road.length-3;i++){
 let s=rnd()<.5?1:-1,[x,h,z]=point(i,s*range(10,22))
 if(z< -174&&rnd()<.82)tree(x,z,range(6,16),true)
 if(rnd()<.34&&dist[i]>121&&dist[i]<L-32){
   let [u,y,v]=point(i,s*range(8.2,10.8))
   if(at(u,v)>y-.65)boulder(u,at(u,v)-.44,v,range(.73,2.48),range(.74,2.9),range(1,2.06),'granite')
 }
 if(rnd()<.74&&dist[i]>102&&dist[i]<L-34){
  let [u,y,v]=point(i,s*range(6.9,8.5))
  canopy(u,at(u,v)+.5,v,range(1.1,3.2),range(.81,2.1),rnd()*PI,0x9aa782,0,3)
 }
}
for(let j=0;j<160;j++){
 let angle=j*2.39996,r=range(58,87),x=-807+cos(angle)*r,z=-1049+sin(angle)*r*1.13
 if(x< -838&&abs(z+1051)<48)continue
 tree(x,z,range(8,17))
}
console.log('new solids',data.city.length-start,'pine count',count,'road',L)
}
