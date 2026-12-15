const fs=require('fs'),{hypot,sin,cos,PI,abs,max,min,round,exp,floor}=Math
const lerp=(a,b,t)=>a+(b-a)*t
const clamp=x=>min(1,max(0,x))
const S=(a,b,t)=>{let q=clamp((t-a)/(b-a));return q*q*(3-2*q)}
const road=[{x:-1029,y:-73}], dist=[0]
function C(ax,az,bx,bz,x,z){
 const p=road.at(-1)
 const n=Math.ceil((hypot(ax-p.x,az-p.y)+hypot(ax-bx,az-bz)+hypot(bx-x,bz-z))/2.9)
 for(let i=1;i<=n;i++){
   let t=i/n,s=1-t,B=(a,b,c,d)=>round((a*s**3+3*b*s*s*t+3*c*s*t*t+d*t**3)*1000)/1000
   let q={x:B(p.x,ax,bx,x),y:B(p.y,az,bz,z)},r=road.at(-1)
   dist.push(dist.at(-1)+hypot(q.x-r.x,q.y-r.y));road.push(q)
 }
}
C(-1029,-103,-1029,-144,-1029,-180)
C(-1029,-277,-926,-229,-864,-277)
C(-837,-298,-813,-328,-830,-359)
C(-877,-443,-1128,-367,-1128,-492)
C(-1128,-601,-915,-520,-820,-588)
C(-785,-613,-785,-642,-833,-672)
C(-913,-722,-1136,-642,-1136,-767)
C(-1136,-863,-919,-805,-871,-859)
C(-816,-921,-978,-897,-978,-976)
C(-978,-1047,-927,-1051,-874,-1051)
const end=road.at(-1),L=dist.at(-1)
const slope=227.833/(L-122-51)
const elev=s=>{const u=max(0,s-92)
 return .167+slope*(u<60?u*u/120:u-30-(s>L-72?(s-(L-72))**2/84:0)+(s>L-30?(s-(L-30))**2/84:0))
}
const altitudes=dist.map(elev)
const typical=(a,t)=>{
 let n=0;while(n+1<a.length&&a[n+1][0]<t)n++
 if(n===a.length-1)return a[n][1]
 return lerp(a[n][1],a[n+1][1],S(a[n][0],a[n+1][0],t))
}
// Source fan, a still basin, three distinct bedrock drops and the flat reach at Palm Grove.
const spine=[[160,-623],[209,-636],[296,-743],[358,-758],[407,-768],[518,-660],[600,-723],[697,-736],[815,-654],[893,-754],[941,-757],[1004,-807],[1100,-807]]
const w=[[160,17],[228,13],[300,19],[356,15],[401,11],[510,14],[608,9],[658,18],[684,12],[736,8],[804,11],[894,15],[925,9],[975,8],[1000,13]]
const curves=[[160,-.18],[245,.2],[284,3.3],[297,4.1],[337,9.8],[374,12],[387,13],[396,50],[406,51],[453,55],[493,62],[565,76],[604,78],[638,83],[664,84],[673,128],[727,136],[812,154],[848,165],[905,169],[916,171],[927,205],[961,209],[986,219],[1006,227.4],[1102,227.4]]
function riverAt(n){
 let h=typical(curves,n),x=typical(spine,n)
 let width=n<=1000?typical(w,n):Math.sqrt(max(.01,1-((n-1049)/51)**2))*44
 if(n>1000&&n<1024)width=lerp(13,width,S(1000,1024,n))
 return {x,y:-n,z:width,h}
}
const river=[]
for(let n=1100;n>=160;n-=1)river.push(riverAt(n))
const idxAt=n=>road.findIndex(p=>p.y<=-n)
const gems=[292,614,1035].map(n=>road[idxAt(n)])
const map={mountainRoad:road,mountainAltitudes:altitudes,mountainFork:421,mountainRiver:river.map(({x,y,z})=>({x,y,z})),gems}
module.exports={road,dist,elev,altitudes,idxAt,river,riverAt,map,L,lerp,clamp,S}
if(require.main===module){
 console.log('road',road.length,L,altitudes.at(-1),slope,'spring',end)
 let best=Infinity,k
 for(let j=0;j<road.length;j++){
   let p=road[j],ds=river.reduce((v,q)=>min(v,hypot(p.x-q.x+q.z,p.y-q.y)),Infinity)
   if(ds<best){best=ds;k=j}
   if(j%85===0)console.log(j,p.x,p.y,altitudes[j].toFixed(1),ds.toFixed(0))
 }
 console.log('river clearance',best,road[k],k)
 fs.writeFileSync('work/mountain-test-route.json',JSON.stringify({...map,countryRoad:require('./grove-road.cjs').road,countryLoop:161}))
}
