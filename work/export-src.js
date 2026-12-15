window.capture=async function(){
 await document.fonts.ready
 const art=new Map(), parts=[], bins=new Map(), roles={}
 const special=new T.Texture();special.name='mirror'
 const addTexture=(tex,defaultName)=>{
   if(!tex)return ''
   if(tex===special)return 'mirror'
   if(art.has(tex))return art.get(tex).name
   let name=defaultName||'Tex'+String(art.size).padStart(3,'0')
   if(tex.image instanceof HTMLImageElement)name=tex.repeat.x>40?'asphalt':'sand'
   art.set(tex,{name,repeat:tex.wrapS===T.RepeatWrapping||tex.wrapT===T.RepeatWrapping})
   return name
 }
 const origin=new T.Matrix4()
 function convert(obj,model,part,pre=origin,role=''){
  let m=obj.material,g=obj.geometry
  if(!g||m.colorWrite===false||Array.isArray(m))return
  if(obj.isPoints)return
  if(m.isShaderMaterial){
   const s=m.fragmentShader
   if(s.includes('wakeAmt'))role='water'
   else if(s.includes('wet')||s.includes('float edge='))role='wet'
   else if(model==='Gate')role='gate'
   else return
  }
  let map=addTexture(m.map)
  let alpha=m.transparent||role==='gate'
  if(map==='asphalt'||map==='sand')role=map
  if(!role&&m.name)role=m.name
  if(map==='mirror')role=obj.name==='backup'?'reverseCam':'mirror'
  if(m.map?.name==='dials')role='dials'
  if(m.map?.name==='radio')role='radio'
  let carModel=model==='Pickup'||model==='Coupe'
  if(!carModel&&['lacquer','brake','reverse'].includes(role))role=''
  const geo=g.attributes,P=geo.position,I=g.index,N=geo.normal,C=geo.color,U=geo.uv,K=geo.kind
  let cols=new T.Color(),tmp=new T.Vector3(),mat=new T.Matrix4(),normal=new T.Matrix3()
  for(let k=0;k<(obj.isInstancedMesh?obj.count:1);k++){
   mat.multiplyMatrices(pre,obj.matrixWorld)
   cols.copy(m.color||new T.Color(0xffffff))
   if(obj.isInstancedMesh){
     const a=new T.Matrix4();obj.getMatrixAt(k,a);mat.multiply(a)
     if(obj.instanceColor){let b=new T.Color();obj.getColorAt(k,b);cols.multiply(b)}
   }
   normal.getNormalMatrix(mat)
   let p=mat.elements
   const desc={model,part,role,map,alpha:alpha?m.opacity:-1,cut:m.alphaTest||0,unlit:!!(m.isMeshBasicMaterial||m.isLineBasicMaterial),add:m.blending===T.AdditiveBlending,metal:m.metalness||0,rough:m.roughness||.82,shadow:obj.castShadow,lines:!!obj.isLineSegments,kind:!!K}
   const key=JSON.stringify(desc)
   if(!bins.has(key))bins.set(key,{desc,blocks:[],size:0,indexCount:0})
   let b=bins.get(key),start=b.size,bn=I?I.count:P.count
   if(bn%(desc.lines?2:3))throw Error('geometry')
   const buf=new Float32Array(P.count*12),idx=new Uint32Array(bn)
   const flip=mat.determinant()>=0&&!desc.lines
   for(let i=0;i<P.count;i++){
     const n=i*12
     tmp.fromBufferAttribute(P,i).applyMatrix4(mat)
     buf[n]=tmp.x;buf[n+1]=tmp.y;buf[n+2]=-tmp.z
     if(N)tmp.fromBufferAttribute(N,i).applyNormalMatrix(normal);else tmp.set(0,1,0)
     buf[n+3]=tmp.x;buf[n+4]=tmp.y;buf[n+5]=-tmp.z
     buf[n+6]=U?U.getX(i)*(m.map?.repeat.x??1):0
     buf[n+7]=U?U.getY(i)*(m.map?.repeat.y??1):0
     let col=!!(C&&m.vertexColors)
     buf[n+8]=(col?C.getX(i):1)*cols.r;buf[n+9]=(col?C.getY(i):1)*cols.g;buf[n+10]=(col?C.getZ(i):1)*cols.b
     buf[n+11]=K?K.getX(i):0
   }
   for(let i=0;i<bn;i++){
     const q=flip?(i%3===1?i+1:i%3===2?i-1:i):i
     idx[i]=(I?I.getX(q):q)+start
   }
   b.blocks.push({v:buf,t:idx});b.size+=P.count;b.indexCount+=bn
  }
 }
 function tree(root,model,part,pre=origin,role=''){
   root.traverse(o=>{if(o.geometry)convert(o,model,part,pre,role)})
 }
 scene.updateMatrixWorld(true)
 for(const a of scene.children)if(a.name)tree(a,'City',a.name)
 for(const a of parked)tree(a,'City','Parked')
 for(let i=0;i<9;i++){
   const a=traffic[i].m;a.rotation.set(0,0,0);a.position.set(0,0,0);a.updateMatrixWorld(true)
   tree(a,'Traffic'+i,'Shell')
 }
 const digit=sheetDigits()
 addTexture(digit,'Digits')
 for(let isTruck of [true,false]){
   truck=isTruck
   const model=truck?'Pickup':'Coupe'
   let body=truck?createPickup(0xffffff):createCar(0xffffff,true)
   body.updateMatrixWorld(true)
   let wheel=0
   for(let a of body.children){
    if(a.isGroup&&a.position.x===0){
      for(let item of a.children)tree(item,model,item.isGroup?'Boost':'Body')
    }else if(abs(a.position.x)>.6){
      const {x,y,z}=a.position
      let part=(z<0?'Front':'Rear')+(x<0?'Left':'Right')
      tree(a,model,part,new T.Matrix4().makeTranslation(-x,-y,-z))
    }else tree(a,model,'Ground')
   }
   const cab=buildInterior(truck,special)
   label('area','棕榈湾');clockTime=2;cab.updateScreen()
   cab.root.updateMatrixWorld(true)
   for(let a of cab.root.children){
     if(a===cab.steering){
       a.position.set(0,0,0);a.rotation.set(0,0,0);a.updateMatrixWorld(true);tree(a,model+'Inside','Steering')
     }else tree(a,model+'Inside',a===cab.reflector?'Reflector':'Cab')
   }
 }
 let jewel=gems[0].group;jewel.position.set(0,0,0);jewel.updateMatrixWorld(true)
 for(let a of jewel.children)tree(a,'Gem',a===gems[0].gem?'Stone':'Base')
 marker.position.set(0,0,0);marker.updateMatrixWorld(true)
 for(let a of marker.children)if(a!==beacon)tree(a,'Gate','Base')
 mode='race';for(let i=0;i<gates.length;i++){level=i;updateMarker();let d=nextTurn()
  if(!roles[d]){await sendArt('Sign'+d,badge.toDataURL());roles[d]=true}
 }
 const skid=scene.children.find(o=>o.geometry?.attributes?.position.count===4608&&o.material.map?.image.width===128)
 if(skid)await sendArt('Tread',skid.material.map.image.toDataURL())
 const noise=[...art.values()]
 for(const [tex,opt] of art){
    if(tex.image instanceof HTMLCanvasElement)await sendArt(opt.name,tex.image.toDataURL())
 }
 const slices=[]
 for(const [,b] of bins){
   parts.push({...b.desc,n:b.size,k:b.indexCount})
   for(let p of b.blocks)slices.push(p.v)
   for(let p of b.blocks)slices.push(p.t)
 }
 console.log('meshes',parts.length,'Art',art.size,JSON.stringify([...new Set(parts.map(x=>x.role))]))
 const stream=new Blob(slices).stream().pipeThrough(new CompressionStream('gzip'))
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
 await sendMeta({parts,art:noise,obstacles,gates:gates.map(([x,y])=>({x,y})),gems:pickups.map(([x,y])=>({x,y}))})
 for(let i=0;i<bytes.length;i+=600000){
   let chunk=bytes.subarray(i,i+600000),data=''
   for(let j=0;j<chunk.length;j+=24000)data+=String.fromCharCode(...chunk.subarray(j,j+24000))
   await sendBinary(btoa(data),i===0)
 }
 console.log('World',bytes.length)
}
function sheetDigits(){
 let c=document.createElement('canvas');c.width=1024;c.height=96;let g=c.getContext('2d')
 g.font='bold 81px Arial';g.textAlign='center';g.textBaseline='middle';g.fillStyle='white'
 for(let i=0;i<13;i++)g.fillText('0123456789DNR'[i],32+64*i,52,60)
 return new T.CanvasTexture(c)
}
