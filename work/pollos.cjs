// South junction. Work in metres from the centre of the front wall; X goes
// right as seen from the T, +Z points back to the road, Y=0 is the pasture.
const fs=require('node:fs'), zlib=require('node:zlib'), T=require('three'), assert=require('node:assert/strict')
const {sin,cos,PI,hypot,abs}=Math
const src=process.argv[2]?require('node:path').resolve(process.argv[2])+'/':__dirname+'/BeforePollos/PalmRush-Unity/Assets/Resources/'
const dest=process.argv[3]?require('node:path').resolve(process.argv[3])+'/':__dirname+'/UnityCheck/Assets/Resources/'
fs.mkdirSync(dest+'Art',{recursive:true})
const data=JSON.parse(fs.readFileSync(src+'SceneData.json')), pieces=new Map()
const px=-804.8,pz=198,ground=.145
const styles={
  enamel:{}, glass:{metal:.093,rough:.255}, metal:{metal:.43,rough:.37},
  plaster:{map:'PolloPlaster'}, cement:{map:'PolloPlaster',shadow:false},
  tar:{map:'PolloPaving',shadow:false}, ink:{shadow:false},
  signage:{map:'PollosArt',unlit:true,shadow:false},
  contact:{map:'Tex006',alpha:.64,unlit:true,shadow:false}
}
const vector=(x,y,z)=>new T.Vector3(x,y,z)
function frame(x,y,z,yaw=0,rx=0,rz=0){
 return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,yaw,rz,'YXZ')).setPosition(x,y,z)
}
let local=new T.Matrix4()
function at(x,y,z,yaw,fn){
 const old=local
 local=old.clone().multiply(frame(x,y,z,yaw))
 fn()
 local=old
}
const blocksAt=data.city.length, parkedAt=data.parked.length
function obstacle(x,z,w,d,r=0){
 const p=vector(x,0,z).applyMatrix4(local)
 const m=local.elements
 data.city.push({x:px-p.x,z:pz-p.z,w:abs(m[0])*w+abs(m[8])*d,d:abs(m[2])*w+abs(m[10])*d,r})
}
function parked(x,z,n){
 const p=data.parked[n];assert(p.d<5)
 data.parkingModels.push(n);data.parked.push({...p,x:px-x,z:pz-z})
}
const rgb=c=>new T.Color(c)
const cube=new T.BoxGeometry(),sheet=new T.PlaneGeometry(1,1),circle=new T.CircleGeometry(1,56)
const white=0xffffff,black=0x231e21
function put(geometry,paint,m,style='enamel',uv=null,shade=null){
 assert(styles[style],String(style))
 if(!pieces.has(style))pieces.set(style,{v:[],i:[]})
 const {v,i}=pieces.get(style),start=v.length/12
 const {position:p,normal:n,uv:u}=geometry.attributes
 const move=local.clone().multiply(m),norm=new T.Matrix3().getNormalMatrix(move)
 const col=rgb(paint),point=new T.Vector3(),N=new T.Vector3()
 for(let j=0;j<p.count;j++){
  point.fromBufferAttribute(p,j).applyMatrix4(move)
  N.fromBufferAttribute(n,j).applyNormalMatrix(norm)
  let s=u?u.getX(j):0,t=u?u.getY(j):0
  if(uv){s=uv[0]+uv[2]*s;t=uv[1]+uv[3]*t}
  if(style==='plaster'||style==='cement'){
   if(abs(N.y)>.7){s=point.x/3;t=point.z/3}
   else {s=(abs(N.x)>.7?point.z:point.x)/3;t=point.y/3}
  }
  const c=shade?shade(p.getY(j),p.getX(j)):col
  v.push(px-point.x,ground+point.y,-pz+point.z,-N.x,N.y,N.z,s,t,c.r,c.g,c.b,1)
 }
 const ix=geometry.index
 for(let j=0;j<(ix?ix.count:p.count);j+=3){
   for(let k of [j,j+2,j+1])i.push(start+(ix?ix.getX(k):k))
 }
}
function box(x,y,z,w,h,d,c,style='enamel',yaw=0,rx=0,rz=0){
 put(cube,c,frame(x,y,z,yaw,rx,rz).scale(vector(w,h,d)),style)
}
function rod(a,b,r,c,top=r,style='enamel',sides=12){
 let A=vector(...a),B=vector(...b),d=B.clone().sub(A),h=d.length()
 let rot=new T.Quaternion().setFromUnitVectors(vector(0,1,0),d.normalize())
 put(new T.CylinderGeometry(top,r,h,sides),c,new T.Matrix4().makeRotationFromQuaternion(rot).setPosition(A.lerp(B,.5)),style)
}
function cyl(x,y,z,r,h,c,r2=r,style='enamel',sides=12){rod([x,y,z],[x,y+h,z],r,c,r2,style,sides)}
function beam(a,b,w,h,c,style='enamel'){
 const A=vector(...a),B=vector(...b),d=B.clone().sub(A),len=d.length()
 const q=new T.Quaternion().setFromUnitVectors(vector(0,1,0),d.normalize())
 put(cube,c,new T.Matrix4().compose(A.lerp(B,.5),q,vector(w,len,h)),style)
}
function tile(x,y,z,w,d,c,style='ink',yaw=0,uv){
 put(sheet,c,frame(x,y,z,yaw,-PI/2).scale(vector(w,d,1)),style,uv)
}
function face(x,y,z,w,h,c,style='ink',shade=null){
 put(sheet,c,frame(x,y,z).scale(vector(w,h,1)),style,null,shade)
}
function oval(x,y,z,w,h,c,style='ink'){
 put(circle,c,frame(x,y,z).scale(vector(w/2,h/2,1)),style)
}
const frames={
 title:[0,0,2048,512],badge:[0,512,512,512],meal:[512,512,512,512],
 drive:[1024,512,512,256],open:[1024,768,512,256],drink:[1536,512,512,512]
}
function poster(name,x,y,z,w,h,round=false){
 const [u,v,a,b]=frames[name],gap=2.5
 put(round?circle:sheet,white,frame(x,y,z).scale(vector(round?w/2:w,round?h/2:h,1)),'signage',
   [(u+gap)/2048,1-(v+b-gap)/1024,(a-2*gap)/2048,(b-2*gap)/1024])
}
function plaster(x,y,z,w,h,d,color=cream){box(x,y,z,w,h,d,rgb(color).multiplyScalar(1.20),'plaster')}
function ao(x,z,w,d,y=.018){tile(x,y,z,w,d,black,'contact')}
function band(x,y,z,w,h,d,col){box(x,y,z,w,h,d,col)}
function ramp(x0,x1,z0,z1,y0,y1,col,style='cement'){
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([x0,y0,z0,x1,y0,z0,x1,y1,z1,x0,y1,z1],3))
 g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals()
 put(g,col,new T.Matrix4(),style)
}
let seed=417771
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const cream=0xffe2c9, pale=0xffefd7, clay=0xde3921, chile=0xb1261b, burgundy=0x771a16, ochre=0xf9ab1b,
   turquoise=0x048387, navy=0x092848, blue=0x0059a2, chrome=0xafb4b1, putty=0xd8ccb5,
   sidewalk=0xded9ca,seal=0x88827a, rubber=0x292b32
