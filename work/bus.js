// Low-floor coastal transit. Painted shell and screen-printed glass use two batches.
function createBus(){
 const T=THREE,group=new T.Group(),canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=1024
 const g=canvas.getContext('2d'),ink='#101519',red=0x9f1824,maroon=0x73101c,ivory=0xe4e6df,black=0x14171a,trim=0x3b4145,silver=0x9b9ea0
 const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 function text(t,x,y,font,c,max=510){g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.font=font;g.fillText(t,x,y,max)}
 function glass(x,y,w,h,tint){
  g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip()
  let grad=g.createLinearGradient(0,0,0,h)
  ;['#0c1319','#283744',tint?'#526776':'#41515a','#25333a','#172024'].forEach((c,i)=>grad.addColorStop(i/4,c))
  fill(0,0,w,h,grad)
  for(let j=0;j<w;j+=62){
   let top=h*(.33+.27*Math.abs(Math.sin(j*.108)))
   fill(j,top,61,h,'#0b161e73')
   for(let r=top+5;r<h;r+=13)fill(j+3,r,55,4,'#81939a2a')
  }
  for(let q=0;q<w;q+=430){
   g.save();g.translate(q+97,h*.41);g.rotate(.14);fill(-4,0,8,h,'#15202496')
   for(let j=0;j<10;j++){
    g.rotate(.625);g.fillStyle='#1321238a';g.beginPath();g.moveTo(0,0)
    g.quadraticCurveTo(33,-46,75,1);g.quadraticCurveTo(41,-24,0,6);g.fill()
   }
   g.restore()
  }
  for(let j=0;j<3;j++){
   let s=w*(.06+j*.31)
   g.beginPath();g.moveTo(s+76,0);g.lineTo(s+95,0);g.lineTo(s+19,h);g.lineTo(s,h);g.fillStyle='#dce9f212';g.fill()
  }
  g.restore()
 }
 function route(x,y,w,h){
  fill(x,y,w,h,'#080b0c')
  text('08  PALM BAY',x+w*.5,y+h*.53,'900 '+Math.floor(h*.83)+'px monospace','#ffc55d',w*.94)
  for(let j=x;j<x+w;j+=4)fill(j,y,1,h,'#00000062')
  for(let j=y;j<y+h;j+=4)fill(x,j,w,1,'#00000062')
 }
 fill(0,0,2048,1024,ink);glass(4,8,2040,296,false)
 for(let j=0;j<9;j++){
  const x=8+j*226
  fill(x+24,107,5,191,'#b4a47f8c')
  for(let k=0;k<2;k++){
   g.fillStyle='#101b26bd';g.beginPath();g.roundRect(x+42+k*84,231-k*15,81,88,15);g.fill()
   fill(x+58+k*84,239-k*15,53,5,'#76858e5c')
  }
  fill(x-6,0,13,308,ink);fill(x+7,8,2,296,'#82909c75')
 }
 fill(0,69,2048,6,ink)
 route(36,335,440,79)
 glass(7,438,498,374,true)
 fill(7,737,498,65,'#101719bd');fill(250,438,10,376,ink);fill(254,438,2,376,'#89969e44')
 g.lineWidth=9;g.strokeStyle='#15191b';g.beginPath();g.arc(380,739,60,Math.PI,6.28);g.stroke()
 for(let i=0;i<2;i++){
  let x=74+i*248
  g.lineWidth=6;g.beginPath();g.moveTo(x,786);g.lineTo(x+18,707);g.lineTo(x+143,725);g.stroke()
  g.beginPath();g.moveTo(x-17,701);g.lineTo(x+184,732);g.stroke()
 }
 glass(530,357,490,306,false)
 route(631,366,290,55)
 for(let i=0;i<15;i++){fill(536,681+9*i,481,4,'#36383b');fill(537,681+9*i,480,1,'#626668')}
 glass(1040,339,378,591,false)
 for(let x of [1040,1223,1404])fill(x,330,15,619,ink)
 for(let x of [1064,1361])fill(x,395,6,443,'#c6923b85')
 fill(1036,672,390,23,ink);fill(1054,681,352,2,'#dbc48c')
 fill(1450,339,590,136,'#f6f3dd');text('PALM BAY',1745,415,'bold 107px Arial','#222b32')
 fill(1440,500,592,176,'#a01a22');text('COASTLINE',1736,569,'italic bold 87px Arial','#fcf9ed')
 text('P A L M   B A Y   T R A N S I T',1736,643,'bold 26px Arial','#fff8e6')
 fill(1440,732,420,168,'#eee6d5');text('FLORIDA',1650,759,'bold 33px Arial','#4b7659')
 text('BAY  208',1650,833,'bold 92px Arial','#253e4a')
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const body={p:[],c:[],i:[]},sheets={p:[],uv:[],i:[]}
 const tint=new T.Color(),vec=new T.Vector3()
 function add(geom,x,y,z,c,rx=0,ry=0,rz=0){
  let off=body.p.length/3,pos=geom.attributes.position,rot=new T.Euler(rx,ry,rz)
  tint.setHex(c)
  for(let i=0;i<pos.count;i++){
   vec.fromBufferAttribute(pos,i).applyEuler(rot)
   body.p.push(x+vec.x,y+vec.y,z+vec.z);body.c.push(tint.r,tint.g,tint.b)
  }
  for(let a of geom.index.array)body.i.push(off+a)
  geom.dispose()
 }
 const box=(x,y,z,w,h,d,c,rz=0,rx=0)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,rx,0,rz)
 const wheel=(x,y,z,r,d,c,n=16)=>add(new T.CylinderGeometry(r,r,d,n),x,y,z,c,0,0,Math.PI/2)
 function face(x,y,z,nx,nz,w,h,u,v,tw,th,lean=0){
  let k=sheets.p.length/3
  for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   sheets.p.push(x+nz*a*w/2-nx*b*lean/2,y+b*h/2,z-nx*a*w/2-nz*b*lean/2)
   sheets.uv.push((u+(a>0?tw:0))/2048,1-(v+(b>0?0:th))/1024)
  }
  sheets.i.push(k,k+1,k+2,k,k+2,k+3)
 }
 // Main cabin, skirt and radiator plenum.
 box(0,.52,0,2.05,.53,10.38,black)
 box(0,1.43,0,2.39,1.25,10.38,ivory)
 box(0,2.21,0,2.4,1.47,10.19,black)
 box(0,2.989,.01,2.38,.16,10.18,red)
 box(0,3.089,.02,2.25,.087,10.05,ivory)
 box(0,3.215,.91,1.93,.23,4.79,0xd8d9d3)
 for(let s of [-1,1]){
  box(s*.97,3.216,.91,.021,.18,4.03,trim)
  for(let j=0;j<3;j++)box(s*.978,3.14+j*.064,.91,.022,.024,4.1,silver)
  box(s*.87,3.154,-3,.13,.105,3.32,silver)
  box(s*1.202,2.938,.02,.044,.223,10.16,red)
  box(s*1.212,1.537,0,.048,.11,10.21,trim)
  box(s*1.21,1.265,0,.043,.4,10.27,ivory)
  box(s*1.216,1.074,0,.054,.14,10.25,red)
  face(s*1.209,2.212,0,s,0,10.15,1.287,2,2,2044,309)
  for(let [a,b] of [[-5.14,-3.89],[-2.69,2.55],[3.75,5.14]]){
   const z=(a+b)/2
   box(s*1.13,.688,z,.18,.742,b-a,red)
   box(s*1.135,.334,z,.18,.118,b-a,maroon)
   box(s*1.225,.849,z,.018,.055,b-a,0x76111b)
   for(let j=a+.9;j<b-.08;j+=1.22)box(s*1.225,.602,j,.016,.415,.016,maroon)
  }
  for(let z of [-3.29,3.15]){
   wheel(s*1.128,.53,z,.526,.185,black,28)
   wheel(s*1.092,.503,z,.498,.296,0x1b1b19,28)
   wheel(s*1.244,.503,z,.394,.015,0x292a28,24)
   wheel(s*1.251,.503,z,.312,.014,silver,24)
   wheel(s*1.265,.503,z,.269,.017,0x555657,20)
   wheel(s*1.279,.503,z,.173,.023,0xa8adae,20)
   wheel(s*1.302,.503,z,.099,.035,trim)
   for(let n=0;n<8;n++){
    let a=n*Math.PI/4
    wheel(s*1.277,.503+.221*Math.cos(a),z+.221*Math.sin(a),.035,.022,black,7)
   }
   for(let i=0;i<12;i++){
    let a=(i+.5)*Math.PI/12
    box(s*1.23,.533+.604*Math.sin(a),z+.604*Math.cos(a),.045,.047,.167,trim,0,-a-Math.PI/2)
   }
   box(s*1.062,.357,z+.58,.34,.45,.057,black)
  }
  for(let z of [-4.51,4.62]){
   box(s*1.243,.935,z,.027,.06,.18,0xf1a535)
   box(s*1.231,2.95,z,.025,.063,.13,0xffd56b)
  }
  box(s*1.128,2.54,-5.127,.55,.056,.057,black,s*.18)
  box(s*1.389,2.325,-5.131,.143,.432,.18,black)
  box(s*1.39,2.325,-5.035,.124,.389,.008,silver)
 }
 for(let z of [-4.492,.86]){
  box(1.232,1.508,z,.048,2.37,1.17,black)
  face(1.258,1.531,z,1,0,1.127,2.131,1034,331,394,612)
  box(1.247,.35,z,.028,.058,1.16,silver)
 }
 face(-1.234,.683,0,-1,0,1.52,.452,1443,502,588,171)
 // Wide split windscreen and day-running lights.
 box(0,2.214,-5.111,2.358,1.562,.137,black)
 face(0,2.027,-5.193,0,-1,2.28,1.148,0,429,512,392,.015)
 face(0,2.79,-5.204,0,-1,2.1,.389,0,327,512,100)
 box(0,3.01,-5.091,2.36,.157,.143,red)
 box(0,1.149,-5.145,2.4,.62,.15,ivory)
 box(0,.751,-5.161,2.395,.298,.176,red)
 box(0,.489,-5.175,2.397,.254,.249,maroon)
 box(0,.359,-5.141,2.314,.074,.239,trim)
 box(0,.884,-5.235,1.3,.21,.038,black)
 for(let i=0;i<4;i++)box(0,.807+i*.049,-5.257,1.25,.011,.012,trim)
 face(0,1.212,-5.223,0,-1,.68,.149,1450,339,590,136)
 face(0,.531,-5.301,0,-1,.372,.152,1440,732,420,168)
 for(let s of [-1,1]){
  box(s*.93,.907,-5.25,.442,.226,.058,trim)
  box(s*.891,.93,-5.285,.301,.123,.022,0xdbe0dc)
  box(s*1.106,.93,-5.277,.073,.117,.031,0xffb837)
  box(s*.983,.506,-5.297,.237,.073,.018,0xd6d9ca)
  box(s*1.146,2.193,-5.182,.06,1.54,.066,trim)
  box(s*.927,3.01,-5.174,.17,.052,.035,0xffdc83)
 }
 box(0,2.151,5.114,2.361,1.504,.17,black)
 face(0,2.132,5.203,0,1,2.299,1.423,525,350,502,470)
 box(0,1.138,5.127,2.388,.539,.165,ivory)
 box(0,.674,5.153,2.377,.429,.218,red)
 box(0,.405,5.167,2.367,.178,.243,maroon)
 face(0,.778,5.269,0,1,.367,.147,1440,732,420,168)
 for(let s of [-1,1]){
  box(s*1.024,1,5.206,.17,.687,.075,trim)
  for(let j=0;j<4;j++)box(s*1.024,.766+j*.154,5.249,.14,.118,.027,[0xe11817,0xd7dbd0,0xe87222,0xa80b13][j])
 }
 const emit=(data,mat)=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data.p,3))
  if(data.c)geo.setAttribute('color',new T.Float32BufferAttribute(data.c,3))
  if(data.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
  geo.setIndex(data.i);geo.computeVertexNormals()
  let m=new T.Mesh(geo,mat);m.castShadow=data===body;m.receiveShadow=true;group.add(m)
 }
 emit(body,new T.MeshStandardMaterial({vertexColors:true,metalness:.21,roughness:.53,envMapIntensity:.43}))
 emit(sheets,new T.MeshStandardMaterial({map:tex,metalness:.16,roughness:.29,envMapIntensity:.3,emissive:0x090d10}))
 return group
}
