// Interior coordinates are in metres, measured from the driver's eyes when seated.
function initDriverView(){
 const models=[],rear=new T.PerspectiveCamera(30,4,.26,1550)
 let cabin=null,mirrorTarget=null,lastRefresh=-1
 const orientation=new T.Euler(0,0,0,'YXZ'),head=new T.Quaternion()
 const fov=()=>clamp((truck?62:64)+12*(1.72-camera.aspect),57,77)
 function mount(active,isTruck,paint){
   if(cabin){scene.remove(cabin.root);cabin=null}
   if(!active)return
   if(!mirrorTarget){
     mirrorTarget=new T.WebGLRenderTarget(576,144,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true})
     mirrorTarget.texture.colorSpace=T.SRGBColorSpace
   }
   const index=Number(isTruck)
   if(!models[index])models[index]=buildInterior(isTruck,mirrorTarget.texture)
   cabin=models[index]
   cabin.paint.color.setHex(paint).multiplyScalar(.71)
   scene.add(cabin.root)
   lastRefresh=-1
 }
 function update(dt,yaw,pitch,hit){
   const c=car,speed=clamp(abs(c.v)/38,0,1),t=clockTime
   const body=player.children.find(node=>node.isGroup)
   const {root,origin,steering,cluster}=cabin
   // Follow terrain and the sprung body, attenuating high frequency roll at eye level.
   const lean=body.rotation.z*.72,tilt=body.rotation.x*.76
   root.rotation.set(player.rotation.x+tilt,c.yaw,player.rotation.z+lean,'YXZ')
   root.position.copy(origin).applyQuaternion(root.quaternion).add(player.position)
   const bump=(sin(t*22)+.51*sin(t*31))*.0021*speed*(c.x>17?1.55:.5)
   camera.position.set((.01*c.turn*speed+hit*.034*sin(t*53)),bump+hit*.037*cos(t*77),c.brake&&speed>0?-.012*speed:0)
   camera.position.applyQuaternion(root.quaternion).add(root.position)
   const down=truck?.152:.164
   orientation.set(-down+pitch-.38*tilt,yaw,-.58*lean-.27*player.rotation.z)
   camera.quaternion.copy(root.quaternion).multiply(head.setFromEuler(orientation))
   camera.fov=approach(camera.fov,fov()+speed*1.7+(c.boost?3.5:0),dt*7)
   camera.updateProjectionMatrix()
   // In portrait, slide the mirror along the header so its entire image remains visible.
   const scale=clamp(1.005*camera.aspect*Math.tan(fov()*PI/360),.28,1)
   cabin.reflector.scale.setScalar(scale)
   cabin.reflector.position.set(0,(1-scale)*.195,-(1-scale)*.551)
   steering.rotation.z=c.turn*(c.drift?1.55:1.34-.47*speed)
   cluster.update(c.v,c.turn,c.brake,c.boost,c.fuel,t)
   cabin.showReverse(c.v<-.1)
 }
 function renderMirrors(){
   if(!cabin)return
   cabin.updateScreen()
   if(clockTime-lastRefresh<(resolution>.85?.072:.105))return
   lastRefresh=clockTime
   // A single rear-facing scene pass supplies all three mirrors and reverse video.
   rear.position.set(0,truck?1.56:1.19,truck?2.14:1.91).applyQuaternion(player.quaternion).add(player.position)
   rear.rotation.set(-.099-player.rotation.x,car.yaw+PI,0,'YXZ')
   const shadowRequest=renderer.shadowMap.needsUpdate,showGate=marker.visible
   renderer.shadowMap.needsUpdate=false
   cabin.root.visible=false;marker.visible=false
   renderer.setRenderTarget(mirrorTarget)
   renderer.render(scene,rear)
   renderer.setRenderTarget(null)
   marker.visible=showGate;cabin.root.visible=true
   renderer.shadowMap.needsUpdate=shadowRequest
 }
 return {mount,update,renderMirrors,fov}
}

