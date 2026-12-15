// Coastal relief and shoreline. Physics and terrain share the same height samples.
function smooth(a,b,x){let r=Math.max(0,Math.min(1,(x-a)/(b-a)));return r*r*(3-2*r)}
function coastX(z){return 81+2.55*Math.sin(.036*z)+.85*Math.sin(.091*z+1.9)}
function ground(x,z){
 if(x<=9)return 0
 const ramp=.095*smooth(9,11,x)
 if(x<17)return ramp
 const sand=smooth(17,26,x),shore=coastX(z)
 const v=.055*Math.sin(z*.41+x*.51)+.054*Math.sin(z*.14-x*.53)+.015*Math.sin(x*1.7+z*.82)
 const mound=.23*Math.sin(z*.063+x*.06)+.22*Math.sin(z*.027-2.1)+.22
 const loose=ramp+sand*(.1+v*(1-smooth(58,72,x))+mound*(1-smooth(33,60,x)))
 return loose*(1-smooth(52,72,x))+(-1.13+(shore-x)*.071)*smooth(52,72,x)
}
function initCoast(scene,renderer){
 const T=THREE
 function data(name){const el=document.getElementById('asset_'+name);const str=el.textContent.trim();el.remove();return str}
 const loader=new T.TextureLoader()
 function imageTexture(name,isData=false){
   const tex=loader.load('data:image/jpeg;base64,'+data(name+'.jpg'))
   if(!isData)tex.colorSpace=T.SRGBColorSpace
   tex.anisotropy=8;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex
 }
 let raw=atob(data('clouds.hdr')),arr=Uint8Array.from(raw,c=>c.charCodeAt(0))
 const src=new RGBELoader().setDataType(T.FloatType).parse(arr.buffer)
 raw=null;arr=null
 // Remap the HDR sky to fit LDR screens. Limit the sun highlight before filtering.
 let half=new Uint16Array(src.data.length),hf=T.DataUtils.toHalfFloat
 for(let i=0;i<half.length;i+=4){
  let h=(i/4/src.width)/src.height,groundFade=smooth(.5,.57,h)
  for(let j=0;j<3;j++){
   let p=src.data[i+j]
   half[i+j]=hf(Math.min(36,p*(1-groundFade*.78)+groundFade*[.162,.146,.123][j]))
  }
  half[i+3]=hf(1)
 }
 const skyTex=new T.DataTexture(half,src.width,src.height,T.RGBAFormat,T.HalfFloatType)
 skyTex.flipY=true;skyTex.mapping=T.EquirectangularReflectionMapping;skyTex.magFilter=skyTex.minFilter=T.LinearFilter;skyTex.needsUpdate=true
 // Scene environment is prefiltered once for coat, wet sand and polished metal.
 const pmrem=new T.PMREMGenerator(renderer)
 const environment=pmrem.fromEquirectangular(skyTex)
 scene.environment=environment.texture;pmrem.dispose()
 const sky=new T.Mesh(new T.SphereGeometry(1250,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,uniforms:{panorama:{value:skyTex}},
  vertexShader:`varying vec3 D;void main(){D=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D panorama;varying vec3 D;
  void main(){
   vec3 d=normalize(D);
   vec2 uv=vec2(fract(atan(d.z,d.x)*.15915494+.356),.5+asin(clamp(d.y*1.44,0.,.9999))*.318309886);
   vec3 color=texture2D(panorama,uv).rgb;
   float lum=dot(color, vec3(.23,.67,.1));
   color=mix(vec3(lum),color,1.31);
   color=max(vec3(.0003),color*vec3(1.40,1.65,1.76));
   color=pow(color/(color+.68),vec3(.57))*1.23;
   color=mix(vec3(.795,.845,.883),color,smoothstep(-.01,.064,d.y));
   gl_FragColor=vec4(color,1.);
  }`
 }))
 sky.renderOrder=-200;sky.frustumCulled=false;scene.add(sky)
 const sand=imageTexture('sand'),normal=imageTexture('sand-n',true),asphalt=imageTexture('asphalt')
 function buildStrip(x0,x1,divisions,length,zDivisions,yFn,uvScale){
   let g=new T.PlaneGeometry(x1-x0,length,divisions,zDivisions).rotateX(-Math.PI/2).translate((x0+x1)/2,0,0)
   let p=g.attributes.position
   let color=new Float32Array(p.count*3)
   for(let i=0;i<p.count;i++){
    let x=p.getX(i),z=p.getZ(i)
    p.setY(i,yFn(x,z))
    g.attributes.uv.setXY(i,(-z+.42*Math.sin(.052*x))/uvScale,(-x+Math.sin(z*.045)*.52+Math.sin(z*.09)*.23)/uvScale)
    let wet=smooth(-11,-5,x-coastX(z)+.54*Math.sin(z*.38)),dark=.95+.05*Math.sin(z*.10+x*.075)+.023*Math.sin(z*.29-x*.33)
    let mul=dark*(1-wet*.58)
    color[i*3]=mul*4.12;color[i*3+1]=mul*4.75;color[i*3+2]=mul*4.56
   }
   g.computeVertexNormals()
   g.setAttribute('color',new T.BufferAttribute(color,3))
   return g
 }
 const sandMat=new T.MeshPhongMaterial({map:sand,normalMap:normal,normalScale:new T.Vector2(1.12,1.12),specular:0x111007,shininess:4,vertexColors:true})
 const micro=imageTexture('grain',true)
 micro.anisotropy=2
 sandMat.onBeforeCompile=s=>{
   s.uniforms.grains={value:micro}
   s.fragmentShader='uniform sampler2D grains;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',`
      vec2 grain=texture2D(grains,vNormalMapUv*4.07).xy*2.-1.;
      mapN.xy=mapN.xy*normalScale*.71+grain*.74;
    `))
 }
 const shore=new T.Mesh(buildStrip(16.94,97,84,900,530,ground,19.2),sandMat)
 shore.receiveShadow=true;scene.add(shore)
 const shallow=new T.Mesh(buildStrip(54,96,42,850,410,(x,z)=>ground(x,z)+.009,15.8),new T.ShaderMaterial({
   uniforms:{panorama:{value:skyTex},t:{value:0}},transparent:true,depthWrite:false,
   vertexShader:`varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D panorama;uniform float t;varying vec3 wp;
   void main(){
    vec3 d=normalize(wp-cameraPosition);
    float edge=81.+2.55*sin(.036*wp.z)+.85*sin(.091*wp.z+1.9);
    float m=smoothstep(-11.,-3.,wp.x-edge+.7*sin(wp.z*.38)+.7*sin(t+wp.z*.07));
    vec2 u=vec2(fract(atan(d.z,d.x)*.15915494+.356),.5+asin(-d.y)*.31831);
    vec3 sky=texture2D(panorama,u).rgb;
    gl_FragColor=vec4(pow(sky/(sky+.76),vec3(.48)),m*(.13+.51*pow(1.-abs(d.y),3.)));
   }`
 }))
 shallow.renderOrder=1;scene.add(shallow)
 const waterN=normal;normal.anisotropy=2
 const waves=new T.ShaderMaterial({
   uniforms:{t:{value:0},nmap:{value:waterN},sky:{value:skyTex},truckPos:{value:new T.Vector4(0,0,0,0)}},
   vertexShader:`
   varying vec3 P;
   uniform float t;
   void main(){
    vec3 p=position;
    float h=(.148*sin(p.x*.729+t*1.45+1.2*sin(.184*p.z))+.075*sin(.24*p.x+t*.79+.069*p.z)+.046*sin(p.x*1.73+p.z*.46+t*2.17));
    p.y+=h*smoothstep(83.,103.,p.x);
    P=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`varying vec3 P;uniform float t;uniform sampler2D nmap,sky;uniform vec4 truckPos;
   float wave(vec2 p){
    return texture2D(nmap,p).g-.5;
   }
   void main(){
    vec3 view=normalize(P-cameraPosition);
    float range=length(P-cameraPosition);
    vec2 p=P.xz;
    vec2 uv=p*vec2(.055,.015);
    vec2 norm=texture2D(nmap,uv+vec2(.028*t,-.013*t)).rg-.5;
    vec2 fine=texture2D(nmap,vec2(p.y*.061,p.x*.247)+vec2(-t*.014,t*.096)).rg-.5;
    float edge=81.+2.55*sin(.036*p.y)+.85*sin(.091*p.y+1.9);
    float q=p.x-edge;
    float chop=wave(uv*.25+t*.011)*4.5+norm.x*1.6;
    float reach=1.35*sin(1.27*t+p.y*.154+sin(p.y*.21))+.65*sin(t*.8+p.y*.37);
    float line=q+reach+chop;
    if(line<-.32)discard;
    float phase=q*.641+1.55*t+sin(p.y*.25)*.56+sin(p.y*.051)*.75+chop;
    float white=1.-smoothstep(-.29,.45,line)+.54*(1.-smoothstep(.09,1.56,line+fine.y*7.));
    float ridge=smoothstep(.71,1.,cos(phase)+.04+fine.y*3.87+norm.y*.93);
    white+=ridge*max(0.,1.-q/43.)*(.66+.3*sin(.45*p.y+q*.18));
    float ripples=norm.x*.95+fine.y*.62+.091*cos(phase)+.028*sin(2.8*p.x+.27*p.y+t*3.);
    vec3 N=normalize(vec3(ripples,1.,norm.y*.49+.2*fine.x));
    float fresnel=pow(1.-clamp(dot(N,-view),0.,1.),3.);
    vec3 ray=reflect(view,N);
    vec2 skyUV=vec2(fract(.356+atan(ray.z,ray.x)*.15915),.5+asin(clamp(abs(ray.y),0.,.99))*.31831);
    vec3 cloud=texture2D(sky,skyUV).rgb;
    vec3 base=mix(vec3(.56,.81,.695),vec3(.095,.582,.56),smoothstep(-.3,23.,q));
    base=mix(base,vec3(.035,.316,.48),smoothstep(12.,125.,q));
    vec3 c=mix(base,pow(cloud/(cloud+.42),vec3(.50)),fresnel*.52);
    c+=vec3(.12,.18,.16)*ripples+.051*cos(phase);
    float spark=pow(clamp(dot(ray,normalize(vec3(-.43,.77,.49))),0.,1.),120.);
    c+=spark*1.23;
    vec3 foam=vec3(.94,.98,.965)+fine.x*1.52;
    c=mix(c,foam,clamp(white*(.94+norm.y*2.8),0.,1.));
    c=mix(c,vec3(.445,.616,.704),smoothstep(105.,700.,range));
    vec2 rel=p-truckPos.xy;
    vec2 heading=vec2(sin(truckPos.z),cos(truckPos.z));
    vec2 local=vec2(dot(rel,vec2(heading.y,-heading.x)),dot(rel,heading));
    float wakeAmt=smoothstep(.3,8.5,abs(truckPos.w));
    float along=local.y*sign(truckPos.w);
    float wakeX=abs(local.x)-(.89+.26*(along+1.5));
    float wake=(1.-smoothstep(.11,.82+along*.05,abs(wakeX+norm.y*1.3+fine.x*.46)))*smoothstep(-2.,-.45,along)*(1.-smoothstep(1.5,9.,along));
    float froth=clamp(.53+fine.y*2.1+norm.x*1.18,0.,1.)*wakeAmt*wake;
    float submerged=1.-smoothstep(.63,1.31,length(local/vec2(1.43,2.82)));
    c=mix(c,foam,froth);
    c*=1.-submerged*.63;
    gl_FragColor=vec4(c,max(smoothstep(-.32,3.5,line)*.86+.14,clamp(white,.0,.94)));
   }`,
   transparent:true,depthWrite:false,side:T.FrontSide
 })
 let waterPlane=new T.PlaneGeometry(1,1,95,294).rotateX(-Math.PI/2)
 let wp=waterPlane.attributes.position
 for(let i=0;i<wp.count;i++){
   let s=.5+wp.getX(i),z=2*wp.getZ(i)
   let xx=69+101*s+950*s**10,zz=415*z+Math.pow(z,17)*820;wp.setXYZ(i,xx,Math.max(-1.13,ground(xx,zz)+.049),zz)
 }
 const water=new T.Mesh(waterPlane,waves)
 water.renderOrder=3;scene.add(water)
 // A thin fill avoids transparent gaps at the far horizon.
 const deep=new T.Mesh(new T.PlaneGeometry(1080,2400).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x38788d,fog:false}))
 deep.position.set(627,-1.67,0);scene.add(deep)
 const asphaltMat=new T.MeshPhongMaterial({map:asphalt,bumpMap:asphalt,bumpScale:.017,specular:0x2a2929,shininess:5})
 asphaltMat.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 roadXY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroadXY=position.xz;')
   s.fragmentShader='varying vec2 roadXY;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     vec2 grid=abs(mod(roadXY+45.,90.)-45.);
     float u=min(grid.x,grid.y),x=roadXY.x,z=roadXY.y;
     float inside=smoothstep(7.,13.,max(grid.x,grid.y));
     float streak=.79+.033*sin(x*.41+z*.17)+.027*sin(z*.6-x*.71)+.036*sin(x*.1-z*.34);
     float wear=sin(u*1.43);
     streak+=inside*(.086*cos(u*2.95-.2)+.014*sin(12.*u)-.24*smoothstep(7.3,9.,u));
     vec3 rough=texture2D(map,vMapUv).rgb;
     float grain=texture2D(map,vMapUv*.237).g;
     diffuseColor.rgb*=rough*(streak+grain*1.32)*vec3(3.35,3.28,3.14);
   `)
 }
 const roadGeo=new T.PlaneGeometry(393,774).rotateX(-Math.PI/2).translate(-187.5,0,0)
 asphalt.repeat.set(393/4.75,774/4.75)
 const road=new T.Mesh(roadGeo,asphaltMat);road.receiveShadow=true;scene.add(road)
 return function update(t,cam){
   sky.position.copy(cam.position);waves.uniforms.truckPos.value.set(car.x,car.z,car.yaw,car.v);waves.uniforms.t.value=t;shallow.material.uniforms.t.value=t
 }
}
// Tread imprints and spray. Both wheels share one continuous strip buffer.
function createBeachFX(scene){
 const count=1152,T=THREE,tex=document.createElement('canvas')
 tex.width=128;tex.height=256
 const g=tex.getContext('2d')
 let grad=g.createLinearGradient(0,0,128,0)
 for(let [p,c] of [[0,'#fff2c600'],[.12,'#f9f2d559'],[.18,'#4d321bac'],[.22,'#7b572388'],[.58,'#89653369'],[.83,'#5f4028b6'],[.9,'#ffedc444'],[1,'#fff2c600']])grad.addColorStop(p,c)
 g.fillStyle=grad;g.fillRect(0,0,128,256)
 for(let i=-1;i<=7;i++)for(let k of [0,1]){
  let a=27+k*72,b=30+i*32
  g.beginPath();g.moveTo(a,b);g.lineTo(66,b-14);g.lineWidth=10;g.strokeStyle='#35251354';g.stroke()
  g.beginPath();g.moveTo(a,b+4);g.lineTo(66,b-10);g.lineWidth=3;g.strokeStyle='#ffecbb8b';g.stroke()
 }
 const t=new T.CanvasTexture(tex);t.colorSpace=T.SRGBColorSpace;t.wrapT=T.RepeatWrapping;t.anisotropy=4
 const geom=new T.BufferGeometry()
 let p=new T.BufferAttribute(new Float32Array(count*12),3),uv=new T.BufferAttribute(new Float32Array(count*8),2)
 const index=[]
 for(let i=0;i<count;i++){let j=i*4;index.push(j,j+1,j+2,j+2,j+1,j+3)}
 geom.setIndex(index);geom.setAttribute('position',p);geom.setAttribute('uv',uv)
 const track=new T.Mesh(geom,new T.MeshBasicMaterial({map:t,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
 track.frustumCulled=false;scene.add(track)
 let prev=null,idx=0,length=0
 function record(c){
  let speed=Math.abs(c.v)
  if(c.x<18||c.x>coastX(c.z)-.3){prev=null;return}
  let pts=[]
  for(let s of [-1,1])for(let o of [-.2,.2]){
   let x=c.x+sin(c.yaw)*1.55+cos(c.yaw)*(s*.88+o),z=c.z+cos(c.yaw)*1.55-sin(c.yaw)*(s*.88+o)
   pts.push([x,ground(x,z)+.029,z])
  }
  if(prev){
   let d=Math.hypot(prev[0][0]-pts[0][0],prev[0][2]-pts[0][2])
   if(d<.20)return
   if(d<8&&speed>.01){
    for(let j=0;j<4;j+=2){
     let n=idx*4;idx=(idx+1)%count
     p.setXYZ(n,...prev[j]);p.setXYZ(n+1,...prev[j+1]);p.setXYZ(n+2,...pts[j]);p.setXYZ(n+3,...pts[j+1])
     uv.setXY(n,0,length);uv.setXY(n+1,1,length);uv.setXY(n+2,0,length+d/1.13);uv.setXY(n+3,1,length+d/1.13)
    }
    length+=d/1.13;p.needsUpdate=uv.needsUpdate=true
   }
  }
  prev=pts
 }
 // A single point cloud draws all foam droplets and the soft dust kicked up behind the tyres.
 const max=540,pg=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(max*3),3)
 const params=new T.BufferAttribute(new Float32Array(max*3),3)
 pg.setAttribute('position',pos);pg.setAttribute('param',params)
 const particles=new T.Points(pg,new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{scale:{value:1}},
  vertexShader:`attribute vec3 param;uniform float scale;varying vec3 data;
  void main(){data=param;vec4 v=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*v;gl_PointSize=clamp(param.x*scale/max(1.,-v.z),1.,150.);}`,
  fragmentShader:`varying vec3 data;
  void main(){
   vec2 q=gl_PointCoord*2.-1.;
   float r=dot(q,q);
   float alpha=data.y*pow(max(0.,1.-r),data.z>1.5?1.:2.1);
   gl_FragColor=vec4(data.z>.5?vec3(.97,1.,.997):vec3(.94,.86,.68),alpha);
  }`
 }))
 particles.renderOrder=5;particles.frustumCulled=false;scene.add(particles)
 let cur=0,slots=Array.from({length:max},()=>({life:0}))
 function update(c,dt){
   const speed=Math.abs(c.v),wet=c.x-coastX(c.z),spray=wet>-.19
   record(c)
   let pumping=c.x>17.6&&speed>1.1
   if(pumping){
    let a=sin(c.yaw),b=cos(c.yaw),r=Math.random
    let qty=Math.ceil(Math.min(dt,.05)*Math.min(1,speed*.125)*(spray?294:50))
    for(let side of [-1,1])for(let i=0;i<qty;i++){
     let n=cur;cur=(cur+1)%max
     let f=spray&&r()<.45?-1.62:1.61
     let x=c.x+a*f+b*side*.977,z=c.z+b*f-a*side*.977,drop=spray&&r()<.81
     pos.setXYZ(n,x,Math.max(ground(x,z)+.17,-1.03),z)
     const spread=(r()+.4)*side*(spray?3.2:.83),w=c.v*.062
     let ttl=(.28+r()*.42)*(spray?1:1.22)
     slots[n]={life:ttl,ttl,vx:spread*b+a*w,vz:-spread*a+b*w,vy:(spray?2.9:.86)*(.32+r()),gravity:spray?-8.7:-.35,
       size:drop?.015+r()*.085:spray?.20+r()*.35:.31+r()*.53,type:drop?2:spray?1:0,opacity:drop?.89:spray?.53:.24}
    }
   }
   let show=false
   for(let i=0;i<max;i++){
     const d=slots[i]
     if(d.life<=0)continue
     show=true;d.life-=dt;d.vy+=d.gravity*dt
     pos.setXYZ(i,pos.getX(i)+d.vx*dt,pos.getY(i)+d.vy*dt,pos.getZ(i)+d.vz*dt)
     let u=Math.max(0,d.life/d.ttl)
     params.setXYZ(i,d.size*(d.type===2?1:2.34-1.47*u),u*d.opacity,d.type)
   }
   particles.visible=show;pos.needsUpdate=params.needsUpdate=true
   particles.material.uniforms.scale.value=renderer.domElement.height*.92
 }
 return {update,reset(){idx=length=0;prev=null;p.array.fill(0);params.array.fill(0);p.needsUpdate=true;particles.visible=false;for(let s of slots)s.life=0}}
}
