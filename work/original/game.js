const T=THREE, PI=Math.PI, TAU=2*PI, sin=Math.sin,cos=Math.cos,atan2=Math.atan2,abs=Math.abs,hypot=Math.hypot
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),approach=(x,y,s)=>x+(y-x)*(1-Math.exp(-s)),diff=(x,y)=>atan2(sin(x-y),cos(x-y))
const scene=new T.Scene()
scene.background=new T.Color(0xff9b95)
scene.fog=new T.FogExp2(0xffa99c,.0042)
const camera=new T.PerspectiveCamera(53,1,.18,1550)
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
const sun=new T.DirectionalLight(0xffdeae,2.14)
const hemi=new T.HemisphereLight(0xffecff,0xf3acb4,1.8)
scene.add(sun,hemi,sun.target)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-57,right:57,top:57,bottom:-57,near:1,far:264})
sun.shadow.normalBias=.037;sun.shadow.bias=-.00018
function updateLight(x,z){
 if(hypot(x-sun.target.position.x,z-sun.target.position.z)>13){
  sun.position.set(x+61,69,z-86);sun.target.position.set(x,0,z)
  renderer.shadowMap.needsUpdate=true
 }
}
const city=buildCity(scene), scenery=createScenery(scene,city);let player=createCar(0xff244c,true)
scene.add(player)
let resolution=1
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2400000/(innerWidth*innerHeight)))*resolution)
 renderer.setSize(innerWidth,innerHeight,false)
}
addEventListener('resize',resize)
resize()
function cover(t){
 const tall=camera.aspect<=1;camera.fov=Math.max(46,2*Math.atan((tall?.525:.728)/camera.aspect)*180/PI)
 camera.updateProjectionMatrix()
 camera.position.set(3.55+sin(t*.23)*(tall?.28:.55),1.82,226.28)
 camera.rotation.order='YXZ';camera.rotation.set(tall?-.033:-.078,tall?.038:.211,0)
 player.position.set(3.63,0,219);player.rotation.y=.84
}
const audio=createAudio(),key=new Set(),storeName='palmRush.1'
let preferences={}
try{preferences=JSON.parse(localStorage.getItem(storeName)||'{}')||{}}catch{}
function save(){try{localStorage.setItem(storeName,JSON.stringify(preferences))}catch{}}
const startPos=[3.63,219]
const gates=[[2,135],[0,-90],[-180,-90],[-180,-270],[-360,-270],[-360,0],[-90,0],[-90,180],[-270,180],[-270,360],[0,360],[2,166]]
const pickups=[[3,149],[-90,-195],[-240,-360],[-357,-156],[-178,-43],[-297,90],[-360,308],[-152,360],[-90,262],[0,333]]
const palette=[['绯红',0xff244c],['薄荷绿',0x13efcf],['日落黄',0xffad12],['电光紫',0xa866ff],['珍珠白',0xfff3eb]]
let mode='menu',state='menu',panel='',elapsed=0,clockTime=0,level=0,score=0,maxSpeed=0,run=false,car,combo=0,shake=0,flare=0,noticeEnd=0,driftEnd=0,invuln=0,farView=false
const left=()=>key.has('KeyA')||key.has('ArrowLeft'),right=()=>key.has('KeyD')||key.has('ArrowRight'),up=()=>key.has('KeyW')||key.has('ArrowUp'),down=()=>key.has('KeyS')||key.has('ArrowDown')
const fmt=n=>String(n).padStart(2,'0')
function timeStr(t,decimal=false){return fmt(Math.floor(t/60))+':'+fmt(Math.floor(t)%60)+(decimal?'.'+fmt(Math.floor(t*100)%100):'')}
function label(id,str){if($(id).textContent!==str)$(id).textContent=str}
function notify(message,duration=1.45){$('toast').hidden=false;label('toast',message);noticeEnd=elapsed+duration}
function flash(color,power){$('flash').style.setProperty('--flare',color);flare=power}
function safeUnlock(){try{audio.unlock()}catch{}}
const cars=[player]
function setPaint(i){
 if(!palette[i])i=0
 scene.remove(player)
 player=cars[i]||(cars[i]=createCar(palette[i][1],true))
 player.traverse(o=>o.castShadow=false)
 scene.add(player)
 Array.from($('paint').querySelectorAll('button')).forEach((b,j)=>{b.classList.toggle('chosen',i===j);b.setAttribute('aria-pressed',i===j)})
 preferences.color=i
}
palette.forEach(([name,c],i)=>{
 const b=document.createElement('button');b.className='swatch';b.style.background='#'+c.toString(16).padStart(6,'0');b.title=name;b.setAttribute('aria-label',name)
 b.onclick=()=>{setPaint(i);save();safeUnlock();audio.cue('select')}
 $('paint').appendChild(b)
})
setPaint(preferences.color||0)
function mix(){
 audio.setMuted(!!preferences.muted);audio.setRadio(!preferences.noRadio)
 $('soundUse').setAttribute('href',preferences.muted?'#mute':'#sound')
 $('soundBtn').setAttribute('aria-pressed',!preferences.muted)
 $('radioBtn').setAttribute('aria-pressed',!preferences.noRadio)
 $('radioBtn').classList.toggle('off',!!(preferences.noRadio||preferences.muted))
 $('radioBtn').classList.toggle('onair',!preferences.noRadio&&!preferences.muted&&state==='drive')
}
mix()
function toggleRadio(){preferences.noRadio=!preferences.noRadio;safeUnlock();mix();save();if(state==='drive')notify(preferences.noRadio?'电台已关闭':'WAVE 98.6   ·   Late Tide')}
function toggleSound(){preferences.muted=!preferences.muted;safeUnlock();mix();save();audio.cue('select')}
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
$('radioBtn').onclick=toggleRadio;$('soundBtn').onclick=toggleSound;$('fullBtn').onclick=fullscreen
if(!document.fullscreenEnabled)$('fullBtn').hidden=true
// Street traffic follows offset loops in the right lane.
const traffic=[]
const paintList=[0xffdfa0,0xe3eeff,0x4791cc,0x484069,0xff794b,0x31b0b1,0xc97598,0x528d9e,0xedacc2]
function lane(x1,z1,x2,z2,reverse,n,base,speed,offset){
 let d=reverse?2.55:-2.55
 let nodes=[[x1+d,z1+d],[x2-d,z1+d],[x2-d,z2-d],[x1+d,z2-d]]
 if(!reverse)nodes.reverse()
 let points=nodes.map(([x,z])=>new T.Vector3(x,0,z)),path=new T.CurvePath()
 for(let i=0;i<4;i++){
  let a=points[i],b=points[(i+1)%4],c=points[(i+2)%4]
  let len=a.distanceTo(b),v=b.distanceTo(c)
  let f=a.clone().lerp(b,7/len),l=b.clone().lerp(a,7/len),r=b.clone().lerp(c,7/v)
  path.add(new T.LineCurve3(f,l));path.add(new T.QuadraticBezierCurve3(l,b,r))
 }
 let dist=path.getLength()
 for(let i=0;i<n;i++){
  const ai=createCar(paintList[(traffic.length*5)%paintList.length],false,traffic.length%3)
  ai.traverse(o=>o.castShadow=false);scene.add(ai)
  traffic.push({path,dist,m:ai,base:(base+dist*i/n+offset)%dist,spd:speed,stop:0,at:0})
 }
}
lane(-360,-360,0,360,true,7,54,13.6,20)
lane(-360,-360,0,360,false,6,163,11,0)
lane(-270,-180,0,180,true,4,122,12.3,0)
lane(-180,-270,-90,270,false,5,43,10.9,0)
lane(-360,-90,-90,90,true,4,92,10.3,0)
lane(-270,0,-90,360,false,4,10,12.7,0)
function moveTraffic(dt){
 for(let a of traffic){
  a.stop=Math.max(0,a.stop-dt)
  if(!a.stop&&run)a.at=(a.at+dt*a.spd)%a.dist
  let u=a.at/a.dist,p=a.path.getPoint(u),f=a.path.getPoint((u+.48/a.dist)%1)
  a.m.position.copy(p)
  a.m.rotation.y=atan2(p.x-f.x,p.z-f.z)
  a.m.visible=mode!=='menu'&&hypot(car.x-p.x,car.z-p.z)<215
 }
}
function resetTraffic(){
 for(let a of traffic){
  a.at=a.base;a.stop=0
  let p=a.path.getPoint(a.at/a.dist)
  if(p.x>0&&p.z>60&&p.z<240)a.at=(a.at+141)%a.dist
 }
}
function basic(color,extra={}){return new T.MeshBasicMaterial({color,...extra})}
function makeMesh(parent,g,m,x=0,y=0,z=0){let a=new T.Mesh(g,m);parent.add(a);a.position.set(x,y,z);return a}
// Each checkpoint has a translucent wave, side beacons and a floating turn sign.
const marker=new T.Group(),beacon=new T.Group()
scene.add(marker);marker.add(beacon)
const gateColor=0x55ffdf
const ring=makeMesh(marker,new T.RingGeometry(9.62,10.04,80),basic(gateColor,{side:T.DoubleSide}),0,.078,0)
ring.rotation.x=-PI/2
const wall=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{u:{value:0}},vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 coord;uniform float u;void main(){float f=pow(1.-coord.y,4.)*(.56+.085*sin(u*3.+coord.y*18.));gl_FragColor=vec4(.18,1.,.85,f);}`})
makeMesh(marker,new T.CylinderGeometry(10,10,4.8,60,1,true),wall,0,2.4,0)
const ring2=makeMesh(marker,new T.RingGeometry(9.21,9.32,76),basic(0xe5fff1,{side:T.DoubleSide}),0,.084,0)
ring2.rotation.x=-PI/2
const badge=document.createElement('canvas');badge.width=badge.height=256
const badgeTex=new T.CanvasTexture(badge);badgeTex.colorSpace=T.SRGBColorSpace
makeMesh(beacon,new T.PlaneGeometry(5.1,5.1),basic(0xffffff,{map:badgeTex,transparent:true,depthWrite:false,fog:false}))
const arrows={straight:'M12 21V3M5 10L12 3L19 10',left:'M18 21V12Q18 9 15 9H3M9 3L3 9L9 15',right:'M6 21V12Q6 9 9 9H21M15 3L21 9L15 15',back:'M18 21V10A6 6 0 0 0 6 10V16M2 12L6 16L10 12',finish:'M5 22V3L20 5V14L5 12'}
const directions={straight:'直行',left:'左转',right:'右转',back:'掉头',finish:'终点'}
function getYaw(a,b){return atan2(a[0]-b[0],a[1]-b[1])}
function turnDir(a,b){let d=diff(b,a);return abs(d)>2.47?'back':d>.69?'left':d<-.69?'right':'straight'}
function nextTurn(){
 if(level===gates.length-1)return 'finish'
 return turnDir(getYaw(gates[level-1]||startPos,gates[level]),getYaw(gates[level],gates[level+1]))
}
function updateMarker(){
 marker.visible=mode==='race'&&level<gates.length
 if(!marker.visible)return
 let [x,z]=gates[level]
 marker.position.set(x,0,z)
 let b=badge.getContext('2d'),d=nextTurn()
 b.clearRect(0,0,256,256);b.save();b.translate(128,125);b.rotate(PI/4)
 b.fillStyle='#211332';b.strokeStyle='#66ffe3';b.lineWidth=10;b.lineJoin='round'
 b.beginPath();b.roundRect(-79,-79,158,158,19);b.fill();b.stroke();b.restore()
 b.save();b.translate(54,52);b.scale(6.15,6.15);b.strokeStyle=d==='finish'?'#ffe784':'#85ffed';b.lineJoin='round';b.lineCap='round';b.lineWidth=3.45;b.stroke(new Path2D(arrows[d]));b.restore();badgeTex.needsUpdate=true
}
const gems=pickups.map(([x,z])=>{
 const group=new T.Group();scene.add(group);group.position.set(x,0,z)
 let gem=makeMesh(group,new T.OctahedronGeometry(1.34),new T.MeshPhongMaterial({color:0xff267e,emissive:0xe4106d,shininess:20,flatShading:true}),0,2,0)
 const edges=new T.LineSegments(new T.EdgesGeometry(gem.geometry),new T.LineBasicMaterial({color:0xffefbb}));gem.add(edges)
 const base=makeMesh(group,new T.RingGeometry(3.38,3.57,60),basic(0xff4386),0,.054,0);base.rotation.x=-PI/2
 group.visible=false;return {group,gem,x,z}
})
let nearest=null
function gemCheck(){
 nearest=null;let dist=Infinity
 for(let a of gems)if(a.group.visible){
  let d=hypot(a.x-car.x,a.z-car.z)
  if(d<4.9){
   a.group.visible=false;level++;score+=500;car.fuel=1;audio.cue(level===gems.length?'win':'pickup')
   burst(a.x,1.6,a.z,0xff3288,26);flash('#ff65c1',.62);notify(level===gems.length?'钻石已全部收集！ 继续自由驾驶':'钻石  '+level+' / 10　·　氮气已充满',2)
   if(level===gems.length)preferences.collected=true,save()
  }else if(d<dist){dist=d;nearest=[a.x,a.z]}
 }
}
const dust=[],cubeFX=new T.BoxGeometry(1,1,1),smokeFX=new T.PlaneGeometry(1.9,1.9)
const mist=document.createElement('canvas');mist.width=mist.height=64
const plume=mist.getContext('2d'),plumeFill=plume.createRadialGradient(32,32,0,32,32,32)
plumeFill.addColorStop(0,'#fff');plumeFill.addColorStop(.42,'#ffefec92');plumeFill.addColorStop(1,'#ffffff00')
plume.fillStyle=plumeFill;plume.fillRect(0,0,64,64)
const mistTexture=new T.CanvasTexture(mist);mistTexture.colorSpace=T.SRGBColorSpace
for(let i=0;i<72;i++){let a=makeMesh(scene,cubeFX,basic(0xffffff,{transparent:true,depthWrite:false}));a.visible=false;dust.push(a)}
let dustIndex=0
function burst(x,y,z,color,count,smoke=false){
 for(let i=0;i<count;i++){
  const a=dust[dustIndex++%dust.length],r=Math.random,s=smoke?.19+r()*.25:.08+r()*.14
  a.visible=true;a.position.set(x,y,z);a.material.color.setHex(color);a.geometry=smoke?smokeFX:cubeFX;let m=smoke?mistTexture:null;if(m!==a.material.map){a.material.map=m;a.material.needsUpdate=true}
  a.rotation.set(r()*4,r()*4,r()*4);a.scale.set(s,s,s);a.userData={vx:(r()-.5)*(smoke?1:15),vy:r()*(smoke?1.5:9),vz:(r()-.5)*(smoke?1:15),life:smoke?.51:.86,smoke}
 }
}
let streaks=[],skidIndex=0
const skidGeom=new T.PlaneGeometry(.245,1).rotateX(-PI/2)
const skidMat=basic(0x251932,{transparent:true,opacity:.68,depthWrite:false})
for(let i=0;i<170;i++){let a=makeMesh(scene,skidGeom,skidMat);a.visible=false;streaks.push(a)}
function effects(dt){
 for(let a of dust)if(a.visible){
  let d=a.userData;d.life-=dt
  a.visible=d.life>0;a.material.opacity=clamp(d.life*(d.smoke?.91:2),0,1)
  a.position.x+=d.vx*dt;a.position.z+=d.vz*dt;a.position.y+=d.vy*dt
  a.rotation.x+=dt*3
  if(d.smoke){a.quaternion.copy(camera.quaternion);a.scale.multiplyScalar(1+dt*2.17)}
  else d.vy-=10*dt
 }
 if(!car.drift)return
 for(let s of [-1,1]){
  let a=streaks[skidIndex++%streaks.length],x=car.x+sin(car.yaw)*1.46+cos(car.yaw)*s*.87,z=car.z+cos(car.yaw)*1.46-sin(car.yaw)*s*.87
  a.visible=true;a.position.set(x,.058,z);a.rotation.y=car.course;a.scale.z=abs(car.v)*dt+.37
  if(Math.random()<dt*36)burst(x,.36,z,0xf7dddb,1,true)
 }
}
// Axis-aligned roads. Plan a short route back if a corner has been missed.
function nearGrid(n){return Math.round(n/90)*90}
function street(x,z){
 let gx=clamp(nearGrid(x),-360,0),gz=clamp(nearGrid(z),-360,360)
 return {gx,gz,dx:x-gx,dz:z-gz,vertical:abs(x-gx)<abs(z-gz)}
}
const pointDist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
function route(){
 let a=[car.x,car.z],b=gates[level],s=street(...a)
 if(!b)return [a]
 if(abs(a[0]-b[0])<15||abs(a[1]-b[1])<15)return [a,b]
 // The two off-centre gates sit midway along the coastal boulevard.
 if(abs(b[0])===2)b=[0,b[1]]
 let x=s.gx,z=s.gz
 if(s.vertical){
  let dir=Math.sign(b[1]-car.z)
  if((z-car.z)*dir<-7)z+=90*dir
 }else{
  let dir=Math.sign(b[0]-car.x)
  if((x-car.x)*dir<-7)x+=90*dir
 }
 let pts=[a,[clamp(x,-360,0),clamp(z,-360,360)]]
 if(s.vertical||abs(b[0])===0)pts.push([b[0],z])
 else pts.push([x,b[1]])
 pts.push(b)
 for(let j=pts.length-2;j>=1;j--)if(pointDist(pts[j],pts[j+1])<.3||pointDist(pts[0],pts[j])<4.7)pts.splice(j,1)
 return pts
}
function resetOnRoad(){
 let s=street(car.x,car.z),direction=car.yaw
 if(mode==='race'){
  let r=route()
  if(r.length>1)direction=getYaw(r[0],r[1])
 }
 direction=Math.round(direction/(PI/2))*PI/2
 let vertical=abs(cos(direction))>.5
 if(vertical&&abs(s.dx)>13||!vertical&&abs(s.dz)>13){
  vertical=s.vertical
  direction=vertical?(cos(car.yaw)>=0?0:PI):(sin(car.yaw)>0?PI/2:-PI/2)
 }
 if(vertical)car.x=s.gx+cos(direction)*2.6
 else car.z=s.gz-sin(direction)*2.6
 car.yaw=car.course=car.cam=direction
 car.v=car.turn=0;car.boost=car.drift=false;invuln=2;shake=0;car.fuel=Math.max(.3,car.fuel)
 notify('已回到道路',.9)
}
function crash(dmg){
 if(car.cool>0||dmg<2.5)return
 car.cool=.47;shake=Math.min(.36,dmg*.023);flash('#ff4d6d',.7)
 audio.cue('crash')
 burst(car.x-1.5*sin(car.yaw),.67,car.z-1.5*cos(car.yaw),0xffbd57,9)
}
function simulate(dt){
 let c=car,oldX=c.x,oldZ=c.z
 invuln=Math.max(0,invuln-dt);c.cool=Math.max(c.cool-dt,0)
 const input=Number(left())-Number(right()),throttle=up(),reverse=down(),hand=key.has('Space'),v=abs(c.v)
 if(!run&&(throttle||reverse)){run=true;notify(mode==='race'?'出发！  穿过青色光圈':'自由驾驶  ·  寻找粉色钻石',1.6)}
 if(run)elapsed+=dt
 let nitro=(key.has('ShiftLeft')||key.has('ShiftRight'))&&throttle&&!reverse&&!hand&&c.v>=0
 if(!nitro||c.fuel>.17)c.empty=false
 let boost=nitro&&!c.empty&&c.fuel>.001
 if(boost&&!c.boost){audio.cue('boost');flash('#32ecff',.61)}
 c.boost=boost
 let drift=hand&&v>7&&!!input
 c.turn=approach(c.turn,input,dt*(input?9.8:13))
 c.brake=hand||reverse&&c.v>=0||throttle&&c.v<0
 if(throttle&&!reverse){
  c.v+=dt*(c.v<0?30:boost?23.5:13.7-Math.min(11,v*.224))
 }else if(reverse){
  c.v-=dt*(c.v>0?29:8.1)
 }else c.v=Math.sign(c.v)*Math.max(0,v-dt*(3.35+v*.066))
 if(!boost&&c.v>42)c.v=Math.max(42,c.v-13*dt)
 c.v=clamp(c.v,-12,62)
 if(hand)c.v=Math.sign(c.v)*Math.max(0,abs(c.v)-(drift?19:25)*dt)
 c.fuel=clamp(c.fuel+(boost?-.292:drift?.28:.039)*dt,0,1)
 if(c.fuel<=.001)c.empty=true
 c.drift=drift
 let rate=drift?2.68:clamp(2.33-v*.033,1.02,2.19)
 c.yaw+=c.turn*rate*dt*clamp(c.v/6.5,-1,1)
 let straight=Math.round(c.yaw/(PI/2))*PI/2
 if(!input&&!hand&&v>3&&abs(straight-c.yaw)<.17)c.yaw=approach(c.yaw,straight,dt*6.5)
 c.course+=diff(c.yaw,c.course)*(1-Math.exp(-dt*(hand&&v>6?4.7:16.2)))
 c.x-=sin(c.course)*c.v*dt;c.z-=cos(c.course)*c.v*dt
 if(drift){
  combo+=dt*abs(c.v)*2.2;driftEnd=elapsed+.46
 }else if(elapsed>=driftEnd&&combo>0){score+=Math.floor(combo);combo=0}
 let s=street(c.x,c.z),inset=9.42
 // Project glancing impacts along the kerb so the car can keep moving.
 let hitX=0,hitZ=0
 if(abs(s.dx)>inset&&abs(s.dz)>inset){
  if(s.vertical)hitX=Math.sign(s.dx)
  else hitZ=Math.sign(s.dz)
 }
 if(c.x<-369.4||c.x>9.4)hitX=Math.sign(c.x)
 if(abs(c.z)>369.4)hitZ=Math.sign(c.z)
 if(hitX||hitZ){
  if(hitX)c.x=s.gx+hitX*inset
  if(hitZ)c.z=s.gz+hitZ*inset
  let normal=hitX*sin(c.course)+hitZ*cos(c.course),impact=Math.max(0,-normal*c.v)
  crash(impact)
  if(impact>0){
   if(impact>v*.94&&v>5){
    c.v=-c.v*.21;c.x-=hitX*.25;c.z-=hitZ*.25
   }else c.v*=1-.48*abs(normal)
   let tangent=hitX?(cos(c.yaw)>0?0:PI):(sin(c.yaw)>0?PI/2:-PI/2)
   c.yaw+=diff(tangent,c.yaw)*clamp(impact*.015+dt*5,.04,.55)
   c.course=c.yaw
  }
 }
 if(run&&!invuln)for(let a of traffic){
  if(!a.m.visible)continue
  let p=a.m.position,dx=c.x-p.x,dz=c.z-p.z
  if(abs(dx)>4.6||abs(dz)>4.6)continue
  let collision=false
  for(let f of [-1.12,1.12])for(let k of [-1.03,1.03]){
   let u=dx+sin(c.yaw)*f-sin(a.m.rotation.y)*k,w=dz+cos(c.yaw)*f-cos(a.m.rotation.y)*k
   if(u*u+w*w<3.67)collision=true
  }
  if(collision){
   let relative=abs(c.v-a.spd*cos(a.m.rotation.y-c.yaw))
   crash(Math.max(relative,3));a.stop=.28;c.v*=.49
   let side=dx*cos(c.yaw)-dz*sin(c.yaw)>=0?1:-1
   c.x=clamp(oldX+cos(c.yaw)*side*.56,-369,9);c.z=clamp(oldZ-sin(c.yaw)*side*.56,-369,369)
   invuln=1.12;break
  }
 }
 maxSpeed=Math.max(maxSpeed,Math.round(abs(c.v)*3.6))
 if(mode==='race'){
  const [x,z]=gates[level]
  if(hypot(x-c.x,z-c.z)<10.74){
   let refill=Math.round(100*Math.min(.23,1-c.fuel));level++;score+=250;c.fuel=Math.min(1,c.fuel+.23)
   burst(c.x,1,c.z,0x51ffd2,22);flash('#3dffe1',.55)
   if(level===gates.length){endRace(true);return}
   updateMarker();audio.cue('gate');notify('检查点  '+fmt(level)+' / 12'+(refill>0?'　·　氮气 +'+refill+'%':''),1.15)
  }
  if(elapsed>=150)endRace(false)
 }else gemCheck()
}
function chase(dt){
 const c=car,v=abs(c.v),hSpeed=Math.min(1,v/50)
 c.cam+=diff(c.yaw,c.cam)*(1-Math.exp(-dt*(c.drift?5.05:8.35)))
 let target=(farView?65:58)+hSpeed*7+(c.boost?6:0)+clamp((1.28-camera.aspect)*21,0,25)
 camera.fov=approach(camera.fov,target,dt*6);camera.updateProjectionMatrix()
 let yaw=c.cam,h=farView?5.3:3.03,d=(farView?10.82:7.65)+hSpeed*.83
 let x=c.x+sin(yaw)*d,z=c.z+cos(yaw)*d
 // Lift and shorten the chase rig near a building, looking down over the car.
 let s=street(x,z)
 if(Math.min(abs(s.dx),abs(s.dz))>11.4){
  let factor=clamp((Math.min(abs(s.dx),abs(s.dz))-11.4)/d,0,.55)
  d*=1-factor;h+=factor*2.4
 }
 let shakeX=(Math.random()-.5)*shake,shakeY=(Math.random()-.5)*shake
 camera.position.set(c.x+sin(yaw)*d+shakeX,h+shakeY,c.z+cos(yaw)*d)
 camera.rotation.order='YXZ'
 camera.rotation.set(-Math.atan2(h-.73,d)+(farView?.213:.168),yaw,-c.turn*(c.drift?.035:.009)*hSpeed)
 shake=approach(shake,0,dt*9)
 player.position.set(c.x,0,c.z);player.rotation.y=c.yaw
 player.userData.update(dt,c.v,c.turn,c.brake,c.boost,clockTime)
}
function visuals(t,dt){
 if(marker.visible){
  const dist=hypot(car.x-marker.position.x,car.z-marker.position.z)
  wall.uniforms.u.value=t
  beacon.position.y=5.1+.28*sin(t*2.72)+clamp((dist-50)*.034,0,4)
  beacon.quaternion.copy(camera.quaternion);beacon.scale.setScalar(clamp(dist/63,.57,2.17))
 }
 if(mode==='free')for(let a of gems)if(a.group.visible){a.gem.rotation.y=t*1.7;a.gem.position.y=2+sin(t*2.7+a.x)*.28}
 if(mode!=='menu')effects(dt)
 scenery.update(t,camera);city.update(t);updateLight(player.position.x,player.position.z)
}
function drawMap(full=false){
 const map=full?$('chart'):$('map'),ctx=map.getContext('2d'),size=map.width,mid=size/2,k=full?1.015:1.93
 const c=car,focus=full?[-174,0]:[c.x,c.z],p=full?0:c.yaw
 ctx.fillStyle='#19203a';ctx.fillRect(0,0,size,size)
 ctx.save();ctx.translate(mid,mid);ctx.rotate(p);ctx.scale(k,k);ctx.translate(-focus[0],-focus[1])
 let rect=(x,z,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,z,w,h)}
 rect(13,-1500,1100,3000,'#1a5a76');rect(13,-1500,28,3000,'#85657b');rect(11,70,68,14,'#694f70')
 rect(-371,-371,382,742,'#5b5872')
 for(let x=-360;x<0;x+=90)for(let z=-360;z<360;z+=90){
  rect(x+9,z+9,72,72,'#26223f')
  for(let dx of [14,48])for(let dz of [14,48])rect(x+dx,z+dz,28,28,'#39334f')
 }
 ctx.beginPath();ctx.strokeStyle='#817294';ctx.lineWidth=full?2:1.15
 for(let x=-360;x<=0;x+=90){ctx.moveTo(x,-370);ctx.lineTo(x,370)}
 for(let z=-360;z<=360;z+=90){ctx.moveTo(-370,z);ctx.lineTo(10,z)}
 ctx.stroke()
 const dot=(x,z,r,tint,stroke='#261532',line=2.2)=>{ctx.beginPath();ctx.arc(x,z,r,0,TAU);ctx.fillStyle=tint;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}
 let target=null
 if(mode==='race'&&level<gates.length){
  let path=[...route(),...gates.slice(level+1)]
  target=gates[level]
  ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath()
  for(let i=0;i<path.length;i++){let [x,z]=path[i];if(!i)ctx.moveTo(x,z);else ctx.lineTo(x,z)}
  ctx.strokeStyle='#176365';ctx.lineWidth=full?9:6.5;ctx.stroke();ctx.strokeStyle='#5affe1';ctx.lineWidth=full?5:3.8;ctx.stroke()
  for(let i=level+1;i<gates.length;i++)dot(...gates[i],full?6.6:4.7,i===gates.length-1?'#ff477d':'#44decf')
  dot(...target,full?13:9.5,'#ffd453','#190d2b',2.2)
  dot(...target,full?7:4.7,'#291333','#fff8ad',1.4)
 }else if(mode==='free'){
  target=nearest
  for(let a of gems)if(a.group.visible){
   ctx.save();ctx.translate(a.x,a.z);ctx.rotate(PI/4)
   let r=full?11:6;rect(-r,-r,r*2,r*2,'#fff4cb');rect(-r+2,-r+2,r*2-4,r*2-4,'#ff237b');ctx.restore()
  }
 }
 if(!full){
  for(let a of traffic)if(a.m.visible){let p=a.m.position;dot(p.x,p.z,2.55,'#e7ccef','#462746',.8)}
  if(target){
   let d=pointDist(target,focus)
   if(d>94)dot(focus[0]+(target[0]-focus[0])*93/d,focus[1]+(target[1]-focus[1])*93/d,8,mode==='race'?'#ffd453':'#ff4388','#fff6d5',1.6)
  }
 }
 ctx.translate(c.x,c.z);ctx.rotate(-c.yaw);ctx.scale(full?1.28:1,full?1.28:1)
 ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(11,10);ctx.lineTo(0,6);ctx.lineTo(-11,10);ctx.closePath()
 ctx.strokeStyle='#190d33';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#fff';ctx.fill()
 ctx.restore()
 if(full){
  ctx.fillStyle='#a8d9ea88';ctx.textAlign='center';ctx.font='italic 36px Dash';ctx.fillText('PALM BAY',719,423)
  ctx.fillStyle='#b7a2c0';ctx.fillText('WEST END',124,423)
  ctx.font='700 22px sans-serif';ctx.fillStyle='#fff'
  ctx.fillText('北 ↑',760,63);ctx.fillStyle=mode==='race'?'#ffdf74':'#ff79a3'
  ctx.fillText(mode==='race'?'◎ 下一检查点':'◆ 剩余钻石',123,792)
 }else{
  let x=mid+sin(p)*216,z=mid-cos(p)*216
  dot(x,z,20,'#1b102f','#ffffff77',2)
  ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 25px Arial';ctx.fillText('N',x,z+9)
 }
}
let lastMap=-1
function hud(){
 let race=mode==='race',c=car
 label('speed',String(Math.round(abs(c.v)*3.6)).padStart(3,'0'));label('gear',c.v<-.1?'R':c.v>.2?'D':'N')
 $('nitro').style.transform='scaleX('+c.fuel+')'
 label('reached',fmt(level));label('area',c.x>-45?'落日海滨':c.z>225?'南港码头':c.z<-202?'北湾大道':c.x<-224?'西城街区':'棕榈市中心')
 if(race){label('timer',timeStr(Math.max(0,Math.ceil(150-elapsed))));$('timer').classList.toggle('critical',elapsed>=130)}
 $('tips').style.opacity=elapsed>9?'0':'1'
 if(elapsed>noticeEnd)$('toast').hidden=true
 $('drift').hidden=combo<1
 if(combo>0)label('drift','漂移  +'+Math.floor(combo))
 if(clockTime-lastMap<.05)return
 lastMap=clockTime
 drawMap()
 const path=race?route():nearest?[[c.x,c.z],nearest]:[]
 $('nav').hidden=path.length<2
 if(path.length<2)return
 let dist=pointDist(path[0],path[1])
 let angle=getYaw(path[0],path[1]),offset=diff(angle,c.yaw),dir,nowTurn=false
 if(race){
  dir=path.length>2?turnDir(angle,getYaw(path[1],path[2])):nextTurn()
  if(abs(offset)>.85&&dist>15){dir=turnDir(c.yaw,angle);nowTurn=true}
  label('navLabel',nowTurn?'':dir==='left'||dir==='right'?dist<50&&abs(c.v)>24?'减速'+directions[dir]:'路口'+directions[dir]:directions[dir])
 }else{
  dir=turnDir(c.yaw,angle);label('navLabel','最近钻石')
 }
 label('meters',nowTurn?'请'+directions[dir]:Math.round(dist));$('meters').style.font=nowTurn?'bold 1.1rem sans-serif':'';$('distUnit').hidden=nowTurn
 $('nav').style.color=race?((dist<50||nowTurn)&&dir!=='straight'?'#ffdc74':'#74ffe6'):'#ff78af'
 $('direction').setAttribute('d',arrows[dir])
}
function clearInput(){key.clear();document.querySelectorAll('#touch .down').forEach(a=>a.classList.remove('down'))}
function reset(){
 clearInput();run=false;elapsed=level=score=maxSpeed=shake=flare=combo=driftEnd=0;lastMap=-1;invuln=1.5
 car={x:startPos[0],z:startPos[1],yaw:0,course:0,v:0,turn:0,cam:0,brake:false,boost:false,fuel:1,drift:false,empty:false,cool:0}
 $('toast').hidden=true;$('flash').style.opacity=0
 resetTraffic();moveTraffic(0)
 for(let a of dust)a.visible=false
 for(let a of streaks)a.visible=false
 for(let a of gems)a.group.visible=mode==='free'
 if(mode==='free')gemCheck()
 updateMarker()
}
function ui(){
 $('veil').hidden=!panel
 $('menu').hidden=mode!=='menu'
 $('hud').hidden=mode==='menu'||!!panel
 $('pauseBtn').hidden=state!=='drive'
 $('tools').hidden=!!panel
 $('tools').style.display=panel?'none':''
 mix()
}
function start(m){
 safeUnlock();mode=m;state='drive';panel='';reset()
 let race=m==='race'
 label('type',race?'检查点':'钻石');label('progTotal',race?' / 12':' / 10')
 $('taskIcon').setAttribute('href',race?'#flag':'#diamond')
 $('timer').hidden=!race
 ui();audio.cue('start')
 notify(matchMedia('(pointer:coarse)').matches?'按住油门出发':race?'按 W 出发  ·  150 秒限时挑战':'按 W 出发  ·  收集 10 枚钻石',2)
 camera.fov=farView?65:58;chase(.1);hud()
}
function backMenu(){
 mode='menu';state='menu';panel='';reset();ui()
 player.userData.update(.35,0,0,false,false,clockTime);cover(clockTime)
}
function resume(){
 safeUnlock();panel='';state='drive';ui();clearInput();previous=performance.now()
}
function chooseOption(title,fn,main=false){
 let b=document.createElement('button'),s=document.createElement('span')
 b.className='choice'+(main?' primary':'');s.textContent=title;b.appendChild(s);b.onclick=fn;$('options').appendChild(b)
}
function showPanel(name){
 clearInput()
 if(state==='drive')state='pause'
 panel=name;ui()
 $('options').replaceChildren()
 $('score').hidden=true;$('guide').hidden=name!=='guide';$('chart').hidden=name!=='map'
 if(name==='pause'){
  label('kicker',mode==='race'?'TIME TRIAL':'FREE DRIVE');label('heading','游戏暂停')
  chooseOption('继续驾驶',resume,true);if(matchMedia('(pointer:coarse)').matches)chooseOption('回到道路',()=>{resetOnRoad();resume()});chooseOption('重新开始',()=>start(mode));chooseOption('驾驶指南',()=>showPanel('guide'));chooseOption('返回主菜单',backMenu)
 }else if(name==='guide'){
  label('kicker','CONTROLS');label('heading','驾驶指南')
  chooseOption('返回',closePanel,true)
 }else if(name==='map'){
  label('kicker','PALM BAY');label('heading','城市地图');drawMap(true)
  chooseOption('继续驾驶',resume,true)
 }else{
  const success=name==='win'
  label('kicker',success?(preferences.best===elapsed?'NEW RECORD':'FINISH'):'TIME UP')
  label('heading',success?'冲线成功！':'时间到')
  let stats=success?[['用时',timeStr(elapsed,true)],['最佳纪录',timeStr(preferences.best,true)],['最高时速',maxSpeed+' KM/H']]:[['检查点',level+' / 12'],['最高时速',maxSpeed+' KM/H'],['漂移得分',Math.max(0,score-250*level)]]
  $('score').hidden=false;$('score').replaceChildren()
  for(let [name,val] of stats){
   let cell=document.createElement('div'),b=document.createElement('b')
   cell.textContent=name;b.textContent=val;cell.appendChild(b);$('score').appendChild(cell)
  }
  chooseOption('再跑一次',()=>start('race'),true);chooseOption('自由驾驶',()=>start('free'));chooseOption('返回主菜单',backMenu)
 }
}
function closePanel(){
 if(!panel)return
 if(panel==='guide'&&mode!=='menu')showPanel('pause')
 else if(mode==='menu'||state==='result')backMenu()
 else resume()
}
function endRace(win){
 if(win&&(!preferences.best||elapsed<preferences.best)){preferences.best=elapsed;save()}
 state='result';marker.visible=false;showPanel(win?'win':'fail');audio.cue(win?'win':'fail')
}
function pause(){if(state==='drive')showPanel('pause')}
function mapToggle(){if(panel==='map')resume();else if(state==='drive')showPanel('map')}
$('helpBtn').onclick=()=>showPanel('guide');$('mapBtn').onclick=mapToggle;$('pauseBtn').onclick=pause
$('raceBtn').onclick=()=>start('race');$('freeBtn').onclick=()=>start('free')
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 let k=e.code
 if((k==='Space'||k==='Enter')&&document.activeElement?.matches('button:focus-visible')&&(state==='menu'||panel))return
 if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','Enter'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(k==='KeyN')toggleSound()
 else if(k==='KeyV')toggleRadio()
 else if(k==='KeyF')fullscreen()
 else if(k==='Escape'||k==='KeyP'){if(panel)closePanel();else pause()}
 else if(k==='KeyM')mapToggle()
 else if(k==='KeyH'){if(panel==='guide')closePanel();else if(state!=='result')showPanel('guide')}
 else if(panel){if(k==='Enter')$('options').firstElementChild?.click()}
 else if(state==='menu'){
  if(k==='Enter'||k==='Space')start('race')
  else if(k==='ArrowRight'||k==='ArrowLeft'){setPaint((preferences.color+(k==='ArrowRight'?1:4))%5);save()}
 }else if(state==='drive'){
  if(k==='KeyR')resetOnRoad()
  else if(k==='KeyC'){farView=!farView;notify(farView?'远景视角':'追车视角',.85)}
  else key.add(k)
 }
})
document.addEventListener('keyup',e=>key.delete(e.code))
document.querySelectorAll('[data-key]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);key.add(b.dataset.key);b.classList.add('down')}
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{key.delete(b.dataset.key);b.classList.remove('down')}
 b.oncontextmenu=e=>e.preventDefault()
})
addEventListener('blur',()=>{clearInput();pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
let previous=performance.now(),lastFrame=0,slow=0,samples=0
function frame(now){
 let raw=(now-previous)/1000;previous=now
 const dt=clamp(raw,0,.125)
 if(panel){audio.update(dt,0,0,false,false,true);return}
 clockTime+=dt
 if(mode==='menu'){
  if(now-lastFrame<31)return
  lastFrame=now
  cover(clockTime)
 }else{
  moveTraffic(dt)
  let steps= Math.max(1,Math.ceil(dt*100))
  for(let i=0;i<steps&&state==='drive';i++)simulate(dt/steps)
  if(state==='drive'){chase(dt);hud()}
  flare=Math.max(0,flare-dt*1.91)
  $('flash').style.opacity=Math.max(flare,car.boost?.24:0)
 }
 audio.update(dt,car.v,car.turn,car.drift,car.boost,state!=='drive')
 visuals(clockTime,dt)
 renderer.render(scene,camera)
 if(state==='drive'&&raw>.004&&raw<.24){
  slow+=raw;samples++
  if(samples>=80){
   if(slow/samples>.034&&resolution>.68){resolution*=.82;resize()}
   slow=samples=0
  }
 }
}
function animate(now){frame(now);requestAnimationFrame(animate)}
backMenu()
frame(performance.now())
document.fonts.ready.then(()=>{$('loading').hidden=true})
requestAnimationFrame(animate)
