// Cockpit steering assemblies, built at millimetre scale. Origin is the column pivot.
function makeSteering(truck){
 const T=THREE,pi=Math.PI,tau=2*pi,{sin,cos,abs}=Math
 const wheel=new T.Group();wheel.scale.setScalar(.001)
 const bins=new Map(),accent=truck?0xf69f35:0xf13624,thread=truck?0xe9ac68:0xff4733
 const dark=0x0e1013, charcoal=0x1b1c1f, gunmetal=0x45484d, silver=0xbec3ca
 function sheet(w,h,fn){
   let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h)
   let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
 }
 const hide=sheet(256,256,(g,w,h)=>{
   let seed=78663,rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   let data=g.createImageData(w,h),p=data.data
   for(let i=0;i<p.length;i+=4){p[i]=p[i+1]=p[i+2]=188+67*rnd();p[i+3]=255}
   g.putImageData(data,0,0)
   if(!truck)for(let j=0;j<32;j++)for(let i=0;i<16;i++){
     let x=(i+.25+(j%2)*.5)*16,y=j*8+4
     g.beginPath();g.fillStyle='#fff';g.arc(x,y+.8,1.97,0,tau);g.fill()
     g.beginPath();g.fillStyle='#505050';g.arc(x,y,1.92,0,tau);g.fill()
   }
 })
 hide.wrapS=hide.wrapT=T.RepeatWrapping
 const mat=(roughness,metalness=0,opt={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,envMapIntensity:.39,side:T.DoubleSide,...opt})
 const leather=mat(.72,.025,{map:hide,bumpMap:hide,bumpScale:.00019}),metal=mat(.315,.82),plastic=mat(.56,.048),gloss=mat(.24,.22)
 function piece(geo,m,colour){
   if(!bins.has(m))bins.set(m,{p:[],n:[],uv:[],c:[],idx:[]})
   let {p,n,uv,c,idx}=bins.get(m),base=p.length/3,col=new T.Color(colour),attr=geo.attributes
   for(let i=0;i<attr.position.count;i++){
     p.push(attr.position.getX(i),attr.position.getY(i),attr.position.getZ(i))
     n.push(attr.normal.getX(i),attr.normal.getY(i),attr.normal.getZ(i))
     if(attr.uv)uv.push(attr.uv.getX(i),attr.uv.getY(i))
     else uv.push(0,0)
     c.push(col.r,col.g,col.b)
   }
   for(let i=0;i<(geo.index?geo.index.count:attr.position.count);i++)idx.push(base+(geo.index?geo.index.getX(i):i))
   geo.dispose()
 }
 function surface(w,h,at,m,c){
   let p=[],uv=[],idx=[]
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
     let [x,y,z,u,v]=at(i/w,j/h),n=(w+1)*j+i
     p.push(x,y,z);uv.push(u,v)
     if(i<w&&j<h)idx.push(n,n+w+1,n+1,n+1,n+w+1,n+w+2)
   }
   let g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(idx);g.computeVertexNormals();piece(g,m,c)
 }
 // Variable cross-section with thumb rests and a flattened lower rim on the coupe.
 function rim(a,b,extra=0){
   let x=sin(a),y=cos(a),thumb=Math.exp(-(((y-.217)/.185)**2)),flats=truck?0:Math.max(0,-y-.798)
   let r=162+extra*cos(b)+(17.7+(truck?5:8)*thumb)*cos(b)-(truck?5:8)*thumb
   let z=(18+thumb*2+extra)*sin(b)+2.4*thumb
   return [x*r,y*r+flats*flats*365,z,10*a/tau,b/tau]
 }
 surface(160,32,(u,v)=>rim(u*tau,v*tau),leather,truck?0x202125:0x16171a)
 const band=(a,b,c)=>surface(6,40,(u,v)=>rim(a+(b-a)*u,v*tau,.47),plastic,c)
 band(-.064,.064,accent)
 for(let s of [-1,1]){
   band(.07*s,.086*s,truck?0x393833:0xd2d6da)
   for(let a of [.795,2.328]){
     band(s*(a-.009),s*(a+.009),dark)
     band(s*(a+.014),s*(a+.022),thread)
   }
 }
 // Inset piping with contrasting cross-stitches on the inner face of the rim.
 surface(156,3,(u,v)=>rim(u*tau,2.3+v*.21,.24),plastic,0x07080a)
 for(let i=0;i<204;i++){
   surface(2,1,(u,v)=>rim((i+u*.68)*tau/204,2.297+.14*u+v*.077,.48),plastic,thread)
 }
 function panel(coords,z,depth,bevel,m,col){
   let path=new T.Shape(coords.map(([x,y])=>new T.Vector2(x,y)))
   let g=new T.ExtrudeGeometry(path,{bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,steps:1,depth})
   let uv=g.attributes.uv,pos=g.attributes.position
   for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/112,pos.getY(i)/112)
   piece(g.translate(0,0,z),m,col)
 }
 function pad(x,y,z,w,h,bevel,depth,m,col){
   panel([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],z,depth,bevel,m,col)
 }
 function disc(r,z,depth,m,c,y=0){
   piece(new T.CylinderGeometry(r,r,depth,48).rotateX(pi/2).translate(0,y,z),m,c)
 }
 function surround(r,t,z,m,c,y=0){
   piece(new T.TorusGeometry(r,t,8,56).translate(0,y,z),m,c)
 }
 disc(36,-36,56,plastic,dark)
 // Button islands, cast aluminium spokes and horn pad.
 for(let s of [-1,1]){
   const side=(coords,...args)=>panel(coords.map(([x,y])=>[x*s,y]),...args)
   side([[30,15],[138,22],[150,11],[148,-15],[59,-30],[30,-29]],-15,22,6,plastic,charcoal)
   side([[46,11],[139,18],[144,10],[139,-11],[57,-24]],12,2,2,metal,silver)
   side([[47,11],[137,17],[136,-8],[56,-20]],14,2,1.6,gloss,dark)
   for(let i=0;i<3;i++){
     let x=82+20*i,y=-2+2*i
     pad(x*s,y,18,15,19,1.45,1,plastic,0x2a2c30)
   }
   if(truck){
     side([[12,-39],[51,-32],[33,-120],[28,-152],[13,-156]],-12,20,5,plastic,charcoal)
     side([[29,-54],[46,-39],[27,-138],[21,-139]],12,2,1.4,metal,silver)
   }else{
     side([[3,-35],[28,-34],[14,-145],[4,-145]],-8,13,4,plastic,dark)
     side([[13,-44],[23,-46],[13,-138],[9,-138]],9,1.7,1.3,metal,gunmetal)
   }
 }
 if(truck){
   const profile=[[0,37],[45,35],[58,25],[61,-1],[46,-40],[30,-54],[0,-56],[-30,-54],[-46,-40],[-61,-1],[-58,25],[-45,35]]
   panel(profile,-12,29,8,plastic,dark)
   panel(profile,20,6,3.5,metal,gunmetal)
   panel(profile.map(([x,y])=>[x*.91,y*.91]),22,5,7,leather,0x28292a)
   pad(0,1,34,57,18,3,2,metal,silver)
   pad(0,1,38,56,16,2,1,gloss,0x11191e)
 }else{
   disc(54,8,34,plastic,dark)
   surround(50,3.7,25,metal,silver)
   disc(48,23,12,plastic,charcoal)
   surround(44,1.3,29,metal,gunmetal)
   disc(39,28,6,gloss,dark)
   surround(36,1,31,plastic,accent)
 }
 const symbols=sheet(1024,384,(g,w,h)=>{
   g.scale(4,4);g.translate(128,48);g.textAlign='center';g.textBaseline='middle'
   g.fillStyle='#f3f5f7';g.font='bold 8px Arial'
   for(let s of [-1,1])for(let i=0;i<3;i++){
     let txt=s<0?['−','VOL','+'][i]:['‹','OK','›'][i]
     g.font=(i===1?'bold 6px':'bold 12px')+' Arial';g.fillText(txt,s*(82+20*i),2-2*i)
   }
   if(truck){g.font='900 italic 11px Arial';g.fillText('C A Y O',0,-1)}
   else{
     g.fillStyle='#ff4528';g.beginPath();g.moveTo(-16,0);g.lineTo(-2,-14);g.lineTo(22,-14);g.lineTo(7,-8);g.lineTo(-2,-8);g.fill()
     g.fillStyle='#e5eaf4';g.font='bold italic 8px Arial';g.fillText('KESTREL',0,7)
   }
   g.fillStyle='#b3b6bc';g.font='bold 4.7px Arial';g.fillText('S R S',0,truck?33:23)
 })
 const printed=new T.MeshBasicMaterial({map:symbols,transparent:true,depthWrite:false,opacity:.9})
 function print(x,y,z,w,h){
   let geo=new T.PlaneGeometry(w,h).translate(x,y,z),{position:p,uv}=geo.attributes
   for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/256,.5+p.getY(i)/96)
   piece(geo,printed,0xffffff)
 }
 for(let s of [-1,1])print(100*s,0,20.8,56,24)
 print(0,0,truck?41.4:31.5,54,truck?16:34)
 print(0,truck?-33:-23,truck?34.3:31.6,32,9)
 for(let [m,{p,n,c,uv,idx}] of bins){
   let g=new T.BufferGeometry()
   for(let [k,a,d] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,d))
   g.setIndex(idx)
   let obj=new T.Mesh(g,m);obj.receiveShadow=true;wheel.add(obj)
 }
 return wheel
}
