const fs=require('fs'),{hypot,sin,cos,abs,min,max,round,floor,exp,sqrt,imul}=Math
const {road,dist,altitudes,idxAt,riverAt,river,S,clamp,lerp}=require('./ridge-road.cjs')
const ox=-1420,oz=-1300,nx=465,nz=457,step=2.5
// Road coordinates (north is negative Z). Both cuts lie on grid lines,
// beyond the guardrails at X=-382.8 and Z=-385.8 and the chase camera.
const cityWest=-400,cityNorth=-405
const hash=(i,j)=>{let n=imul(i,73856093)^imul(j,19349663); n=imul(n^(n>>>16),0x7feb352d);n=imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/2147483648-1}
function noise(x,z,f){
 x/=f;z/=f
 let i=floor(x),k=floor(z),u=x-i,v=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v)
 return lerp(lerp(hash(i,k),hash(i+1,k),u),lerp(hash(i,k+1),hash(i+1,k+1),u),v)
}
const cell=x=>floor(x/48)
const segments=new Map()
for(let i=1;i<road.length;i++){
 const p=road[i-1],q=road[i],dx=q.x-p.x,dz=q.y-p.y,den=1/(dx*dx+dz*dz)
 const seg={x:p.x,z:p.y,dx,dz,den,i}
 for(let j=cell(p.y-70);j<=cell(p.y+70);j++)for(let k=cell(p.x-70);k<=cell(p.x+70);k++){
  let key=k+j*1024
  if(!segments.has(key))segments.set(key,[])
  segments.get(key).push(seg)
 }
}
const end=road.at(-1)
function near(x,z){
 let d=1e8,h=0,s=0,index=0
 for(let b of segments.get(cell(x)+1024*cell(z))||[]){
  let u=x-b.x,v=z-b.z,t=clamp((u*b.dx+v*b.dz)*b.den),a=u-b.dx*t,c=v-b.dz*t,D=a*a+c*c
  if(D<d){
   d=D;h=lerp(altitudes[b.i-1],altitudes[b.i],t);s=lerp(dist[b.i-1],dist[b.i],t);index=b.i
  }
 }
 d=sqrt(d)
 let r=hypot(x-end.x,z-end.y)-10.2
 if(r<d){d=r;h=228}
 return {d,h,s,index}
}
const peaks=[
 [-1282,-419,181,113,156],[-1340,-724,156,137,140],[-1196,-1021,140,136,139],
 [-545,-490,171,115,190],[-425,-442,109,132,110],[-478,-767,185,115,154],
 [-549,-1026,107,120,146],[-964,-1215,91,118,104],[-716,-1223,78,96,122],
 [-928,-351,56,113,58],[-1154,-280,64,81,92],[-1005,-613,38,89,75],
 [-1500,-1005,206,138,189],[-1577,-538,206,170,159],[-365,-1060,130,168,102],
 [-1290,-1421,227,185,178],[-555,-1470,199,189,141],[-220,-762,138,151,116]]
