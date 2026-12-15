const fs=require('fs'),z=require('zlib')
const N=512
let s=75993551
const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
const {min,max,round,abs,floor}=Math
let pixels=Buffer.alloc(N*(N*3+1))
let levels=[]
for(let freq of [6,11,19,29,45,87,124,221,395]){
 const src=Float32Array.from({length:freq*freq},()=>rand()-.5)
 const read=(x,y)=>src[(x+freq*6)%freq+freq*((y+freq*6)%freq)]
 levels.push((x,y)=>{
   x*=freq;y*=freq
   let h=floor(x),k=floor(y),a=x-h,b=y-k
   a*=a*(3-2*a);b*=b*(3-2*b)
   const row=j=>read(h,j)*(1-a)+read(h+1,j)*a
   return (row(k)*(1-b)+row(k+1)*b)
 })
}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 let x=i/N,y=j/N,k=j*(N*3+1)+1+i*3
 let v=0,w=0,q=0
 let dx=levels[0](x,y)*.042+levels[2](y,x)*.013
 for(let m=0;m<9;m++){
   v+=levels[m](x+dx*.5,y)*(.98**m)
   w+=levels[m](y+dx*.3,x+dx)*(.91**m)
   q+=abs(levels[m](x+dx,y-dx))*(.85**m)
 }
 for(let [a,c] of [v*.274+.5,w*.33+.5,q*.84-.27].entries())pixels[k+a]=min(255,max(0,round(c*255)))
}
function int(x){let b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(name,b){let v=Buffer.concat([Buffer.from(name),b]);return Buffer.concat([int(b.length),v,int(z.crc32(v))])}
fs.writeFileSync('work/UnityCheck/Assets/Resources/Art/Whitewater.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(N),int(N),Buffer.from([8,2,0,0,0])])),chunk('IDAT',z.deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]))
