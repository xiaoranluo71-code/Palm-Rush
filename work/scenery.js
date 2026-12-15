function createScenery(scene,city) {
 const T=THREE, pi=Math.PI, tau=pi*2, sin=Math.sin,cos=Math.cos
 let seed=94231
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296), choose=a=>a[Math.floor(rand()*a.length)]
 const v=(x,y,z)=>new T.Vector3(x,y,z), pale=0xffedd5
 const standard=o=>new T.MeshLambertMaterial(o), flat=o=>new T.MeshBasicMaterial(o)
 const solids=standard({}), lights=flat({}), planes=new T.PlaneGeometry(1,1).rotateX(-pi/2), cube=new T.BoxGeometry(), cyl=new T.CylinderGeometry(1,1,1,8)
 function canvasTex(w,h,fn,repeat=true){
  let c=document.createElement('canvas'); c.width=w;c.height=h;fn(c.getContext('2d'),w,h)
  let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
 }
 function mesh(g,m,x=0,y=0,z=0){let a=new T.Mesh(g,m);a.position.set(x,y,z);scene.add(a);return a}
 let batches=new Map(), dummy=new T.Object3D()
 function push(g,m,c,x,y,z,w,h,d,ry=0,rx=0,rz=0,shadow=false){
  const k=g.id+'_'+m.id+'_'+Number(shadow)
  if(!batches.has(k))batches.set(k,{g,m,data:[],shadow})
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
  batches.get(k).data.push([dummy.matrix.clone(),new T.Color(c)])
 }
 const box=(x,y,z,w,h,d,c,m=solids,ry=0,shadow=false)=>push(cube,m,c,x,y,z,w,h,d,ry,0,0,shadow)
 const line=(x,y,z,w,d,c,m=solids,ry=0)=>push(planes,m,c,x,y,z,w,1,d,ry)
 const pole=(x,y,z,h,r,c,m=solids,rz=0,rx=0)=>push(cyl,m,c,x,y,z,r,h,r,0,rx,rz,m===solids)
 // Sidewalks and lane paint
 const sidewalkTex=canvasTex(256,256,(a,w,h)=>{
  a.fillStyle='#9d998b';a.fillRect(0,0,w,h);a.fillStyle='#c2beb3';a.fillRect(2,2,w-4,h-4)
  for(let j=0;j<6000;j++){a.fillStyle=rand()<.55?'#665a4e23':'#ffffff29';a.fillRect(rand()*w,rand()*h,2,2)}
 });sidewalkTex.repeat.set(32,32)
 let tile=standard({map:sidewalkTex})
 const white=0xd2d0c1,yellow=0xd8a947,sw=0xa19f98,paint=standard({emissive:0x070604})
 function avenue(x,z,across){
  let stripe=(offset,along,w,d,c,y=.019,mat=paint)=>across?line(x+along,y,z+offset,d,w,c,mat):line(x+offset,y,z+along,w,d,c,mat)
  for(let side of [-1,1]){
   stripe(.14*side,0,.11,69,yellow)
   stripe(8.28*side,0,.14,69,white)
   for(let j=-3;j<=3;j++)stripe(4.43*side,j*9,.13,3.65,white)
   for(let j=-5;j<=5;j++)stripe(j*1.4,side*10.8,.72,2.62,white)
   stripe(-4.05*side,side*12.95,7.71,.28,white)
   for(let j=-3;j<=3;j++)stripe(.14*side,j*9+.8,.165,.21,0xb9944a,.028,lights)
  }
 }
 const ao=flat({map:canvasTex(128,128,(a,w,h)=>{let g=a.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#211b12bf');g.addColorStop(.68,'#221d173c');g.addColorStop(1,'#190e3000');a.fillStyle=g;a.fillRect(0,0,w,h)},false),transparent:true,opacity:.73,depthWrite:false})
 for(let x=-360;x<=0;x+=90)for(let z=-360;z<=360;z+=90){
  if(z<360)avenue(x,z+45,false)
  if(x<0)avenue(x+45,z,true)
  if(x==0||z==360)continue
  box(x+45,.037,z+45,72,.22,72,sw)
  line(x+45,.153,z+45,71.36,71.36,0xffffff,tile)
  for(let k=0;k<4;k++){
   let a=k*pi/2,dx=cos(a),dz=sin(a)
   box(x+45+dx*35.92,.102,z+45+dz*35.92,.23,.12,71.8,0xb8b4a8,solids,-a)
   for(let j of [-28,28])box(x+45+dx*36-j*dz,.092,z+45+dz*36+j*dx,.24,.15,14,0xc0af93,solids,-a)
  }
 }
 for(let b of city.boxes)line(b.x,.168,b.z,b.w*1.64,b.d*1.64,0xffffff,ao)
 // Sloped kerb & permeable promenade, no continuous barrier.
 const prom=sidewalkTex.clone();prom.repeat.set(4,414)
 const promGeo=new T.PlaneGeometry(8,820,8,1).rotateX(-pi/2).translate(13,0,0)
 for(let j=0;j<promGeo.attributes.position.count;j++){let x=promGeo.attributes.position.getX(j);promGeo.attributes.position.setY(j,ground(x,0)+.004)}
 promGeo.computeVertexNormals()
 let walk=mesh(promGeo,standard({map:prom,color:0xf7f5ec}));walk.receiveShadow=true
 for(let z=-360;z<=360;z+=90){
   for(let side of [-1,1]){
     box(16.35,.59,z+side*8,.18,1,.18,0x74674d,solids,0,true)
     box(16.35,.94,z+side*8,.19,.094,.19,0xecc76d)
   }
 }
 // Garden and distant skyline
 for(let k=0;k<2;k++){
  let sign=2*k-1
  box(-180,.05,387*sign,378,.25,36,0xaaa793)
  box(-180,1,375*sign,378,2,1,0xe0dac9)
  box(-180,1.95,375*sign,378,.18,1.2,0xb7af9d)
 }
 box(-390,0,0,42,.29,810,0x788547);box(-375,1,0,1,2,750,0xbab7aa)
 const towers=[5,12,23].map((floors,k)=>standard({map:canvasTex(256,1024,(a,w,h)=>{
   let grad=a.createLinearGradient(0,0,0,h)
   grad.addColorStop(0,'#e4e3d6');grad.addColorStop(.42,'#cbd7da');grad.addColorStop(1,'#a5afb8')
   a.fillStyle=grad;a.fillRect(0,0,w,h)
   for(let i=0;i<floors;i++){
     for(let j=0;j<7;j++){
       let lit=(j*167+i*73+j*i*13)%11<2
       a.fillStyle=lit?'#c9c6ab':(j+i*4)%3?'#132531b9':'#273a48ba'
       a.fillRect(6+35*j,(i+.18)*h/floors,31,h*.63/floors)
     }
     a.fillStyle='#dbd9d0';a.fillRect(0,(i+.84)*h/floors,w,h*.04/floors)
   }
 })}))
 for(let j=0;j<165;j++){
  let x=j<92?rand()*460-427:-408-rand()*152,z=j<92?(407+rand()*108)*(j%2===1?1:-1):rand()*907-453
  let w=16+rand()*23,h=13+rand()**2*112
  box(x,h*.5,z,w,h,w,choose([0xcfd2cd,0xcdc8b6,0xdfe4e0,0xb9ced1,0x94aab9]),towers[h<29?0:h<64?1:2])
  if(rand()<.55){box(x,h+2,z,w*.57,5,w*.67,0xa4a59c);pole(x,h+9,z,16,.27,0x6f6b65)}
 }
 // Palm fronds painted as many slender leaflets on bending surfaces
 const leaftex=canvasTex(512,128,(a,w,h)=>{
   a.fillStyle='#ffffff';a.beginPath();a.moveTo(0,60);a.lineTo(512,64);a.lineTo(0,68);a.fill()
   for(let side of [-1,1])for(let j=0;j<34;j++){
    let x=j*14.2,dx=(.25+.75*sin(pi*(x+50)/640)),span=side*(41+rand()*24)*dx
    a.beginPath();a.moveTo(x,64);a.quadraticCurveTo(x+26,64+span*.42,x+42+rand()*26,64+span);a.quadraticCurveTo(x+20,64+span*.5,x-14,64);a.fill()
   }
 },false)
 const leaves=standard({map:leaftex,alphaTest:.38,side:T.DoubleSide,emissive:0x010300})
 const frond=new T.PlaneGeometry(1,1,7,1)
 for(let i=0;i<frond.attributes.position.count;i++){
  let a=frond.attributes.position.getX(i)+.5,b=frond.attributes.position.getY(i)
  frond.attributes.position.setXYZ(i,a, .24*sin(a*pi)-.26*a*a,b*.48)
 }
 frond.computeVertexNormals()
 const bark=standard({map:canvasTex(64,256,(a,w,h)=>{a.fillStyle='#918879';a.fillRect(0,0,w,h);for(let i=0;i<17;i++){a.fillStyle=i%3?'#6b5d48':'#56503f';a.fillRect(0,i*15,w,2+rand()*4);a.fillStyle='#baae9d';a.fillRect(0,i*15+6,w,1.5);for(let j=0;j<66;j++){a.fillStyle=(j%2)?"#362e2359":"#fff8e23d";a.fillRect(rand()*w,i*15+rand()*15,rand()*3,rand()*4)}}})})
 const trunk=new T.CylinderGeometry(.155,.295,1,7,6);for(let i=0;i<trunk.attributes.position.count;i++){let y=trunk.attributes.position.getY(i)+.5;trunk.attributes.position.setX(i,trunk.attributes.position.getX(i)+.55*y*y)}trunk.computeVertexNormals()
 const bulb=new T.IcosahedronGeometry(1,0)
 let props=[]
 function palm(x,z,h,street=true){
  let angle=rand()*tau,scale=.93+rand()*.4
  push(trunk,bark,0xcbc4b2,x,.15+h*.5,z,scale,h,scale,angle,0,0,true)
  if(street){props.push({x,z,r:.26});line(x,.173,z,3,3,0xffffff,ao)}
  let px=x+.55*scale*cos(angle),pz=z-.55*scale*sin(angle)
  push(bulb,solids,0x62403e,px,h+.08,pz,.45,.64,.45)
  for(let n=0;n<19;n++){
   let angle=n*2.4+h,len=scale*(3.05+rand()*1.61)*(n>=15?.8:1),rise=n<5?-.65:n<10?-.31:n<15?.14:.58
   push(frond,leaves,choose([0x435426,0x3d5522,0x475626,0x345020,0x75803b,0x5b7431]),px,h+.18,pz,len,len,len,angle,(rand()-.5)*.87,rise+rand()*.3,true)
  }
 }
 const glow=flat({map:canvasTex(64,64,(a,w,h)=>{let g=a.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.13,'#ffdeb499');g.addColorStop(.49,'#ffb4852b');g.addColorStop(1,'#ffbe8500');a.fillStyle=g;a.fillRect(0,0,w,h)},false),transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
 const post=0x3f4242
 const rect2=new T.PlaneGeometry(1,1)
 function lamp(x,z,dir){
  pole(x,3.34,z,6.55,.078,post);pole(x,.58,z,.87,.165,post)
  pole(x+dir*.85,6.87,z,2.1,.068,post,solids,-dir*1.23)
  box(x+dir*2,7.19,z,1.14,.17,.44,post)
  box(x+dir*2,7.09,z,1.02,.1,.39,0xe1e2d9,lights)
  
  props.push({x,z,r:.15})
 }
 const streets=['NORTH BAY','MARINA ST','COVE WAY','PALM AVE','WAVE ST','PARK AVE','PORT RD'].map(name=>flat({map:canvasTex(256,64,a=>{
   a.fillStyle='#13746a';a.fillRect(0,0,256,64);a.strokeStyle='#caffdf';a.lineWidth=4;a.strokeRect(3,3,250,58)
   a.fillStyle='#fff';a.font='bold 33px Arial';a.textAlign='center';a.fillText(name,128,45,232)
 })}))
 function signal(x,z,dir) {
   let sx=x-9.6*dir,sz=z-9.6*dir
   pole(sx,3.14,sz,6.14,.098,post);props.push({x:sx,z:sz,r:.12})
   box(x-4.72*dir,6.17,sz,10.01,.12,.12,post)
   for(let off of [-7,-3]){
    let px=x+off*dir
    box(px,5.5,sz,.62,1.5,.48,0x2f3234)
    for(let k=0;k<3;k++){let lit=(k===2);pole(px,5.97-k*.48,sz-.26*dir,.12,.18,lit?0x39ffb5:0x5d3947,lights,0,1.571)}
   }
   box(sx,4.61,sz,2.52,.64,.18,0x158574)
   for(let j of [-1,1])push(rect2,streets[z/90+3],0xffffff,sx,4.61,sz+j*.095,2.52,.64,1,j>0?0:pi)
 }
 for(let z=-360;z<360;z+=90){
  for(let j=0;j<4;j++)palm(11.4+rand()*1.4,z+14+j*20.8,6.5+rand()*5.32)
  for(let j=0;j<3;j++)palm(-10.8,z+14+j*31,7.2+rand()*3.6)
  lamp(9.89,z+36,-1);lamp(-9.89,z+57,1)
  for(let x=-90;x>=-360;x-=90){
   for(let k of [-1,1]){
    palm(x+10.9*k,z+21,6.8+rand()*4)
    palm(x+10.9*k,z+68,5.6+rand()*4)
    if(x!==-360)palm(x+46,z+10.86*k,6.6+rand()*4)
   }
   lamp(x+9.83,z+44,-1)
   if(z>-360){signal(x,z,1);if(x>-360)signal(x,z,-1)}
  }
 }
 // Waterfront details
 const access=flat({map:canvasTex(512,224,a=>{
  a.fillStyle='#2c5b5b';a.fillRect(0,0,512,224);a.lineWidth=6;a.strokeStyle='#e8ede6';a.strokeRect(7,7,498,210)
  a.textAlign='center';a.fillStyle='#fff';a.font='700 67px Arial';a.fillText('BEACH',256,98);a.font='bold 60px Arial';a.fillText('ACCESS  →',256,177)
 })})
 const board=flat({map:canvasTex(768,384,a=>{
  a.fillStyle='#1f5848';a.fillRect(0,0,768,384);a.lineWidth=7;a.strokeStyle='#e8ede6';a.strokeRect(9,9,750,366)
  a.fillStyle='#f5f6ed';a.textAlign='center';a.font='bold 53px Arial';a.fillText('N O R T H      8',384,81)
  a.font='bold 86px Arial';a.fillText('Palm Bay',384,184);a.font='62px Arial';a.fillText('Ocean Drive',384,269)
  a.fillRect(375,288,18,61);a.beginPath();a.moveTo(345,322);a.lineTo(384,360);a.lineTo(423,322);a.lineWidth=15;a.stroke()
 })})
 for(let z=-360;z<=360;z+=90){
   let sx=14.6,sz=z+10.9
   pole(sx,1.5,sz,3,.065,0x88847b);props.push({x:sx,z:sz,r:.16})
   box(sx,2.57,sz,2.68,1.17,.07,0x858179)
   push(rect2,access,0xffffff,sx,2.57,sz+.041,2.68,1.17,1)
   if(z!==360){
    // Boardwalk benches facing the water
    for(let offset of [20,51]){
     let zz=z+offset
     for(let i=0;i<5;i++){
      box(14.1+i*.117,.58,zz,.102,.089,2.28,0x917050)
      box(14.06,.704+i*.105,zz,.079,.083,2.28,0x927758)
     }
     for(let n of [-.78,.78]){box(14.3,.35,zz+n,.56,.43,.1,post);box(14.02,.83,zz+n,.076,.78,.1,post)}
     props.push({x:14.32,z:zz,w:.65,d:2.32})
     pole(13.95,.61,zz+2.18,1.06,.36,0x476453);pole(13.95,1.15,zz+2.18,.12,.39,0x303a35)
    }
    if(z%180===0){
     const zz=z-23
     pole(10.45,3.88,zz,7.67,.154,0x747878)
     box(6.84,7.59,zz,7.36,.152,.24,0x737972);box(6.84,6.72,zz,7.36,.152,.24,0x737972)
     for(let j=0;j<10;j++)push(cube,solids,0x64716e,3.61+j*.71,7.15,zz,.065,1.13,.075,0,0,j%2?.66:-.66)
     box(4.93,7.17,zz+.19,5,2.5,.12,0x7a827c)
     push(rect2,board,0xffffff,4.93,7.17,zz+.256,5,2.5,1)
    }
   }
 }
 // Overhead utility lines with a catenary sag
 let wirePositions=[]
 const wire=(a,b)=>wirePositions.push(...a,...b)
 for(let x of [-11.46,-100.85,-258.94]){
  for(let z=-340;z<=341;z+=45){
    pole(x,5,z,10,.135,0x605748);box(x,9.52,z,2.34,.14,.15,0x5f5a4f)
    if(z%90===-25||z%90===65){
     pole(x-.24,8.5,z,1.09,.32,0x777d7a)
     pole(x-.24,9.09,z,.14,.36,0x555858)
    }
    for(let j of [-1,0,1]){
     pole(x+j*.96,9.73,z,.32,.085,0x443c32)
     if(z>=331)continue
     for(let n=0;n<13;n++){
      let pt=k=>[x+j*.96,9.87-(1.03+j*.14)*sin(k*pi/13),z+45*k/13]
      wire(pt(n),pt(n+1))
     }
    }
    props.push({x,z,r:.19})
  }
 }
 let wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wirePositions,3))
 scene.add(new T.LineSegments(wg,new T.LineBasicMaterial({color:0x302f2a,transparent:true,opacity:.81})))
 // Anchored sailboats on the open sea
 const hull=new T.SphereGeometry(1,12,6),sailG=new T.BufferGeometry()
 sailG.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,4.1,0,9,.28,0,0,-3.8,0,0,-.42,0,7.6,-.42],3))
 sailG.computeVertexNormals()
 const sailM=standard({side:T.DoubleSide})
 for(let j=0;j<17;j++){
  let x=134+rand()*182,z=rand()*860-430
  push(hull,solids,0xf4f1e9,x,-1.15,z,1.45,1.05,5.4);push(hull,solids,0x1c3844,x,-1.11,z,1.49,.61,5.48)
  box(x,-.14,z,1.86,.78,2.7,0xebe8dc)
  pole(x,4.7,z,11.1,.055,0x5d5e61)
  push(sailG,sailM,choose([0xf7eed7,0xf1eee3,0xfff5e7,0xd78d55]),x,1,z,1,1,1)
 }
 // Granite breakwaters mark both ends of the driveable strand.
 const rock=new T.IcosahedronGeometry(1,1)
 const stony=standard({map:canvasTex(128,128,(g,w,h)=>{
    g.fillStyle='#ddd7c6';g.fillRect(0,0,w,h)
    for(let i=0;i<5200;i++){
      g.fillStyle=i%3?'#594b3940':'#fffdf643';g.fillRect(rand()*w,rand()*h,1+rand()*3.25,1+rand()*2.1)
    }
 })})
 const turnSign=flat({map:canvasTex(384,192,g=>{
   g.fillStyle='#c89034';g.fillRect(0,0,384,192);g.strokeStyle='#262422';g.lineWidth=7;g.strokeRect(8,8,368,176)
   g.textAlign='center';g.fillStyle='#242321';g.font='bold 49px Arial';g.fillText('BEACH END',192,83);g.font='bold 44px Arial';g.fillText('TURN BACK',192,148)
 })})
 for(let edge of [-1,1]){
   for(let i=0;i<170;i++){
    let x=18+i*.64,z=edge*(372+rand()*5+Math.max(0,x-95)*.41),scale=.84+rand()*1.34
    let h=Math.max(-1.65,ground(x,z))-.42
    push(rock,stony,choose([0x908a7e,0x635e54,0x746f68,0xa6a09a,0xb5b1a0]),x,h,z,1.6*scale,.8*scale,scale,rand()*pi,rand(),rand(),true)
   }
   for(let x of [27,52,74]){
    let y=ground(x,368*edge)
    pole(x,y+1.48,368*edge,3.13,.064,0x5e5951)
    push(rect2,turnSign,0xffffff,x,y+2.7,367.9*edge,2.48,1.24,1,edge>0?pi:0)
   }
 }
 // Raised landscaping beds along building frontages, away from the beach ramps.
 const garden=new T.IcosahedronGeometry(1,1)
 for(let z=-360;z<360;z+=90){
   for(let k of [20,70]){
    box(-10.62,.36,z+k,1.26,.43,5.35,0xc6b9a6,solids,0,true)
    box(-10.62,.58,z+k,1.16,.05,5.26,0x58462c)
    for(let j=0;j<17;j++){
     push(garden,solids,choose([0x455a24,0x697a30,0x41581b,0x879638]),-10.62+rand()*.61-.3,.75+rand()*.12,z+k+rand()*4.52-2.26,.38,.31+rand()*.36,.48,rand()*pi,.25,rand()*.45,true)
    }
   }
 }
 // West-side gardens and themed turn barriers
 const lux=flat({map:canvasTex(512,128,a=>{
  a.fillStyle='#313052';a.fillRect(0,0,512,128)
  a.font='italic 900 56px Arial';a.fillStyle='#ffdb84';a.fillText('PALM',68,84);a.fillStyle='#ff749c';a.fillText('RUSH',236,84)
  for(let k=0;k<3;k++){a.fillStyle=k===1?'#46f0d4':'#ffa866';a.beginPath();let x=412+k*23;a.moveTo(x,37);a.lineTo(x+15,37);a.lineTo(x+3,84);a.lineTo(x-12,84);a.fill()}
  a.fillStyle='#57e9d2';a.fillRect(0,6,512,4);a.fillStyle='#ff4d8c';a.fillRect(0,118,512,4)
 })})
 function parkStrip(x,z,rot){
  let c=cos(rot),s=sin(rot)
  if(rand()<.21)push(rect2,lux,0xffffff,x,1.14,z,6.2,1.56,1,rot)
  for(let k=-1;k<=1;k+=2){
   box(x+8*k*c,1,z-8*k*s,.39,2.15,.49,0xc2bfae,solids,rot)
   box(x+8*k*c,2.15,z-8*k*s,.51,.18,.65,0xffd384,lights,rot)
   palm(x+7*k*c-s*5,z-7*k*s-c*5,6+rand()*4,false)
   for(let j=0;j<5;j++){
    let u=(2.4+1.57*j)*k
    push(bulb,solids,choose([0x54642c,0x728445,0x536d31]),x+u*c-s*3.1,1.3,z-u*s-c*3.1,1.8,1.35+rand()*.89,1.65)
   }
  }
 }
 for(let z=-360;z<=360;z+=30)parkStrip(-374.4,z,pi/2)
 for(let x=-360;x<=0;x+=30)for(let side of [-1,1])parkStrip(x,374.4*side,side>0?pi:0)
 // Parallel shadows and foliage are batched separately by district for culling.
 for(let {g,m,data,shadow} of batches.values()){
   let chunks=new Map()
   for(let entry of data){
    let e=entry[0].elements,k=data.length<120?'all':Math.floor((e[12]+20)/186)+'-'+Math.floor((e[14]+90)/186)
    if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(entry)
   }
   for(let group of chunks.values()){
    let inst=new T.InstancedMesh(g,m,group.length)
    group.forEach(([mat,color],i)=>{inst.setMatrixAt(i,mat);inst.setColorAt(i,color)})
    inst.castShadow=shadow;inst.receiveShadow=m===solids||m===tile||m===leaves||m===bark||m===paint||m===stony
    scene.add(inst)
   }
 }
 const flock=new T.Group();scene.add(flock)
 let birds=[]
 for(let i=0;i<8;i++){
  let a=new T.Group();a.position.set((rand()-.5)*25,rand()*6,rand()*23);flock.add(a)
  for(let s of [-1,1]){
   let wing=new T.Mesh(new T.ConeGeometry(.129,1.25,3),flat({color:0x4b544f}))
   wing.position.set(s*.54,0,0);a.add(wing);birds.push([wing,s,i])
  }
 }
 function update(t,camera){
  
  
  
  flock.position.set(68+sin(t*.027)*47,15+sin(t*.6),110+cos(t*.13)*19)
  for(let [a,s,i] of birds)a.rotation.z=s*(1.27+sin(t*4+i)*.31)
 }
 return {update,props}
}
