const fs=require('fs'),z=require('zlib')
const N=512
let s=7789551
const r=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
const tile=new Float32Array(N*N)
for(let [m,amp] of [[6,15],[15,12],[34,16],[78,21],[220,27],[512,27]]){
 let v=Float32Array.from({length:m*m},()=>r()-.5)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   let x=m*i/N,y=m*j/N,h=Math.floor(x),k=Math.floor(y),a=x-h,b=y-k
   let row=u=>(1-a)*v[u*m+h]+a*v[u*m+(h+1)%m]
   tile[j*N+i]+=amp*((1-b)*row(k)+b*row((k+1)%m))
 }
}
for(let j=0;j<150000;j++){
 let x=r()*N,y=r()*N,d=r()*6.28,a=Math.cos(d),b=Math.sin(d),c=(r()-.47)*46
 for(let i=0;i<1+4*r();i++)tile[(Math.floor(y+i*b)&511)*N+(Math.floor(x+i*a)&511)]+=c
}
let pixels=Buffer.alloc(N*(N*3+1))
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const p=j*(N*3+1)+1+i*3,n=tile[j*N+i]
 let c=[123+n,143+n*.83,69+n*.85]
 for(let k=0;k<3;k++)pixels[p+k]=Math.max(5,Math.min(252,Math.round(c[k])))
}
function int(x){let b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(name,b){let v=Buffer.concat([Buffer.from(name),b]);return Buffer.concat([int(b.length),v,int(z.crc32(v))])}
fs.writeFileSync('work/UnityCheck/Assets/Resources/Art/Pasture.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(N),int(N),Buffer.from([8,2,0,0,0])])),chunk('IDAT',z.deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]))