const sq=x=>x*x
function crags(x,z){
 let n=-z,A=noise(x,z,121),B=noise(x,z,62),C=noise(x,z,24),D=noise(x,z,9),f=noise(x,z,4.8)
 let e=0
 const u=x+A*39+B*15+C*5,v=z+noise(z,x,68)*15+D*3
 for(let k=0;k<peaks.length;k++){
  let p=peaks[k],d=sq((u-p[0])/p[3])+sq((v-p[1])/p[4])
  if(d<6)e+=p[2]*(exp(-d*1.25)-.00055)
 }
 const blend=S(163,372,n)
 const base=max(0,n-180)*.256
 const ridge=1-abs(noise(x+A*44,z+C*6,61))
 let value=.145+(e*(.9+ridge*.19)+base*(1-.58*S(1050,1390,n))+A*29+B*11+ridge*12+C*7+D*2.3+f*.95)*blend
 value*=1-.99*S(-465,-345,x)
 return .145+max(0,value-.145)
}
const heights=new Float32Array(nx*nz)
const shadows=new Float32Array(nx*nz)
for(let j=0;j<nz;j++){
 let z=oz+j*step,n=-z,r=riverAt(n)
 for(let i=0;i<nx;i++){
   let x=ox+i*step
   let h=crags(x,z),a=near(x,z)
   let g=noise(x,z,10),f=noise(x,z,38)
   let d=abs(x-r.x)-r.z
   if(n>1010)d=44*(hypot((x+807)/44,(n-1049)/51)-1)
   // The cut at the spillway is deliberately broad so both cliff faces meet the plunge pool.
   let plunge=max(1-S(4,18,abs(n-391)),1-S(5,19,abs(n-669)),1-S(4,18,abs(n-921)))
   let dh=max(0,d+g*1.5)
   let side=(dh+max(0,f)*4)*(.22+abs(f)*.7+abs(g)*.35)
   let reef=r.h-.96+side+g*.3+max(0,n-1100)*.48
   if(n>1004)reef=r.h-1.5+dh*(.24+.45*abs(f)) + g*.4+max(0,n-1100)*.34
   h=lerp(reef,h,S(7,92,dh))
   h=lerp(r.h-2.8*plunge-1.05,h,S(-1,3,dh))
   if(n<206)h=lerp(d<0?-1.12:.145,h,S(160,206,n))
   // A graded shelf descends to the two viewpoints, exposing the crest of each fall.
   if(a.d<72){
     let span=max(0,a.d-7),cut=clamp(span*.023)
     let lo=a.h-.112-span*(.52+abs(f)*.45),hi=a.h-.112+span*(.69+abs(f)*.54)
     if(x>road[a.index].x && (n>288&&n<384||n>579&&n<681||n>835&&n<930))hi=a.h-.112-span*.24
     let enclosed=min(hi,max(lo,h))
     h=lerp(min(hi,max(lo,lerp(a.h-.105,h,cut))),h,S(10,53,a.d))
     if(a.d<=8)h=a.h-.118
     if(a.d<0)h=227.86
     if(a.d<6&&n<175)h=lerp(.145,h,S(160,175,n))
     if(d<9&&n>=160)h=lerp(reef,h,S(0,9,d))
   }
   // Keep the channel under the free surface even where a grid cell spans a cascade.
   if(n<1103&&d<3.4){
     const bed=r.h-1.18-6.3*plunge
     h=lerp(bed,h,S(-1.4,3.4,d))
   }
   if(n===160)h=d<0?-1.12:.145
   heights[i+nx*j]=h
   shadows[i+nx*j]=clamp(.67+noise(x,z,37)*.22+noise(x,z,11)*.11)
 }
}
// Keep the scatter seed independent of the grading pass. Existing conifers
// are selected from the natural slope, but sit on the finished surface.
const natural=heights.slice()
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
 const x=ox+i*step,z=oz+j*step,k=i+j*nx
 const d=hypot(max(0,cityWest-x),max(0,cityNorth-z))
 if(d>=140)continue
 const base=x>=-369?(z>=-369?0:.175):.145
 heights[k]=lerp(base,heights[k],S(0,140,d))
}
function at(x,z,grid=heights){
 let u=(x-ox)/step,v=(z-oz)/step
 if(u<0||v<0||u>nx-1||v>nz-1)return crags(x,z)
 u=min(u,nx-1.000001);v=min(v,nz-1.000001)
 let i=floor(u),j=floor(v),k=i+j*nx
 u-=i;v-=j
 return grid[k]*(1-max(u,v))+grid[k+nx+1]*min(u,v)+(u>v?grid[k+1]:grid[k+nx])*abs(u-v)
}
function save(dest='work/UnityCheck/Assets/Resources/'){
 fs.writeFileSync(dest+'Highland.bytes',Buffer.from(heights.buffer))
 console.log('mountain grid',nx,nz,'source',at(-807,-1049),'parking',at(end.x,end.y))
}
module.exports={near,noise,at,crags,heights,shadows,step,nx,nz,ox,oz,save,natural,cityWest,cityNorth}
if(require.main===module)save()
