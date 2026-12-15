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
 const pole=(x,y,z,h,r,c,m=solids,rz=0,rx=0)=>push(cyl,m,c,x,y,z,r,h,r,0,rx,rz)
 // Gradient sky, sunset, high cirrus and sea
 const sky=new T.Mesh(new T.SphereGeometry(1300,36,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,fog:false,
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(dir);float h=max(0.,d.y);vec3 sun=normalize(vec3(.157,.164,-1.));
 float dist=length(d-sun);float hot=pow(max(0.,dot(d,sun)),4.);
 vec3 dusk=mix(vec3(1.,.59,.61),vec3(1.,.79,.51),hot);
 vec3 c=mix(dusk,mix(vec3(.99,.36,.588),vec3(1.,.48,.39),hot),smoothstep(-.02,.23,h));
 c=mix(c,vec3(.45,.31,.707),smoothstep(.155,.51,h));c=mix(c,vec3(.105,.18,.483),smoothstep(.38,.86,h));
 vec2 uv=d.xz/max(.035,h)*vec2(1.45,4.3);
 float n=noise(uv*.65)*.55+noise(uv*1.3)*.26+noise(uv*3.1)*.13+noise(uv*6.)*.06;
 float cloud=smoothstep(.55,.74,n)*smoothstep(.03,.18,h)*(1.-smoothstep(.4,.85,h));
 c=mix(c,mix(vec3(1.,.69,.62),vec3(.99,.47,.67),smoothstep(.14,.56,h)),cloud*.64);
 c+=vec3(.45,.245,.06)*exp(-dist*5.2)+vec3(.18,.115,.04)*exp(-abs(dist-.082)*30.);
 vec3 disc=mix(vec3(1.,.78,.43),vec3(1.,1.,.81),smoothstep(.055,.20,h));
 c=mix(c,disc,1.-smoothstep(.086,.088,dist));c+=(hash(gl_FragCoord.xy)-.5)*.007;
 gl_FragColor=vec4(c,1.);}
 `
 }))
 sky.renderOrder=-100;sky.frustumCulled=false;scene.add(sky)
 const seaMat=new T.ShaderMaterial({uniforms:{u:{value:0}},vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:`
 varying vec3 p; uniform float u;
 float hash(vec2 a){return fract(sin(dot(a,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec3 d=p-cameraPosition;float r=length(d);vec2 uv=vec2(p.x*1.7,p.z*.33);float wave=sin(dot(uv,vec2(.7,1.5))+u)*.18+sin(uv.y+u*1.4)*.13;
 float fleck=hash(floor(vec2(uv.x*3.4+wave+u,uv.y*4.+wave)));float glare=pow(max(0.,dot(normalize(d.xz),normalize(vec2(.157,-1.)))),26.);
 vec3 color=mix(vec3(.16,.71,.79),vec3(.19,.38,.69),smoothstep(49.,150.,r));color=mix(color,vec3(1.,.65,.62),smoothstep(116.,760.,r));color+=vec3(1.,.43,.22)*glare*(fleck*.85+.23);color+=.09*wave+smoothstep(.98,1.,fleck)*.17;
 gl_FragColor=vec4(color,1.);}`})
 mesh(new T.PlaneGeometry(1240,2350).rotateX(-pi/2),seaMat,664,-.22,0)
 const grit=canvasTex(1024,1024,(a,w,h)=>{
   let img=a.createImageData(w,h),data=img.data
   for(let n=0;n<data.length;n+=4){let r=(rand()+rand()+rand()-1.5)*19+rand()*4;data[n]=76+r;data[n+1]=69+r;data[n+2]=91+r;data[n+3]=255}
   a.putImageData(img,0,0)
   for(let j=0;j<270;j++){a.fillStyle='rgba(21,17,47,'+rand()*.087+')';a.fillRect(rand()*1024,rand()*1024,8+rand()*120,4+rand()*50)}
   for(let j=0;j<31;j++){let x=rand()*w,y=rand()*h;a.beginPath();a.moveTo(x,y);for(let k=0;k<6;k++){x+=rand()*27-10;y+=rand()*13-8;a.lineTo(x,y)}a.strokeStyle='rgba(39,24,51,.34)';a.lineWidth=rand()*1.6;a.stroke()}
 })
 grit.repeat.set(24,43)
 const asphalt=new T.MeshPhongMaterial({map:grit,specular:0x91526b,shininess:9})
 const road=mesh(new T.PlaneGeometry(432,774).rotateX(-pi/2),asphalt,-180,0,0);road.receiveShadow=true
 const sidewalkTex=canvasTex(256,256,(a,w,h)=>{
  a.fillStyle='#a58289';a.fillRect(0,0,w,h);a.fillStyle='#d8bdb1';a.fillRect(2,2,w-4,h-4)
  for(let j=0;j<6000;j++){a.fillStyle=rand()<.55?'#6d425312':'#ffffff29';a.fillRect(rand()*w,rand()*h,2,2)}
 });sidewalkTex.repeat.set(32,32)
 let tile=standard({map:sidewalkTex})
 const white=0xf5e1ce,yellow=0xffc05a,sw=0xe5cec1,paint=standard({emissive:0x25121a})
 function avenue(x,z,across){
  let stripe=(offset,along,w,d,c,y=.019,mat=paint)=>across?line(x+along,y,z+offset,d,w,c,mat):line(x+offset,y,z+along,w,d,c,mat)
  for(let side of [-1,1]){
   stripe(.14*side,0,.11,69,yellow)
   stripe(8.28*side,0,.14,69,white)
   for(let j=-3;j<=3;j++)stripe(4.43*side,j*9,.13,3.65,white)
   for(let j=-5;j<=5;j++)stripe(j*1.4,side*10.8,.72,2.62,white)
   stripe(-4.05*side,side*12.95,7.71,.28,white)
   for(let j=-3;j<=3;j++)stripe(.14*side,j*9+.8,.165,.21,0xffc23d,.028,lights)
  }
 }
 const ao=flat({map:canvasTex(128,128,(a,w,h)=>{let g=a.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#190e30cc');g.addColorStop(.68,'#190e3044');g.addColorStop(1,'#190e3000');a.fillStyle=g;a.fillRect(0,0,w,h)},false),transparent:true,opacity:.73,depthWrite:false})
 for(let x=-360;x<=0;x+=90)for(let z=-360;z<=360;z+=90){
  if(z<360)avenue(x,z+45,false)
  if(x<0)avenue(x+45,z,true)
  if(x==0||z==360)continue
  box(x+45,.037,z+45,72,.22,72,sw)
  line(x+45,.153,z+45,71.36,71.36,0xffffff,tile)
  for(let k=0;k<4;k++){
   let a=k*pi/2,dx=cos(a),dz=sin(a)
   box(x+45+dx*35.92,.102,z+45+dz*35.92,.23,.12,71.8,0xf4dbc0,solids,-a)
   for(let j of [-28,28])box(x+45+dx*36-j*dz,.092,z+45+dz*36+j*dx,.24,.15,14,0xe99671,solids,-a)
  }
 }
 for(let b of city.boxes)line(b.x,.168,b.z,b.w*1.64,b.d*1.64,0xffffff,ao)
 // Beach promenade
 const sand=canvasTex(256,256,(a,w,h)=>{a.fillStyle='#ffdcad';a.fillRect(0,0,w,h);for(let i=0;i<6300;i++){a.fillStyle=rand()<.6?'#f5967e33':'#fff7e199';a.fillRect(rand()*w,rand()*h,1+rand()*2,2)}})
 sand.repeat.set(4,90)
 line(31,-.015,0,28,1270,0xffffff,standard({map:sand}));box(13.1,.037,0,8.2,.22,960,0xf4cda9)
 const tiles2=sidewalkTex.clone();tiles2.repeat.set(4,426)
 line(13.1,.153,0,7.86,954,0xffffff,standard({map:tiles2}))
 box(17.27,.28,0,.6,.6,960,0xfde3c6)
 for(let j=-378;j<=378;j+=9)box(9,.08,j,.27,.19,4.4,0xee8969)
 // Garden and distant skyline
 for(let k=0;k<2;k++){
  let sign=2*k-1
  box(-180,.05,387*sign,378,.25,36,0xba9996)
  box(-180,1,375*sign,378,2,1,0xffcbb0)
  box(-180,1.95,375*sign,378,.18,1.2,0xef8f7d)
 }
 box(-390,0,0,42,.29,810,0x739a80);box(-375,1,0,1,2,750,0xffcec2)
 const towers=[5,12,23].map((floors,k)=>standard({map:canvasTex(256,1024,(a,w,h)=>{
   let grad=a.createLinearGradient(0,0,0,h)
   grad.addColorStop(0,'#ffdedc');grad.addColorStop(.42,'#b7c5e8');grad.addColorStop(1,'#8c77a6')
   a.fillStyle=grad;a.fillRect(0,0,w,h)
   for(let i=0;i<floors;i++){
     for(let j=0;j<7;j++){
       let lit=(j*167+i*73+j*i*13)%11<2
       a.fillStyle=lit?'#ffcf93':(j+i*4)%3?'#2023549e':'#312453a7'
       a.fillRect(6+35*j,(i+.18)*h/floors,31,h*.63/floors)
     }
     a.fillStyle='#f3c7c9';a.fillRect(0,(i+.84)*h/floors,w,h*.04/floors)
   }
 })}))
 for(let j=0;j<165;j++){
  let x=j<92?rand()*460-427:-408-rand()*152,z=j<92?(407+rand()*108)*(j%2===1?1:-1):rand()*907-453
  let w=16+rand()*23,h=13+rand()**2*112
  box(x,h*.5,z,w,h,w,choose([0x74639b,0xab84af,0xb17985,0xad9ecb,0xb5b4cb]),towers[h<29?0:h<64?1:2])
  if(rand()<.55){box(x,h+2,z,w*.57,5,w*.67,0x847693);pole(x,h+9,z,16,.27,0x604564)}
 }
 // Palm fronds painted as many slender leaflets on bending surfaces
 const leaftex=canvasTex(512,128,(a,w,h)=>{
   a.fillStyle='#ffffff';a.beginPath();a.moveTo(0,60);a.lineTo(512,64);a.lineTo(0,68);a.fill()
   for(let side of [-1,1])for(let j=0;j<34;j++){
    let x=j*14.2,dx=(.25+.75*sin(pi*(x+50)/640)),span=side*(41+rand()*24)*dx
    a.beginPath();a.moveTo(x,64);a.quadraticCurveTo(x+26,64+span*.42,x+42+rand()*26,64+span);a.quadraticCurveTo(x+20,64+span*.5,x-14,64);a.fill()
   }
 },false)
 const leaves=standard({map:leaftex,alphaTest:.38,side:T.DoubleSide,emissive:0x06121a})
 const frond=new T.PlaneGeometry(1,1,8,2)
 for(let i=0;i<frond.attributes.position.count;i++){
  let a=frond.attributes.position.getX(i)+.5,b=frond.attributes.position.getY(i)
  frond.attributes.position.setXYZ(i,a, .24*sin(a*pi)-.22*a*a-Math.abs(b)*.08,b*.48)
 }
 frond.computeVertexNormals()
 const bark=standard({map:canvasTex(64,256,(a,w,h)=>{a.fillStyle='#b4896d';a.fillRect(0,0,w,h);for(let i=0;i<17;i++){a.fillStyle=i%3?'#855c54':'#9c725e';a.fillRect(0,i*15,w,2+rand()*4);a.fillStyle='#deb589';a.fillRect(0,i*15+6,w,1.5)}})})
 const trunk=new T.CylinderGeometry(.155,.295,1,7,6);for(let i=0;i<trunk.attributes.position.count;i++){let y=trunk.attributes.position.getY(i)+.5;trunk.attributes.position.setX(i,trunk.attributes.position.getX(i)+.55*y*y)}trunk.computeVertexNormals()
 const bulb=new T.IcosahedronGeometry(1,0)
 let props=[]
 function palm(x,z,h,street=true){
  let angle=rand()*tau,scale=.87+rand()*.4
  push(trunk,bark,0xf9cebb,x,.15+h*.5,z,scale,h,scale,angle,0,0,true)
  if(street){props.push({x,z,r:.26});line(x,.173,z,3,3,0xffffff,ao)}
  let px=x+.55*scale*cos(angle),pz=z-.55*scale*sin(angle)
  push(bulb,solids,0x62403e,px,h+.08,pz,.45,.64,.45)
  for(let n=0;n<15;n++){
   let angle=n*2.4+h,len=scale*(2.8+rand()*1.52)*(n>=11?.81:1),rise=n<5?-.29:n<11?.065:.57
   push(frond,leaves,choose([0x21766a,0x388261,0x287263,0x255658,0x28575a,0x519453]),px,h+.18,pz,len,len,len,angle,(rand()-.5)*.87,rise+rand()*.3,true)
  }
 }
 const glow=flat({map:canvasTex(64,64,(a,w,h)=>{let g=a.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.13,'#ffdeb499');g.addColorStop(.49,'#ffb4852b');g.addColorStop(1,'#ffbe8500');a.fillStyle=g;a.fillRect(0,0,w,h)},false),transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
 const post=0x443855
 const rect2=new T.PlaneGeometry(1,1)
 function lamp(x,z,dir){
  pole(x,3.34,z,6.55,.078,post);pole(x,.58,z,.87,.165,post)
  pole(x+dir*.85,6.87,z,2.1,.068,post,solids,-dir*1.23)
  box(x+dir*2,7.19,z,1.14,.17,.44,post)
  box(x+dir*2,7.09,z,1.02,.1,.39,0xffecab,lights)
  push(rect2,glow,0xffb372,x+dir*2,7.03,z,3.6,3.6,1)
  props.push({x,z,r:.15})
 }
 const streets=['NORTH BAY','MARINA ST','COVE WAY','PALM AVE','WAVE ST','PARK AVE','PORT RD'].map(name=>flat({map:canvasTex(256,64,a=>{
   a.fillStyle='#13746a';a.fillRect(0,0,256,64);a.strokeStyle='#caffdf';a.lineWidth=4;a.strokeRect(3,3,250,58)
   a.fillStyle='#fff';a.font='bold 33px Arial';a.textAlign='center';a.fillText(name,128,45,232)
 })}))
 function signal(x,z,dir) {
   let sx=x-9.6*dir,sz=z-9.6*dir
   pole(sx,3.14,sz,6.14,.098,post)
   box(x-4.72*dir,6.17,sz,10.01,.12,.12,post)
   for(let off of [-7,-3]){
    let px=x+off*dir
    box(px,5.5,sz,.62,1.5,.48,0x443143)
    for(let k=0;k<3;k++){let lit=(k===2);pole(px,5.97-k*.48,sz-.26*dir,.12,.18,lit?0x39ffb5:0x5d3947,lights,0,1.571)}
   }
   box(sx,4.61,sz,2.52,.64,.18,0x158574)
   for(let j of [-1,1])push(rect2,streets[z/90+3],0xffffff,sx,4.61,sz+j*.095,2.52,.64,1,j>0?0:pi)
 }
 for(let z=-360;z<360;z+=90){
  for(let j=0;j<5;j++)palm(11.4,z+8+j*18.8,6.2+rand()*4.32)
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
 const parasol=new T.ConeGeometry(1.72,.7,10,1,true)
 const stripes=standard({side:T.DoubleSide,map:canvasTex(320,16,a=>{a.fillStyle='#fff';a.fillRect(0,0,320,16);a.fillStyle='#ffc9d4';for(let j=0;j<5;j++)a.fillRect(j*64,0,32,16)})})
 for(let i=-355;i<355;i+=13) {
  let x=26+rand()*13,z=i+rand()*7,c=choose([0xff424d,0xffcc50,0x4be0de,0xff7f46,0xe555b7])
  pole(x,1.23,z,2.5,.047,pale);push(parasol,stripes,c,x,2.46,z,1,1,1)
  for(let side of [-1,1]){
   box(x,.22,z+side*1.43,2.3,.37,.82,pale)
   push(cube,solids,c,x-.75,.68,z+side*1.43,.1,1,.82,0,0,.56)
  }
  if(rand()<.56)palm(20+rand()*1.7,z+4,5.3+rand()*3.7,false)
 }
 for(let z of [-325,-165,-23,250,327]){
  let x=30
  box(x,2.16,z,4.8,.4,5.6,0xfdefc3);box(x,3.7,z,3.2,3,3.9,0x32c7d9)
  box(x,4.28,z,3.33,.9,4.02,0x483d68);box(x,5.35,z,4.8,.35,5.4,0xff553d)
  pole(x+.3,6.7,z,3,.064,pale);box(x+1.18,7.75,z,1.7,.73,.08,0xff4962)
  for(let s of [-1,1])for(let b of [-1,1])pole(x+s*1.6,1,z+2*b,2,.15,0xe79c76)
 }
 const pier=77
 box(55,1.09,pier,68,.84,18,0xb5655a);box(55,1.47,pier,68,.21,18.23,0xffd395)
 for(let x=22;x<90;x+=5.25)for(let s of [-1,1]){
  pole(x,.89,pier+8*s,2.9,.24,0x7a4953)
  if(s>0)box(x,2.17,pier+8*s,5.3,.12,.22,0xffba99)
 }
 const wheel=new T.Group();wheel.position.set(52,18.7,pier);scene.add(wheel)
 for(let x of [-1,1])for(let s of [-1,1])push(cube,solids,0xeae2f0,52+x*3.7,10,pier+s*2,.69,19.32,.69,0,0,x*.4)
 let ferrisGeo=new T.TorusGeometry(15,.22,6,84)
 for(let s of [-1,1]){
   const hoop=new T.Mesh(ferrisGeo,flat({color:s>0?0xff4377:0xffdd94}));hoop.position.z=s*1.75;wheel.add(hoop)
 }
 const cabins=[],radial=new T.InstancedMesh(cube,flat({}),56)
 wheel.add(radial)
 for(let i=0;i<28;i++){
   let k=tau*i/28
   dummy.position.set(0,0,0);dummy.rotation.set(0,0,k);dummy.scale.set(.085,29.94,.085);dummy.updateMatrix()
   radial.setMatrixAt(i,dummy.matrix);radial.setColorAt(i,new T.Color(0xffdcad))
   dummy.position.set(cos(k)*15,sin(k)*15,0);dummy.scale.set(.21,.21,3.7);dummy.updateMatrix()
   radial.setMatrixAt(i+28,dummy.matrix);radial.setColorAt(i+28,new T.Color(0xffc950))
   if(i%2===0){
    let cab=new T.Mesh(cube,standard({color:choose([0x36efe2,0xff5b80,0xffc244])}))
    cab.scale.set(2,1.65,2.9);cab.position.copy(dummy.position);cabins.push(cab);wheel.add(cab)
   }
 }
 pole(52,18.7,pier,5.5,2.14,0xff4d9a,lights,0,pi/2)
 pole(52,18.7,pier,5.6,1.72,0xffebb5,lights,0,pi/2)
 const sail=new T.ConeGeometry(3.9,11,3,1,false)
 for(let j=0;j<21;j++){
  let x=58+rand()*100,z=rand()*890-445
  box(x,.07,z,2.8,1.65,10,0xf5d9c6)
  pole(x,6.45,z,13.4,.093,0x6c4f61)
  push(sail,solids,choose([0xffe2ba,0xff646c,0xfff6ec]),x,7,z,.13,1,1)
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
  push(rect2,lux,0xffffff,x,1.14,z,6.2,1.56,1,rot)
  for(let k=-1;k<=1;k+=2){
   box(x+8*k*c,1,z-8*k*s,.39,2.15,.49,0xc68490,solids,rot)
   box(x+8*k*c,2.15,z-8*k*s,.51,.18,.65,0xffd384,lights,rot)
   palm(x+7*k*c-s*5,z-7*k*s-c*5,6+rand()*4,false)
   for(let j=0;j<5;j++){
    let u=(2.4+1.57*j)*k
    push(bulb,solids,choose([0x217660,0x4c9264,0x317d71]),x+u*c-s*3.1,1.3,z-u*s-c*3.1,1.8,1.35+rand()*.89,1.65)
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
    inst.castShadow=shadow;inst.receiveShadow=m===solids||m===tile||m===leaves
    scene.add(inst)
   }
 }
 const flock=new T.Group();scene.add(flock)
 let birds=[]
 for(let i=0;i<8;i++){
  let a=new T.Group();a.position.set((rand()-.5)*25,rand()*6,rand()*23);flock.add(a)
  for(let s of [-1,1]){
   let wing=new T.Mesh(new T.ConeGeometry(.129,1.25,3),flat({color:0x493554}))
   wing.position.set(s*.54,0,0);a.add(wing);birds.push([wing,s,i])
  }
 }
 function update(t,camera){
  sky.position.copy(camera.position);seaMat.uniforms.u.value=t
  wheel.rotation.z=t*.109
  for(let a of cabins)a.rotation.z=-wheel.rotation.z
  flock.position.set(22+sin(t*.062)*42,23+sin(t*.6),110+cos(t*.13)*19)
  for(let [a,s,i] of birds)a.rotation.z=s*(1.27+sin(t*4+i)*.31)
 }
 return {update,props}
}