function buildInterior(truck,mirrorMap){
 const root=new T.Group(),cx=truck?.402:.368,eye=truck?1.613:1.097,fore=truck?-.365:.047
 const origin=new T.Vector3(-cx,eye,fore)
 let seed=71692
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function sheet(w,h){
   let c=document.createElement('canvas');c.width=w;c.height=h
   const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
   return {g:c.getContext('2d'),texture}
 }
 const grain=sheet(256,256)
 const data=grain.g.createImageData(256,256)
 for(let i=0;i<data.data.length;i+=4){
   let n=178+rand()*77
   data.data.set([n,n,n,255],i)
 }
 grain.g.putImageData(data,0,0)
 grain.texture.wrapS=grain.texture.wrapT=T.RepeatWrapping
 const finish=(r,m,extra={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:r,metalness:m,envMapIntensity:.32,side:T.DoubleSide,...extra})
 const leather=finish(.84,0,{map:grain.texture,bumpMap:grain.texture,bumpScale:.00026})
 const satin=finish(.51,.06),alum=finish(.29,.78),piano=finish(.26,.27)
 const paint=new T.MeshStandardMaterial({metalness:.25,roughness:.25,envMapIntensity:.77,side:T.DoubleSide})
 const blk=0x0b0c0f,coal=0x18191c,trim=truck?0x303134:0x24242a,steel=0x999fa4,alloy=0x666c70,accent=truck?0xdd8e37:0xb32320
 const bins=new Map()
 function batch(g,mat,c){
   if(!bins.has(mat))bins.set(mat,[])
   if(g.index)g=g.toNonIndexed()
   const col=new T.Color(c),pos=g.attributes.position,uv=g.attributes.uv
   const colors=new Float32Array(pos.count*3)
   for(let i=0;i<pos.count;i++){
     let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
     let shade=mat===leather?.62+.38*smooth(-.5,-.24,y):1
     colors.set([col.r*shade,col.g*shade,col.b*shade],i*3)
     if(mat===leather)uv.setXY(i,(x+z*.59)*4.4,(y-z*.68)*4.4)
   }
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   bins.get(mat).push(g)
 }
 function box(m,c,x,y,z,w,h,l,r=0,rx=0,ry=0,rz=0){
   let g=r>0?new RoundedBoxGeometry(w,h,l,r>.008?3:1,r):new T.BoxGeometry(w,h,l)
   batch(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),m,c)
 }
 function tube(m,c,points,r,n=10){
   let path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
   batch(new T.TubeGeometry(path,points.length===2?1:points.length*5,r,n,false),m,c)
 }
 function ring(m,c,x,y,z,r,q){
   batch(new T.TorusGeometry(r,q,8,48).translate(x,y,z),m,c)
 }
 function disk(m,c,x,y,z,r,d){
   batch(new T.CylinderGeometry(r,r,d,48).rotateX(PI/2).translate(x,y,z),m,c)
 }
 function surface(W,H,at){
   const geo=new T.PlaneGeometry(1,1,W,H)
   const p=geo.attributes.position
   for(let j=0;j<=H;j++)for(let i=0;i<=W;i++)p.setXYZ(j*(W+1)+i,...at(i/W,j/H))
   geo.computeVertexNormals()
   return geo
 }
 function screen(map,x,y,z,w,h,rx=0,ry=0,uvRange=null,r=.003,brightness=0xffffff){
   const g=new T.PlaneGeometry(w,h,20,10),{position:p,uv}=g.attributes
   for(let i=0;i<p.count;i++){
     let a=p.getX(i),b=p.getY(i),q=clamp(a,-w/2+r,w/2-r),s=clamp(b,-h/2+r,h/2-r)
     const dist=hypot(a-q,b-s)
     if(dist>r){a=q+(a-q)*r/dist;b=s+(b-s)*r/dist}
     p.setXY(i,a,b)
     let u=a/w+.5,v=b/h+.5
     if(uvRange)uv.setXY(i,uvRange[0]-uvRange[1]*u,uvRange[2]+uvRange[3]*v)
     else uv.setXY(i,u,v)
   }
   const obj=makeMesh(root,g,new T.MeshBasicMaterial({map,color:brightness,fog:false}),x,y,z)
   obj.rotation.set(rx,ry,0,'YXZ')
   return obj
 }
 // Body shadow uses a low-cost shell so no opaque exterior glazing clips the eyes.
 const proxy=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
 const bodyShadow=makeMesh(root,new T.BoxGeometry(1.91,truck?.92:.61,truck?5.1:4.47),proxy,cx,(truck?.746:.453)-eye,-fore)
 const cabShadow=makeMesh(root,new T.BoxGeometry(1.53,.55,truck?1.70:1.39),proxy,cx,(truck?1.542:1.003)-eye,.08)
 bodyShadow.castShadow=cabShadow.castShadow=true
 // A stamped, body-colour bonnet. The driver's offset reveals the left fender.
 function bonnet(u,v){
   let x=u*2-1.0
   let y=truck?-.319-.128*v*v+.021*Math.exp(-((abs(x)-.70)**2)/.004)-.046*x*x
              :-.314-.191*v+.093*Math.exp(-((abs(x)-.863)**2)/.021)-.014*x*x
   return [cx+x*(truck?.954:.985)*(1-.052*v*v),y,-1.029-v*(truck?1.17:1.25)]
 }
 // Blue-green sun band fades into the clear windscreen.
 const shade=sheet(64,128)
 const grad=shade.g.createLinearGradient(0,0,0,128)
 grad.addColorStop(0,'rgba(14,35,46,.71)')
 grad.addColorStop(.29,'rgba(24,72,81,.24)')
 grad.addColorStop(.8,'rgba(40,102,117,.016)')
 grad.addColorStop(1,'rgba(40,102,117,0)')
 shade.g.fillStyle=grad;shade.g.fillRect(0,0,64,128)
 const band=surface(20,2,(u,v)=>[cx+(2*u-1)*(.786+.062*v),.231-.153*v-.012*(2*u-1)**2,-.524-.157*v-.011*sin(PI*u)])
 makeMesh(root,band,basic(0xffffff,{map:shade.texture,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}))
 const hood=makeMesh(root,surface(64,24,bonnet),paint)
 hood.receiveShadow=true
 for(let s of [-1,1]){
  let row=[]
  for(let i=0;i<=12;i++){let p=bonnet(.5+s*(truck?.441:.37),i/12);row.push(p)}
  tube(satin,coal,row,.002,4)
  if(!truck)for(let i=0;i<4;i++){
   let p=bonnet(.5+s*.16,.24+i*.055)
   box(satin,coal,p[0],p[1]+.004,p[2],.297,.009,.032,.003,-.12)
  }
 }
 // Windscreen header, moulded A-pillars, side window seals and inner door cards.
 const top=truck?.23:.225,upperZ=truck?-.53:-.518,w=truck?.934:.894
 box(leather,trim,cx,top+.053,.19,1.78,.153,1.50,.053)
 box(leather,coal,cx,top+.016,upperZ+.032,1.66,.08,.087,.023)
 box(satin,blk,cx,top-.025,upperZ-.003,1.615,.019,.024,.007)
 for(let s of [-1,1]){
  const bottom=[cx+s*w,-.34,-1.058],high=[cx+s*(w-.134),top+.018,upperZ+.024]
  const along=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  const rail=[bottom,along(bottom,high,.48),high]
  tube(leather,truck?0x555357:0x28282b,rail,truck?.040:.036,18)
  tube(satin,blk,rail.map(([x,y,z])=>[x-s*.037,y,z-.014]),.010)
  tube(satin,coal,rail.map(([x,y,z])=>[x+s*.032,y,z+.025]),.013)
  tube(leather,trim,[high,[cx+s*(w-.106),top+.018,-.28],[cx+s*(w-.116),top+.028,.80]],.056)
  box(leather,trim,cx+s*(w-.006),-.609,.04,.146,.638,2.133,.049)
  box(leather,coal,cx+s*(w-.055),-.702,.34,.088,.156,1.14,.025)
  box(satin,blk,cx+s*(w-.112),-.602,-.204,.069,.038,.16,.013)
  for(let j of [0,1])box(satin,alloy,cx+s*(w-.113),-.586,-.248+j*.065,.024,.011,.039,.004)
  box(leather,0x222326,cx+s*(w-.172),-.203,.325,.044,.727,.071,.006,0,0,-s*.15)
  box(satin,blk,cx+s*w,-.302,.024,.091,.038,2.02,.012)
  box(alum,alloy,cx+s*(w-.082),-.353,.02,.022,.019,1.92,.006)
  box(satin,coal,cx+s*(w-.077),-.421,.02,.026,.108,1.92,.012)
  box(leather,trim,cx+s*(w-.112),-.609,.01,.118,.06,1.32,.017)
  box(piano,blk,cx+s*(w-.103),-.407,-.272,.05,.082,.289,.022)
  box(alum,steel,cx+s*(w-.129),-.399,-.259,.022,.025,.178,.009)
  box(leather,trim,cx+s*(w-.082),-.038,.336,.136,.72,.164,.033,0,0,-s*.15)
  // Slim wiper arms and the two rubber blades at the base of the glass.
  let x=cx+s*.423
  tube(satin,blk,[[x-.311,-.297,-1.116],[x,-.286,-1.131],[x+.315,-.269,-1.107]],.008)
  tube(satin,coal,[[x-.213,-.329,-1.019],[x-.167,-.291,-1.106],[x,-.28,-1.127]],.006)
  box(satin,coal,x,-.28,-1.115,.059,.018,.023,.005)
 }
 // Floor, console and upholstered seat bolsters continue through the side views.
 box(leather,coal,cx,-.77,.003,.267,.347,1.018,.061)
 box(leather,trim,cx,-.575,.082,.26,.108,.499,.045)
 box(satin,blk,cx,-.592,-.347,.213,.058,.287,.025)
 tube(alum,steel,[[cx,-.589,-.36],[cx,-.484,-.335]],.013)
 box(leather,coal,cx,-.483,-.339,.063,.067,.078,.03)
 box(alum,alloy,cx,-.451,-.339,.038,.008,.041,.004)
 for(let x of [cx*2,0]){
   box(leather,coal,x,-.536,.02,.512,.14,.552,.061)
   box(leather,trim,x,-.50,.01,.369,.119,.495,.044)
   box(leather,trim,x,-.247,.227,.488,.612,.176,.071,-.136)
   box(leather,coal,x,-.209,.166,.31,.51,.083,.041,-.136)
   for(let s of [-1,1]){
     box(leather,trim,x+s*.202,-.248,.156,.115,.558,.178,.051,-.128,s*.19)
     box(leather,trim,x+s*.203,-.467,.034,.098,.112,.503,.042)
     box(satin,accent,x+s*.165,-.239,.088,.004,.478,.005,0,-.136)
     tube(alum,alloy,[[x+.065*s,.046,.26],[x+.065*s,.154,.26]],.009)
   }
   box(leather,coal,x,.115,.256,.276,.204,.157,.051)
 }
 // The dashboard is recessed around the binnacle. An upper lip shades the dials.
 box(leather,trim,cx,-.51,-.924,1.897,.485,.409,.057)
 box(leather,coal,cx,-.588,-.803,1.815,.416,.30,.052)
 box(satin,blk,cx,-.958,.127,1.935,.263,2.276,.043)
 for(let s of [-1,1]){
  box(satin,blk,cx+s*.45,-.264,-.982,.550,.011,.079,.005)
  for(let j=0;j<6;j++)box(satin,trim,cx+s*.45,-.255,-.954-j*.011,.53,.006,.004)
 }
 box(satin,blk,cx,-.334,-.724,1.77,.027,.05,.006)
 box(alum,steel,cx,-.332,-.696,1.775,.008,.012,.004)
 box(piano,coal,cx,-.376,-.711,1.786,.067,.086,.012)
 box(satin,accent,cx,-.404,-.665,1.781,.004,.014,.002)
 for(let j=0;j<75;j++){
  const x=cx+.19+.0086*j
  box(satin,truck?0xc6af8e:0xd02e2e,x,-.271,-.762,.005,.0018,.0019)
 }
 const cluster=makeCluster(truck)
 box(leather,trim,0,-.317,-.755,.421,.21,.307,.045)
 box(alum,alloy,0,-.31,-.607,.403,.172,.036,.017)
 box(satin,blk,0,-.31,-.594,.396,.166,.034,.016)
 box(piano,0x0d1015,0,-.31,-.582,.382,.153,.02,.01)
 screen(cluster.texture,0,-.309,-.57,.346,.125,0,0,null,.011)
 box(leather,coal,0,-.224,-.68,.421,.031,.244,.015,-.121)
 box(satin,blk,0,-.228,-.588,.394,.012,.072,.005)
 for(let s of [-1,1]){
   box(satin,coal,s*.211,-.315,-.607,.022,.167,.103,.009,0,-s*.094)
   // Steering column levers with metal collars.
   tube(satin,blk,[[0,-.407,-.554],[s*.14,-.364,-.541],[s*.208,-.354,-.533]],.011)
   box(satin,coal,s*.195,-.352,-.53,.076,.031,.036,.009,0,0,s*.128)
   for(let a of [.174,.214])box(alum,alloy,s*a,-.352,-.53,.004,.031,.037,.001)
 }
 const steering=makeSteering(truck)
 steering.position.set(0,truck?-.345:-.349,-.446)
 steering.rotation.order='XYZ';steering.rotation.x=-.305
 root.add(steering)
 function vent(x,y,z,width){
   if(truck){
    box(alum,steel,x,y,z,width,.094,.045,.012)
    box(satin,blk,x,y,z+.008,width-.01,.085,.046,.011)
    for(let j=-3;j<=3;j++)box(satin,trim,x,y+.011*j,z+.031,width-.022,.005,.012,.002,-.2)
    box(alum,alloy,x,y+.003,z+.042,width*.3,.009,.013,.003)
   }else{
    disk(satin,blk,x,y,z,.058,.07);ring(alum,steel,x,y,z+.036,.053,.005)
    ring(satin,accent,x,y,z+.036,.047,.002)
    for(let j=-3;j<=3;j++)box(satin,trim,x,y+.012*j,z+.037,2*Math.sqrt(.046**2-(.012*j)**2),.005,.009,.002,-.2)
    box(alum,alloy,x,y,z+.043,.027,.008,.008,.002)
   }
 }
 vent(-.329,-.347,-.623,.134)
 vent(cx+.701,-.345,-.64,.138)
 // Centre stack, radio display and machined HVAC switches.
 const sx=truck?.405:.389
 box(leather,coal,sx,-.515,-.718,.355,.567,.228,.038)
 box(alum,alloy,sx,-.371,-.615,.331,.210,.072,.029)
 box(piano,blk,sx,-.369,-.605,.322,.202,.075,.024)
 box(satin,0x06080b,sx,-.371,-.566,.3,.159,.019,.009)
 const radio=sheet(768,384)
 const main=screen(radio.texture,sx,-.37,-.555,.286,.143,0,0,null,.007)
 const backup=screen(mirrorMap,sx,-.37,-.555,.286,.143,0,0,[.79,.58,0,1],.007)
 function showReverse(on){main.visible=!on;backup.visible=on}
 const panel=sheet(768,72)
 panel.g.fillStyle='#111316';panel.g.fillRect(0,0,768,72)
 panel.g.fillStyle='#d0d5dd';panel.g.textAlign='center';panel.g.font='bold 26px Arial'
 for(let [i,name] of ['RADIO','MEDIA','NAV','TEL','SETUP'].entries()){
   panel.g.fillText(name,77+153*i,46)
   panel.g.fillStyle='#33383e';panel.g.fillRect(i*153,0,3,72);panel.g.fillStyle='#e7ecf0'
 }
 screen(panel.texture,sx,-.46,-.561,.248,.023)
 vent(sx-.082,-.544,-.588,.132);vent(sx+.082,-.544,-.588,.132)
 for(let i of [-1,0,1]){
   const x=sx+.107*i
   disk(satin,blk,x,-.652,-.56,.042,.065)
   ring(alum,steel,x,-.652,-.529,.037,.004)
   disk(satin,coal,x,-.652,-.529,.032,.019)
   box(satin,steel,x,-.632,-.518,.004,.016,.003)
 }
 let previousScreen='',lastDraw=-1
 function updateScreen(){
   const g=radio.g,off=preferences.noRadio||preferences.muted,place=$('area').textContent
   const tag=[place,off,Math.floor(clockTime*10),car.boost].join('-')
   if(!main.visible||tag===previousScreen||clockTime-lastDraw<.08)return
   lastDraw=clockTime;previousScreen=tag
   const theme=truck?'#8be9fd':'#ff9767'
   const bg=g.createLinearGradient(0,0,768,384)
   bg.addColorStop(0,'#17212e');bg.addColorStop(1,truck?'#102b36':'#342126')
   g.fillStyle=bg;g.fillRect(0,0,768,384)
   g.textBaseline='middle';g.textAlign='left'
   g.fillStyle=theme;g.font='bold 25px Arial';g.fillText('FM   /   01',33,44)
   g.textAlign='right';g.fillText(truck?'C A Y O    4 × 4':'K E S T R E L    GT',731,44)
   g.fillStyle='#cfeaff46';g.fillRect(32,79,700,2)
   g.textAlign='left';g.fillStyle='#f2f7ff';g.font='italic 800 63px Arial'
   g.fillText(off?'RADIO OFF':'WAVE 98.6',32,150,423)
   g.font='bold 32px Arial';g.fillStyle=theme;g.fillText(off?'PALM BAY':'Late Tide',37,222)
   for(let j=0;j<21;j++){
     const h=off?4:Math.abs(47*sin(clockTime*4.5+j*.85)+43*sin(j*5.3-clockTime*8))+7
     g.fillStyle=theme;g.fillRect(492+j*11.5,178-.5*h,7,h)
   }
   g.fillStyle='#cfeaff46';g.fillRect(32,276,700,2)
   g.fillStyle='#dfeef5';g.font='bold 36px PingFang SC, sans-serif';g.fillText(place,33,330)
   const compass=['N','NW','W','SW','S','SE','E','NE']
   g.fillStyle=theme;g.font='bold 33px Arial';g.textAlign='right'
   g.fillText('PALM BAY    /    '+compass[(Math.round(car.yaw*4/PI)%8+8)%8],727,330)
   radio.texture.needsUpdate=true
 }
 function flush(parent){
   for(let [m,g] of bins){
     const mesh=makeMesh(parent,mergeGeometries(g),m)
     mesh.receiveShadow=true
     for(let item of g)item.dispose()
   }
   bins.clear()
 }
 flush(root)
 // Interior mirror, bevelled black bezel, mounting ball, and outboard mirrors.
 const reflector=new T.Group()
 root.add(reflector)
 const mx=cx-.022,my=truck?.127:.123,mz=-.633
 tube(satin,blk,[[mx,top-.019,upperZ-.03],[mx,my+.048,mz-.047],[mx,my,mz]],.013)
 box(satin,coal,mx,my,mz-.013,.299,.093,.044,.021,0,-.235)
 box(piano,blk,mx-.0028,my,mz+.001,.29,.084,.029,.014,0,-.235)
 reflector.add(screen(mirrorMap,mx-.0063,my+.002,mz+.017,.271,.067,0,-.235,[.861,.722,.146,.71],.009,0xe1f0fb))
 box(satin,coal,mx,my-.049,mz-.003,.05,.013,.025,.004)
 box(satin,0x25bd66,mx-.009,my-.038,mz+.019,.006,.002,.003)
 flush(reflector)
 for(let s of [-1,1]){
  const x=cx+s*(w+.171),y=truck?-.158:-.166,z=truck?-.784:-.738,ay=-.39*s
  tube(satin,coal,[[cx+s*w,-.321,z+.01],[cx+s*(w+.066),y-.095,z-.026],[x,y-.047,z-.079]],.021)
  box(satin,coal,x+.029*s,y,z-.046,.229,.152,.104,.043,0,ay)
  box(piano,blk,x,y,z,.229,.147,.056,.023,0,ay)
  screen(mirrorMap,x+.0295*sin(ay),y,z+.0295*cos(ay),.204,.122,0,ay,s<0?[.995,.405,0,1]:[.41,.405,0,1],.016,0xd9f3ff)
 }
 flush(root)
 return {root,origin,paint,steering,cluster,updateScreen,showReverse,reflector}
}
