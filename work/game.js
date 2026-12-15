const T=THREE, PI=Math.PI, TAU=2*PI, sin=Math.sin,cos=Math.cos,atan2=Math.atan2,abs=Math.abs,hypot=Math.hypot
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),approach=(x,y,s)=>x+(y-x)*(1-Math.exp(-s)),diff=(x,y)=>atan2(sin(x-y),cos(x-y))
const scene=new T.Scene()
scene.background=new T.Color(0xcbd6df)
scene.fog=new T.FogExp2(0xc7d6df,.00284)
const camera=new T.PerspectiveCamera(53,1,.18,1550)
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
const sun=new T.DirectionalLight(0xfff2dd,3.40)
const hemi=new T.HemisphereLight(0xd6e6ff,0xe2d0b1,1.46)
scene.add(sun,hemi,sun.target)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-41,right:41,top:41,bottom:-41,near:1,far:264})
sun.shadow.normalBias=.017;sun.shadow.bias=-.000065
function updateLight(x,z){
 let d=hypot(x-sun.target.position.x,z-sun.target.position.z)
 if(d>.03||state==='drive'&&run){
  sun.position.set(x+55,67,z+42);sun.target.position.set(x,0,z)
  renderer.shadowMap.needsUpdate=true
 }
}
const weather=initCoast(scene,renderer),city=buildCity(scene),scenery=createScenery(scene,city),resort=buildResort(scene,ground)
const coastFX=createBeachFX(scene)
const obstacles=resort.boxes.concat(scenery.props.filter(p=>p.x>0).map(p=>({x:p.x,z:p.z,w:p.w||2*p.r,d:p.d||2*p.r})))
let player=createPickup(0xf3f3ef),truck=true,beachStart=true,photo=false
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
 let x=68,z=195,y=ground(x,z)
 camera.position.set(x+.32*sin(t*.19),y+2.08,z+(truck?8.47:7.5))
 camera.rotation.order='YXZ';camera.rotation.set(tall?-.038:-.095,tall?.042:.212,0)
 pose(x,z,.94)
}
function pose(x,z,a){
 const fwX=-sin(a),fwZ=-cos(a),sx=cos(a),sz=-sin(a)
 let y1=ground(x+1.59*fwX,z+1.59*fwZ),y2=ground(x-1.59*fwX,z-1.59*fwZ)
 let r1=ground(x+sx,z+sz),r2=ground(x-sx,z-sz)
 player.position.set(x,(y1+y2)*.5+.006,z)
 player.rotation.set(Math.atan((y1-y2)/3.18),a,Math.atan((r1-r2)*.5),'YXZ')
}
const audio=createAudio(),key=new Set(),storeName='palmRush.coast.1'
let preferences={}
try{preferences=JSON.parse(localStorage.getItem(storeName)||'{}')||{}}catch{}
function save(){try{localStorage.setItem(storeName,JSON.stringify(preferences))}catch{}}
const startPos=[3.63,219]
const gates=[[2,135],[0,-90],[-180,-90],[-180,-270],[-360,-270],[-360,0],[-90,0],[-90,180],[-270,180],[-270,360],[0,360],[2,166]]
const pickups=[[3,149],[-90,-195],[-240,-360],[-357,-156],[-178,-43],[-297,90],[-360,308],[-152,360],[-90,262],[0,333],[65,147],[74,-157],[55,309]]
const palette=[['珍珠白',0xf3f3ef],['深海蓝',0x254257],['沙漠黄',0xe3ab3f],['珊瑚红',0xc73630],['松柏绿',0x537668]]
let mode='menu',state='menu',panel='',elapsed=0,clockTime=0,level=0,score=0,maxSpeed=0,run=false,car,combo=0,shake=0,flare=0,noticeEnd=0,driftEnd=0,invuln=0,viewIndex=0
const driver=initDriverView()
const left=()=>key.has('KeyA')||key.has('ArrowLeft'),right=()=>key.has('KeyD')||key.has('ArrowRight'),up=()=>key.has('KeyW')||key.has('ArrowUp'),down=()=>key.has('KeyS')||key.has('ArrowDown')
const fmt=n=>String(n).padStart(2,'0')
function timeStr(t,decimal=false){return fmt(Math.floor(t/60))+':'+fmt(Math.floor(t)%60)+(decimal?'.'+fmt(Math.floor(t*100)%100):'')}
function label(id,str){if($(id).textContent!==str)$(id).textContent=str}
let toastLimit=0
function notify(message,duration=1.45){$('toast').hidden=false;label('toast',message);noticeEnd=elapsed+duration;toastLimit=clockTime+duration}
function flash(color,power){$('flash').style.setProperty('--flare',color);flare=power}
function safeUnlock(){try{audio.unlock()}catch{}}
const cars=[player],sports=[]
function setPaint(i){
 if(!palette[i])i=0
 scene.remove(player)
 player.visible=true
 player=truck?(cars[i]||(cars[i]=createPickup(palette[i][1]))):(sports[i]||(sports[i]=createCar(palette[i][1],true)))
 label('modelName',truck?'越野皮卡':'双门跑车')
 renderer.shadowMap.needsUpdate=true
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
function swap(){
 truck=!truck;setPaint(preferences.color||0);safeUnlock();audio.cue('select')
 if(state==='drive'){pose(car.x,car.z,car.yaw);syncCamera();notify(truck?'越野皮卡':'双门跑车',1)}
}
$('modelBtn').onclick=swap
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
const parked=[]
function park(m,x,z,yaw,w,d){
 m.position.set(x,0,z);m.rotation.y=yaw;scene.add(m);parked.push(m)
 obstacles.push({x,z,w,d})
}
const liner=createBus()
park(liner,-6.99,147,Math.PI,2.48,10.6)
park(liner.clone(),-187,51,Math.PI,2.48,10.6)

const paintList=[0xc0bdad,0xe3e8ed,0x3a5671,0x292b32,0x963326,0x355257,0x464a52,0x747f87,0xf1ebdc]
for(let [i,z] of [200,209,115,-35,-122,-134,-320,244,307].entries()){
 const x=-6.86
 let parkedModel=i===0?createPickup(0x536875):i===1?createCar(0x9c2617,true):createCar(paintList[(i+3)%9],false,i%3)
 park(parkedModel,x,z,PI,i===0?2.12:2,i===0?5.41:4.6)
}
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
  scene.add(ai)
  traffic.push({path,dist,m:ai,base:(base+dist*i/n+offset)%dist,spd:speed,stop:0,at:0})
 }
}
lane(-360,-360,0,360,true,8,54,13.6,20)
lane(-360,-360,0,360,false,6,163,11,0)
lane(-270,-180,0,180,true,4,122,12.3,0)
lane(-180,-270,-90,270,false,5,43,10.9,0)
lane(-360,-90,-90,90,true,4,92,10.3,0)
lane(-270,0,-90,360,false,4,10,12.7,0)
function moveTraffic(dt){
 for(let m of parked)m.visible=hypot(m.position.x-car.x,m.position.z-car.z)<192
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
 const group=new T.Group();scene.add(group);group.position.set(x,ground(x,z),z)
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
   burst(a.x,ground(a.x,a.z)+1.6,a.z,0xff3288,26);flash('#ff65c1',.62);notify(level===gems.length?'钻石已全部收集！ 继续自由驾驶':'钻石  '+level+' / 13　·　氮气已充满',2)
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
 coastFX.update(car,dt);if(!car.drift||car.x>9)return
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
 if(car.x>12)return [a,[0,s.gz],b]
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
 if(car.x>8.9){
   car.x=2.7;car.z=clamp(car.z,-356,356)
   car.yaw=car.course=car.cam=cos(car.yaw)>=0?0:PI
 }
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
 if(!run&&(throttle||reverse)){run=true;noticeEnd=0}
 if(run)elapsed+=dt
 let nitro=(key.has('ShiftLeft')||key.has('ShiftRight'))&&throttle&&!reverse&&!hand&&c.v>=0
 if(!nitro||c.fuel>.17)c.empty=false
 let boost=nitro&&!c.empty&&c.fuel>.001
 if(boost&&!c.boost){audio.cue('boost');flash('#32ecff',.61)}
 c.boost=boost
 let onSand=smooth(16,22,c.x),water=smooth(-.5,4,c.x-coastX(c.z)),wet=smooth(-12,-4,c.x-coastX(c.z)),soft=onSand*(1-wet*.65)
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
 if(onSand>0){
  let drag=(truck?.17:.27)*soft+.075*onSand+water*1.1
  c.v*=Math.exp(-dt*drag)
 }
 if(hand)c.v=Math.sign(c.v)*Math.max(0,abs(c.v)-(drift?19:25)*dt)
 c.fuel=clamp(c.fuel+(boost?-.292:drift?.28:.039)*dt,0,1)
 if(c.fuel<=.001)c.empty=true
 c.drift=drift
 let rate=drift?2.68:clamp(2.33-v*.033,1.02,2.19)
 c.yaw+=c.turn*rate*dt*clamp(c.v/6.5,-1,1)
 let straight=Math.round(c.yaw/(PI/2))*PI/2
 if(!input&&!hand&&v>3&&abs(straight-c.yaw)<.17)c.yaw=approach(c.yaw,straight,dt*6.5)
 c.course+=diff(c.yaw,c.course)*(1-Math.exp(-dt*(hand&&v>6?4.7:16.2-soft*9)))
 c.x-=sin(c.course)*c.v*dt;c.z-=cos(c.course)*c.v*dt
 if(drift){
  combo+=dt*abs(c.v)*2.2;driftEnd=elapsed+.46
 }else if(elapsed>=driftEnd&&combo>0){score+=Math.floor(combo);combo=0}
 let s=street(c.x,c.z),inset=9.42
 // Project glancing impacts along the kerb so the car can keep moving.
 let hitX=0,hitZ=0
 if(c.x<0&&abs(s.dx)>inset&&abs(s.dz)>inset){
  if(s.vertical)hitX=Math.sign(s.dx)
  else hitZ=Math.sign(s.dz)
 }
 if(c.x<-369.4)hitX=-1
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
 if(c.x>7||c.x<-4){
   // Resolve people and fixed beach structures without ever driving through them.
   for(let b of obstacles){
    if(abs(c.x-b.x)>b.w*.5+3.2||abs(c.z-b.z)>b.d*.5+3.2)continue
    let side=sin(c.yaw),ahead=cos(c.yaw),overlap=false
    for(let axle of [-1.46,0,1.46]){
      let x=c.x+side*axle,z=c.z+ahead*axle
      let dx=x-clamp(x,b.x-b.w*.5,b.x+b.w*.5),dz=z-clamp(z,b.z-b.d*.5,b.z+b.d*.5)
      let r=hypot(dx,dz)
      if(r>0&&r<1.12){
        c.x+=dx*(1.125-r)/r;c.z+=dz*(1.125-r)/r;overlap=true
      }
    }
    if(overlap){if(v>5&&c.cool<=0){shake=.081;c.cool=.55;audio.cue('crash')};c.v*=.44}
   }
   let edge=coastX(c.z)+4.8
   if(c.x>edge){
    c.x=edge
    let tangent=cos(c.yaw)>0?0:PI
    c.yaw+=diff(tangent,c.yaw)*dt*4.8;c.course=c.yaw;c.v*=Math.exp(-dt*2.7)
   }
   if(c.x>15&&abs(c.z)>354){
    if(abs(c.z)>365.2&&-cos(c.course)*c.v*c.z>0){ c.v=-c.v*.3;notify('已到海滩尽头，请掉头',1.65) }
    c.z=clamp(c.z,-365.4,365.4)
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
let orbitAngle=0,orbitHeight=0,grip=null
const windowView=$('world')
function syncCamera(){
 const seat=mode!=='menu'&&viewIndex===1
 grip=null;orbitAngle=orbitHeight=0
 player.visible=!seat
 driver.mount(seat,truck,palette[preferences.color][1])
 document.body.classList.toggle('inside',seat)
 $('camBtn').classList.toggle('active',seat)
 camera.near=seat?.055:.18
 camera.fov=seat?driver.fov():viewIndex===2?62:54
 camera.updateProjectionMatrix()
 renderer.shadowMap.needsUpdate=true
}
function changeView(){
 if(state!=='drive')return
 viewIndex=(viewIndex+1)%3
 syncCamera()
 notify(['追车视角','第一视角 · 驾驶座','远景视角'][viewIndex],1)
}
$('camBtn').onclick=changeView
windowView.addEventListener('pointerdown',e=>{
 if(state!=='drive'||grip||e.button!==0)return
 grip={id:e.pointerId,x:e.clientX,y:e.clientY,start:orbitAngle,h:orbitHeight}
 windowView.setPointerCapture(e.pointerId)
})
windowView.addEventListener('pointermove',e=>{
 if(!grip||grip.id!==e.pointerId)return
 if(viewIndex===1){
  orbitAngle=clamp(grip.start+(e.clientX-grip.x)*3.8/innerWidth,-1.41,1.41)
  orbitHeight=clamp(grip.h+(e.clientY-grip.y)*1.24/innerHeight,-.36,.35)
 }else{
  orbitAngle=grip.start+(e.clientX-grip.x)*TAU/innerWidth
  orbitHeight=clamp(grip.h+(e.clientY-grip.y)*.013,-1.51,4)
 }
})
windowView.addEventListener('lostpointercapture',()=>{grip=null})
function chase(dt){
 const c=car,v=abs(c.v),hSpeed=Math.min(1,v/50),farView=viewIndex===2
 c.cam+=diff(c.yaw,c.cam)*(1-Math.exp(-dt*(c.drift?5.05:8.35)))
 pose(c.x,c.z,c.yaw)
 player.userData.update(dt,c.v,c.turn,c.brake,c.boost,clockTime)
 if(!grip){orbitAngle=approach(orbitAngle,Math.round(orbitAngle/TAU)*TAU,dt*6.7);orbitHeight=approach(orbitHeight,0,dt*6.7)}
 if(viewIndex===1){
  driver.update(dt,orbitAngle,orbitHeight,shake)
  shake=approach(shake,0,dt*9)
  return
 }
 let target=(farView?62:54)+hSpeed*5+(c.boost?5:0)+clamp((1.28-camera.aspect)*21,0,25)
 camera.fov=approach(camera.fov,target,dt*6);camera.updateProjectionMatrix()
 let yaw=c.cam+orbitAngle,h=(farView?5.88:truck?3.89:3.15)+orbitHeight,d=(farView?11.82:truck?8.72:7.44)+hSpeed*.72
 let x=c.x+sin(yaw)*d,z=c.z+cos(yaw)*d
 // Lift and shorten the chase rig near a building, looking down over the car.
 let s=street(x,z)
 if(x<0&&Math.min(abs(s.dx),abs(s.dz))>11.4){
  let factor=clamp((Math.min(abs(s.dx),abs(s.dz))-11.4)/d,0,.55)
  d*=1-factor;h+=factor*2.4
 }
 let shakeX=(Math.random()-.5)*shake,shakeY=(Math.random()-.5)*shake
 camera.position.set(c.x+sin(yaw)*d+shakeX,h+ground(c.x,c.z)+shakeY,c.z+cos(yaw)*d)
 camera.rotation.order='YXZ'
 camera.rotation.set(-Math.atan2(h-(truck?.94:.73),d)+(farView?.184:.142),yaw,-c.turn*(c.drift?.035:.009)*hSpeed)
 shake=approach(shake,0,dt*9)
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
 weather(t,camera);resort.update(t);scenery.update(t,camera);city.update(t);updateLight(player.position.x,player.position.z)
}
function drawMap(full=false){
 const map=full?$('chart'):$('map'),ctx=map.getContext('2d'),size=map.width,mid=size/2,k=full?1.015:1.93
 const c=car,focus=full?[-141,0]:[c.x,c.z],p=full?0:c.yaw
 ctx.fillStyle='#19203a';ctx.fillRect(0,0,size,size)
 ctx.save();ctx.translate(mid,mid);ctx.rotate(p);ctx.scale(k,k);ctx.translate(-focus[0],-focus[1])
 let rect=(x,z,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,z,w,h)}
 rect(10,-1500,1100,3000,'#347e95');rect(9,-371,75,742,'#ceb993');rect(9,-371,9,742,'#a4b18a');rect(76,-371,11,742,'#61abac')
 for(let z=-360;z<=360;z+=90)rect(8,z-6,30,12,'#ebdfc2')
 for(let b of resort.boxes)if(b.w>4)rect(b.x-3.5,b.z-3,7,6,'#337874')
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
  ctx.fillStyle='#a8d9ea88';ctx.textAlign='center';ctx.font='italic 36px Dash';ctx.fillText('PALM BAY',742,423)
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
 label('reached',fmt(level));label('area',c.x>coastX(c.z)-2?'浅水区':c.x>coastX(c.z)-11?'潮间带':c.x>17?'白沙海滩':c.x>-45?'滨海大道':c.z>225?'南港码头':c.z<-202?'北湾大道':c.x<-224?'西城街区':'棕榈市中心')
 if(race){label('timer',timeStr(Math.max(0,Math.ceil(150-elapsed))));$('timer').classList.toggle('critical',elapsed>=130)}
 $('tips').style.opacity=elapsed>9?'0':'1'
 if(elapsed>noticeEnd||clockTime>toastLimit)$('toast').hidden=true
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
function clearInput(){grip=null;orbitAngle=orbitHeight=0;key.clear();document.querySelectorAll('#touch .down').forEach(a=>a.classList.remove('down'))}
function reset(){
 clearInput();run=false;elapsed=level=score=maxSpeed=shake=flare=combo=driftEnd=0;lastMap=-1;invuln=1.5
 const bySea=mode==='free'&&beachStart;car={x:bySea?65:startPos[0],z:bySea?220:startPos[1],yaw:0,course:0,v:0,turn:0,cam:0,brake:false,boost:false,fuel:1,drift:false,empty:false,cool:0}
 $('toast').hidden=true;$('flash').style.opacity=0
 coastFX.reset();resetTraffic();moveTraffic(0)
 for(let a of dust)a.visible=false
 for(let a of streaks)a.visible=false
 for(let a of gems)a.group.visible=mode==='free'
 if(mode==='free')gemCheck()
 updateMarker()
}
function ui(){
 for(let a of gems)for(let child of a.group.children)child.visible=!photo
 for(let child of marker.children)child.visible=!photo
 $('veil').hidden=!panel
 $('menu').hidden=mode!=='menu'
 $('hud').hidden=mode==='menu'||!!panel||photo
 $('pauseBtn').hidden=state!=='drive'
 $('camBtn').hidden=state!=='drive'
 $('tools').hidden=!!panel||photo
 $('tools').style.display=panel?'none':''
 mix()
}
function start(m,sea=beachStart){
 beachStart=sea;photo=false;safeUnlock();mode=m;state='drive';panel='';reset()
 let race=m==='race'
 label('type',race?'检查点':'钻石');label('progTotal',race?' / 12':' / 13')
 $('taskIcon').setAttribute('href',race?'#flag':'#diamond')
 $('timer').hidden=!race
 ui();audio.cue('start')
 notify(matchMedia('(pointer:coarse)').matches?'按住油门出发':race?'按 W 出发  ·  150 秒限时挑战':beachStart?'按 W 沿海岸驾驶  ·  向左可进城':'按 W 出发  ·  从右侧路口驶向海滩',2)
 syncCamera();chase(.1);hud()
}
function backMenu(){
 mode='menu';state='menu';panel='';photo=false;reset();ui()
 syncCamera();player.userData.update(.35,0,0,false,false,clockTime);cover(clockTime)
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
 if(state==='drive'){state='pause';photo=false}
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
$('raceBtn').onclick=()=>start('race');$('freeBtn').onclick=()=>start('free',false);$('coastBtn').onclick=()=>start('free',true)
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 let k=e.code
 if((k==='Space'||k==='Enter')&&document.activeElement?.matches('button:focus-visible')&&(state==='menu'||panel))return
 if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','Enter'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(k==='KeyN')toggleSound()
 else if(k==='KeyT'&&!panel)swap()
 else if(k==='KeyJ'&&state==='drive'){photo=!photo;ui()}
 else if(k==='KeyV')toggleRadio()
 else if(k==='KeyF')fullscreen()
 else if(k==='Escape'||k==='KeyP'){if(panel)closePanel();else pause()}
 else if(k==='KeyM')mapToggle()
 else if(k==='KeyH'){if(panel==='guide')closePanel();else if(state!=='result')showPanel('guide')}
 else if(panel){if(k==='Enter')$('options').firstElementChild?.click()}
 else if(state==='menu'){
  if(k==='Enter'||k==='Space')start('free',true)
  else if(k==='ArrowRight'||k==='ArrowLeft'){setPaint((preferences.color+(k==='ArrowRight'?1:4))%5);save()}
 }else if(state==='drive'){
  if(k==='KeyR')resetOnRoad()
  else if(k==='KeyC')changeView()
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
 audio.update(dt,car.v,car.turn,car.drift,car.boost,state!=='drive',car.x,coastX(car.z))
 visuals(clockTime,dt)
 if(viewIndex===1&&mode!=='menu')driver.renderMirrors()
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