const wall=9.2,D=10.8,strip=3.36,high=5.48,low=.155
// Load-bearing box has a real recessed entrance. The collision outline follows
// its two returns, leaving the door alcove and all parking spaces clear.
plaster(0,2.705,-(D+1.66)/2,18.4,5.49,D-1.66)
plaster(-2.87,1.66,-.83,12.66,3.4,1.66)
plaster(8.02,1.66,-.83,2.36,3.4,1.66)
plaster(0,4.403,-.83,18.4,2.154,1.66)
obstacle(0,-(D+1.66)/2,18.4,D-1.66,.06)
obstacle(-2.87,-.83,12.66,1.66,.04)
obstacle(8.02,-.83,2.36,1.66,.04)
function parapet(){
 const steps=[[-9.2,-6.64,6.05],[-6.64,-2.51,high],[-2.51,2.51,6.29],[2.51,6.64,high],[6.64,9.2,6.05]]
 for(const [i,[a,b,height]] of steps.entries()){
  let w=b-a, x=(a+b)/2
  if(height>high)plaster(x,(high+height)*.5,-.182,w,height-high,.364)
  band(x,height-.019,-.159,w+.064,.145,.53,chile)
  band(x,height+.067,-.159,w+.1,.064,.63,clay)
  band(x,height-.109,.016,w,.045,.077,burgundy)
  if(i>0){
   const H=steps[i-1][2],mid=(H+height)/2
   band(a,mid,-.15,.15,abs(H-height)+.135,.531,clay)
   band(a,mid,.121,.156,abs(H-height)+.156,.04,chile)
  }
 }
 // Upper head flashing and kick plate run under the lettering.
 band(0,strip+.045,.058,18.64,.189,.207,clay)
 band(0,strip-.07,.03,18.67,.062,.178,burgundy)
 band(0,strip+.161,.045,18.67,.046,.224,0xec5334)
 for(let [a,b] of [[-9.2,3.46],[6.84,9.2]]){
  plaster((a+b)*.5,.337,.03,b-a,.43,.09,0xd9b09a)
  band((a+b)*.5,.555,.043,b-a,.051,.107,0xefc9ac)
 }
}
parapet()
// Portal. Deep blue glass catches the environment on top of a tinted gradient.
function pane(x,y,z,w,h,c1,c2){
 const a=rgb(c1),b=rgb(c2)
 face(x,y,z,w,h,c1,'glass',v=>a.clone().lerp(b,v+.5))
}
function windowUnit(x,y,w,h,ad=null){
 const half=w*.5
 box(x,y,.028,w+.115,h+.1,.077,0x7f5140)
 box(x,y,.078,w+.025,h+.045,.097,navy)
 pane(x,y,.132,w-.063,h-.077,0x0063bb,0x008eef)
 face(x-w*.5+.063,y,.138,.022,h-.085,0x2b7abb)
 face(x,y+h*.45,.137,w-.07,.076,0x053b69)
 for(let s of [-1,1]){
   band(x+s*(half-.019),y,.146,.036,h+.02,.055,0x104a75)
   band(x+s*(half+.055),y,.09,.048,h+.06,.108,0xecc4a8)
 }
 band(x,y-h/2-.021,.126,w+.29,.166,.317,clay)
 band(x,y-h/2-.108,.092,w+.212,.049,.233,0xb66345)
 face(x,y-h/2-.167,.009,w+.152,.083,0xbb886b,'ink',v=>rgb(cream).lerp(rgb(0xac775a),v+.5))
 band(x,y+h/2+.017,.109,w+.22,.138,.248,clay)
 for(let s of [-1,1])band(x+s*w*.255,y+h/2+.107,.106,w*.53+.12,.094,.26,clay)
 for(let s of [-1,1])box(x+s*(w+.23)*.25,y+h/2+.14,.11,(w+.23)*.504,.077,.26,clay,'enamel',0,0,-s*.094)
 if(ad){band(x,y-.08,.159,w*.84,w*.84,.016,0xffefd7);poster(ad,x,y-.08,.174,w*.79,w*.79)}
}
for(let x of [-5.81,-3.86,-1.91,.04,1.99])windowUnit(x,1.842,1.054,1.781)
windowUnit(-7.968,1.808,1.385,2.235,'meal')
// Glass double doors, reveal, push rails, transom and the blue wainscot.
at(5.15,0,-1.66,0,()=>{
 plaster(0,1.74,.027,3.38,3.14,.045,0xa67b60)
 for(let s of [-1,1])at(s*1.684,0,.83,-s*PI/2,()=>{
   face(0,2.255,.006,1.65,2.1,cream,'ink',(v,u)=>rgb(0xbd9475).lerp(rgb(0xffe2c9),(.5+u*s)*.9).multiplyScalar(.93-.35*v))
 })
 box(0,1.407,.103,2.36,2.538,.171,burgundy)
 box(0,1.419,.191,2.19,2.46,.071,clay)
 for(let s of [-1,1]){
  const x=s*.515
  box(x,1.355,.237,.941,2.25,.031,0x231f26)
  pane(x,1.454,.26,.857,1.889,0x0c1821,0x164957)
  box(x,.359,.271,.963,.279,.056,0xc12f19)
  band(x,1.113,.294,.97,.077,.073,clay)
  band(x,1.922,.294,.97,.048,.073,0x9e2716)
  band(x,.542,.294,.965,.105,.058,chrome)
  rod([s*.137,1.019,.382],[s*.137,1.595,.382],.021,chrome,.021,'metal')
  for(const h of [1.03,1.585])rod([s*.137,h,.3],[s*.137,h,.382],.019,chrome)
 }
 poster('open',-.516,1.672,.292,.706,.353)
 band(0,2.728,.115,2.52,.122,.313,chile)
 band(0,2.808,.115,2.58,.066,.347,clay)
 for(let s of [-1,1]){
  band(s*1.672,.627,.839,.074,.942,1.65,0x054686)
  band(s*1.663,1.17,.831,.088,.126,1.65,chile)
  band(s*1.662,1.245,.833,.088,.025,1.65,ochre)
  band(s*1.432,.627,.075,.50,.942,.07,0x08497f)
  band(s*1.434,1.17,.086,.507,.126,.063,chile)
  band(s*1.632,1.722,1.66,.128,3.18,.114,0xce3520)
 }
 box(0,3.291,.845,3.36,.075,1.65,0xe2c5a1)
 cyl(0,3.241,.898,.176,.052,0x414441)
 cyl(0,3.231,.898,.138,.013,0xffe8ab)
 box(0,.131,.923,3.395,.084,1.98,0xd6b094)
 tile(0,.181,.656,2.244,.723,0x453835)
})
// A deep, enamelled light box with wraparound red returns.
function marquee(width,y,z){
 const h=width/4
 box(0,y-.146,.042,width+.324,h+.22,.072,0x994330)
 face(0,y-h/2-.316,.17,width+.095,.113,burgundy,'ink',v=>rgb(clay).lerp(rgb(0x630f0b),v+.5))
 box(0,y-.067,z-.08,width+.28,h+.19,.42,burgundy)
 box(0,y,z+.018,width+.21,h+.176,.387,clay)
 box(0,y,z+.206,width+.067,h+.05,.054,0xed8919)
 poster('title',0,y,z+.24,width,h)
 for(let s of [-1,1])for(let yy of [-1,1])oval(s*(width/2+.069),y+yy*(h/2+.042),z+.218,.034,.034,0xe47845)
}
marquee(8.41,4.635,.276)
// The side elevations are visible both from the loop road and in the
// drive-through. A red folded shade sits over the serving hatch.
for(let s of [-1,1])at(s*wall,0,-D/2,s*PI/2,()=>{
  plaster(0,5.438,-.151,D,.085,.303)
  plaster(-s*1.37,5.766,-.149,8.066,.568,.292)
  for(const [x,w,h] of [[-s*1.37,8.07,6.05],[s*4.047,2.72,high]]){
    band(x,h-.029,-.093,w,.154,.352,chile)
    band(x,h+.067,-.092,w+.08,.061,.461,clay)
  }
  band(s*2.67,5.76,-.094,.144,.64,.35,chile)
  band(0,strip+.045,.042,D+.02,.19,.165,clay)
  band(0,strip-.07,.034,D+.025,.057,.163,burgundy)
  plaster(0,.342,.027,D,.42,.105,0xd9b09a)
  band(0,.55,.035,D,.046,.12,0xe9b796)
  for(let u of [-4.02,-1.97])windowUnit(s*u,1.839,1.369,1.945,u===-4.02?(s===1?'meal':'drink'):null)
  if(s===-1){
    for(let k=0;k<3;k++)windowUnit(-.125-2.025*k,1.84,1.37,1.945,k===2?'meal':null)
    box(0,4.49,.103,6.14,1.618,.268,chile)
    poster('title',0,4.49,.242,6.02,1.505)
  }else{
    at(.82,0,0,0,()=>{
      box(0,1.984,.105,2.46,1.668,.26,chile)
      box(0,1.984,.242,2.28,1.512,.09,rubber)
      for(let s of [-1,1])pane(s*.554,1.985,.297,1.067,1.377,0x0f2022,0x05415f)
      for(let s of [-1,0,1])band(s*1.112,1.971,.325,.048,1.435,.065,chrome)
      band(0,1.202,.396,2.625,.112,.774,0xb4b8ba)
      band(0,1.132,.216,2.38,.097,.396,burgundy)
      box(0,3.026,.563,3.18,.141,1.326,chile,'enamel',0,.283)
      band(0,2.811,1.171,3.194,.176,.109,clay)
      band(0,2.811,1.228,3.194,.04,.021,ochre)
      for(let s of [-1,1])beam([s*1.368,2.397,.067],[s*1.368,2.863,1.071],.055,.06,burgundy)
      poster('open',.563,2.133,.314,.731,.366)
      box(0,4.56,.098,5.786,1.521,.226,chile)
      poster('title',0,4.56,.217,5.638,1.41)
    })
    box(3.634,1.85,.07,1.347,1.347,.146,clay)
    poster('drink',3.634,1.85,.155,1.24,1.24)
    for(let x of [-1.09,2.68]){
     cyl(x,.094,.967,.093,1.143,ochre)
     cyl(x,.937,.967,.098,.091,chile)
     cyl(x,1.094,.967,.098,.091,pale)
     obstacle(x,.967,.194,.194,.097)
    }
  }
})
// Rear service door, cooling units, drains and a low flat roof.
at(0,0,-D,PI,()=>{
  band(0,5.453,-.088,18.645,.173,.386,chile)
  band(0,strip,.035,18.586,.187,.161,clay)
  box(-3,1.52,.084,2.18,2.838,.173,burgundy)
  for(let ss of [-1,1]){
    box(-3+ss*.506,1.517,.186,.988,2.68,.077,0x706860)
    box(-3+ss*.179,1.32,.25,.062,.389,.076,chrome)
    box(-3+ss*.507,2.323,.242,.55,.432,.032,rubber)
  }
  for(let u of [-7.77,7.77])rod([u,.155,.133],[u,5.496,.133],.077,chile)
  for(let u of [.77,2.73,4.69]) {
    box(u,2.51,.082,1.31,.858,.183,0x4a4037)
    for(let j=0;j<9;j++)box(u,2.147+j*.09,.178,1.261,.046,.101,0x9d9b8f,'metal',0,-.28)
  }
})
box(0,5.46,-5.417,17.715,.059,10.142,0xb0a497)
for(let [x,z] of [[4.46,-7.53],[.42,-6.11],[-4.1,-7.78]]){
 box(x,5.581,z,2.314,.227,1.833,0x796b5d)
 box(x,5.946,z,2.178,.684,1.69,0xaaa59a)
 box(x,6.326,z,2.257,.113,1.772,0xc5bfae)
 for(let dx of [-.532,.532]){
  cyl(x+dx,6.38,z,.449,.029,rubber,.447,'enamel',20)
  for(let j=-4;j<=4;j++)band(x+dx,6.415,z+j*.084,Math.sqrt(.444**2-(j*.084)**2)*2,.016,.027,seal)
 }
 for(let s of [-1,1])for(let j=0;j<7;j++)band(x,5.748+j*.068,z+.862*s,1.931,.03,.059,0x5d6163)
}
// Service bin and planter pots outside the entrance.
function yucca(x,y,z,scale=1){
  cyl(x,y,z,.253*scale,.56*scale,0xac5233,.4*scale,'plaster',14)
  cyl(x,y+.488*scale,z,.452*scale,.109*scale,0xce7139,.449*scale,'plaster',14)
  cyl(x,y+.59*scale,z,.396*scale,.012,0x3c291e)
  for(let j=0;j<24;j++){
   let a=j*2.398,r=(.14+.469*j/23)*scale,h=(1.05-.56*j/23+.23*rand())*scale
   let b=[x,y+.576*scale,z],m=[x+.343*r*cos(a),b[1]+.637*h,z+.343*r*sin(a)],t=[x+r*cos(a),b[1]+h,z+r*sin(a)]
   let w=(.046+.042*rand())*scale
   let p=[m[0]-sin(a)*w,m[1],m[2]+cos(a)*w],q=[m[0]+sin(a)*w,m[1],m[2]-cos(a)*w]
   m[1]+=.044
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute([...b,...p,...m,...q,...t],3))
   geo.setIndex([0,1,2,0,2,3,1,4,2,3,2,4]);geo.computeVertexNormals()
   put(geo,[0x578740,0x316555,0x2e6941,0x688542,0x86a055][j%5],new T.Matrix4())
  }
  ao(x,z,1.51*scale,1.28*scale,y+.007)
  obstacle(x,z,.732*scale,.732*scale,.338*scale)
}
yucca(-6.895,low,.57,.894)
yucca(3.086,low,.614,.88)
yucca(8.688,low,.564,1.10)
at(7.59,low,.608,0,()=>{
  box(0,.476,0,.71,.952,.686,0xc6b9a5)
  box(0,.896,0,.752,.348,.735,0x6f5d50)
  box(0,.914,.371,.589,.19,.016,0x221b15)
  box(0,1.098,0,.774,.088,.746,0xbca48b)
  box(0,.42,.35,.602,.686,.028,putty)
  poster('badge',0,.457,.377,.32,.32,true)
  ao(0,0,1.64,1.64,.009+low);obstacle(0,0,.71,.686,.047)
})
// Front trim lights, cast brass fittings and a drive-through direction board.
for(let x of [-8.79,-2.865,3.072,7.695]){
  box(x,2.812,.141,.124,.325,.249,0x55392d)
  band(x,2.878,.191,.286,.157,.241,0x3e3431)
  band(x,2.788,.195,.243,.046,.213,0xffe29d)
}
box(8.021,1.94,.084,1.918,1.011,.154,burgundy)
poster('drive',8.021,1.94,.171,1.826,.913)
// Painted parking lot. Two open curb cuts are linked by the full loop
// around the building, with a shallow ramp down from the entrance.
function pavement(x0,x1,z0,z1){
 tile((x0+x1)/2,.009,(z0+z1)/2,x1-x0,z1-z0,white,'tar',0,[x0/8,-z1/8,(x1-x0)/8,(z1-z0)/8])
}
pavement(-14.17,15.424,-17.85,13.57)
pavement(15.424,18.36,-17.85,7.58)
pavement(-16.65,-14.17,-17.85,-4.2)
pavement(-16.65,-14.17,2.19,13.57)
const curb=0xe7d7ba
for(let side of [-1,1]){
  let x=side*(wall+.366)
  box(x,.022,-5.45,.785,.153,11.29,sidewalk,'cement')
  box(side*(wall+.731),.062,-5.43,.073,.127,11.27,curb)
  for(let i=0;i<6;i++)tile(x,.103,-i*1.803,.733,.019,seal)
}
box(0,.034,-11.17,19.97,.153,.825,sidewalk,'cement')
box(0,.082,-11.585,19.97,.067,.063,curb)
box(0,.045,1.04,20,.22,2.24,sidewalk,'cement')
for(let x=-9;x<=9;x+=1.5)tile(x,.158,1.087,.017,2.122,seal)
for(let [a,b] of [[-10,4.16],[6.15,10]]){
 box((a+b)*.5,.078,2.238,b-a,.161,.174,curb)
 box((a+b)*.5,.066,2.325,b-a,.088,.008,0xc45238)
}
ramp(4.16,6.15,2.16,3.097,.155,.012,0xe6d7c1)
for(let q=0;q<9;q++)tile(4.33+q*.215,.161,1.956,.08,.33,0xe4a62e)
for(let x of [-10.51,10.51])tile(x,.014,-4.72,.102,11.518,0xf3c66b)
for(let i=0;i<6;i++)tile(-7.75+3.1*i,.0145,5.461,.093,5.88,0xf2ebcb)
for(let x of [-6.2,-3.1,0,3.1,6.2]){
  if(x===6.2)continue
  box(x,.068,3.199,1.644,.108,.173,0xe1ce98)
  for(let s of [-1,1])box(x+s*.472,.128,3.199,.113,.013,.173,0xb7aa95)
}
for(let i=0;i<7;i++)tile(5.347,.017,3.629+i*.715,1.267,.317,0xe3dfcd)
parked(-6.2,5.772,3)
function arrow(x,z,yaw){
 at(x,0,z,yaw,()=>{
  tile(0,.019,0,.31,2.3,0xf3df9b)
  for(let s of [-1,1])tile(s*.362,.019,.78,.291,1.181,0xf3df9b,'ink',-s*.771)
 })
}
arrow(12.327,6.363,PI)
arrow(12.327,-8.642,PI)
arrow(-11.983,4.34,0)
arrow(-.594,-14.518,-PI/2)
// Cast curb with expansion joints, kept low enough for a wheel to cross.
function edge(x,z,w,d) {
 const count=Math.ceil((w+d)/2)
 for(let i=0;i<count;i++){
  const t=(i+.5)/count-.5
  box(x+(w>d?w*t:0),.036,z+(w>d?0:d*t),w>d?w/count-.012:w,.115,w>d?d:d/count-.012,0xbab6a7,'cement')
 }
}
edge(-14.152,-1,.172,6.382)
edge(-15.366,2.208,2.55,.166);edge(-15.366,-4.216,2.55,.166)
edge(15.441,10.489,.152,5.98);edge(16.921,7.557,2.95,.16)
edge(18.398,-5.143,.168,25.438)
edge(.866,-17.841,35.12,.183)
for(let x of [-6.2,-3.1,0,3.1])ao(x,3.203,2.465,.634,.021)
// A couple of shallow concrete drainage grates, away from the stripes.
for(let x of [-13.106,14.835]){
 tile(x,.016,9.678,.487,1.168,0x403e37)
 for(let j=0;j<13;j++)tile(x,.019,9.134+.09*j,.462,.052,0x898579)
}
// Double-sided roadside pylon. Recessed enamel discs and sun-faded edging.
at(16.344,0,10.938,-.694,()=>{
  cyl(0,0,0,.512,.28,seal,.47,'cement')
  cyl(0,.243,0,.284,4.713,chile,.24,'enamel',18)
  for(const h of [.442,.716,1.876,4.321])cyl(0,h,0,.295,.098,ochre,.295)
  obstacle(0,0,.84,.84,.42)
  rod([0,5.961,-.245],[0,5.961,.245],1.684,chile,1.684,'enamel',56)
  for(let s of [-1,1])at(0,0,0,s>0?0:PI,()=>{
    rod([0,5.961,.245],[0,5.961,.311],1.593,ochre,1.593,'enamel',56)
    poster('badge',0,5.961,.329,3.068,3.068,true)
    band(0,3.455,.189,3.186,.86,.396,chile)
    poster('title',0,3.455,.395,3.092,.773)
  })
})
// Order board on the inside of the lane, out of the swept path.
at(9.254,0,1.321,.585,()=>{
  for(let s of [-1,1])cyl(.486*s,low,0,.067,1.04,0x4b3932)
  box(0,1.712,0,1.48,1.991,.198,chile)
  box(0,1.693,.102,1.353,1.897,.048,navy)
  poster('drive',0,2.278,.137,1.217,.6085)
  for(let s of [-1,1])poster(s>0?'meal':'drink',s*.314,1.593,.137,.591,.591)
  poster('open',0,1.066,.137,.773,.386)
  box(0,2.74,0,1.64,.11,.393,0x9e2420)
  obstacle(0,0,1.48,.198,.048)
})
// Pack the same data stream as the village; no per-prop scripts or extra
// scene load. Each surface is culled by CoastWorld.StreamGrove.
for(let name of ['PollosArt','PolloPaving','PolloPlaster']){
 fs.copyFileSync(__dirname+'/'+name+'.png',dest+'Art/'+name+'.png')
 data.art.push({name,repeat:name!=='PollosArt'})
}
const original=zlib.gunzipSync(fs.readFileSync(src+'World.bytes'))
assert.equal(data.parts.reduce((n,m)=>n+m.n*48+m.k*4,0),original.length)
const out=[original];let count=0
for(let [key,{v,i}] of pieces){
 assert(v.length%12===0&&i.length%3===0&&i.every(j=>j>=0&&j<v.length/12)&&v.every(Number.isFinite))
 assert(v.length/12<800000&&i.length<4000000)
 const m={model:'Grove',part:'Pollos '+key,role:'pollos-'+key,map:'',alpha:-1,cut:0,unlit:false,add:false,metal:0,rough:.82,shadow:true,kind:false,lines:false,...styles[key],n:v.length/12,k:i.length}
 data.parts.push(m); out.push(Buffer.from(new Float32Array(v).buffer),Buffer.from(new Uint32Array(i).buffer))
 count+=i.length/3
}
assert(data.parked.length===data.parkingModels.length)
fs.writeFileSync(dest+'SceneData.json',JSON.stringify(data))
fs.writeFileSync(dest+'World.bytes',zlib.gzipSync(Buffer.concat(out),{level:4}))
console.log('Pollos Hermanos',pieces.size,'materials',count,'triangles',data.city.length-blocksAt,'solids',data.parked.length-parkedAt,'cars')
