const fs=require('fs'),z=require('zlib')
const dir='outputs/PalmRush-Unity/Assets/Resources/'
function png(width,height,rgb){
 let crc=new Uint32Array(256)
 for(let n=0;n<256;n++){let c=n;for(let j=0;j<8;j++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);crc[n]=c>>>0}
 function chunk(name,data){let out=Buffer.alloc(12+data.length);out.writeUInt32BE(data.length);out.write(name,4);data.copy(out,8);let c=0xffffffff;for(let b of out.subarray(4,-4))c=crc[(c^b)&255]^(c>>>8);out.writeUInt32BE((c^0xffffffff)>>>0,out.length-4);return out}
 let info=Buffer.alloc(13);info.writeUInt32BE(width);info.writeUInt32BE(height,4);info[8]=8;info[9]=2
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',info),chunk('IDAT',z.deflateSync(rgb)),chunk('IEND',Buffer.alloc(0))])
}
;(async()=>{
 const T=await import('three'),{RGBELoader}=await import('three/addons/loaders/RGBELoader.js')
 let src=new RGBELoader().setDataType(T.FloatType).parse(Uint8Array.from(fs.readFileSync('work/textures/clouds.hdr')).buffer)
 let {width:w,height:h,data:d}=src,buf=Buffer.alloc((1+3*w)*h)
 for(let i=0;i<w*h;i++){
  let u=i*4,l=d[u]*.23+d[u+1]*.67+d[u+2]*.1
  for(let j=0;j<3;j++){
    let a=Math.max(.0003,(l+(d[u+j]-l)*1.31)*[1.40,1.65,1.76][j])
    buf[1+Math.floor(i/w)+i*3+j]=Math.min(255,Math.round(255*Math.pow(a/(a+.68),.57)*1.23))
  }
 }
 fs.writeFileSync(dir+'Art/Sky.png',png(w,h,buf))
 let data=JSON.parse(fs.readFileSync(dir+'SceneData.json')),raw=z.gunzipSync(fs.readFileSync(dir+'World.bytes'))
 let total=0
 for(let part of data.parts){
   let v=new Float32Array(raw.buffer,raw.byteOffset+total,part.n*12)
   for(let a of v)if(!Number.isFinite(a))throw Error('nonfinite '+part.model)
   total+=v.byteLength
   let k=new Uint32Array(raw.buffer,raw.byteOffset+total,part.k)
   for(let i of k)if(i>=part.n)throw Error('bad index')
   total+=k.byteLength
 }
 console.log(w,h,'Mesh payload checked:',total,raw.length)
 for(let name of ['sand','sand-n','asphalt','grain'])fs.copyFileSync('work/textures/'+name+'.jpg',dir+'Art/'+name+'.jpg')
})()
