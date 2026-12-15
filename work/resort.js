// The inshore beach strip. Every amenity is modeled in metres, with its
// local X-axis facing the water. All static pieces share one daylight atlas.
function buildResort(scene,ground) {
  const T=THREE,pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos;
  let sd=1609;
  const rand=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)],V=(...a)=>new T.Vector3(...a);
  const boxes=[],flags=[],shade=[],c=document.createElement('canvas');
  c.width=c.height=1024;
  const g=c.getContext('2d'),fill=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  fill(0,0,1024,1024,'white');
  function text(t,x,y,w,font,color) {
    g.fillStyle=color;g.font=font;g.textAlign='center';g.textBaseline='middle';
    g.fillText(t,x,y,w);
  }
  // Enamel signs and reflective glazing.
  fill(0,0,1024,160,'#fffdf3');fill(9,8,1006,144,'#093e46');fill(16,15,992,130,'#fffdf4');
  fill(75,32,33,95,'#da462d');fill(44,63,95,33,'#da462d');
  text('BEACH PATROL',569,84,790,'900 102px Arial','#163e43');
  for(let i=0;i<4;i++){
    let x=i*256;
    fill(x,168,256,256,'#fffbef');fill(x+8,176,240,240,'#114854');fill(x+14,182,228,228,'#fffbef');
    text('PALM BAY',x+128,217,196,'900 36px Arial','#10434c');
    text('0'+(i+1),x+128,319,197,'900 165px Arial','#143e49');
    fill(x+27,392,202,7,'#e76641');
  }
  let glass=g.createLinearGradient(0,432,0,682);
  glass.addColorStop(0,'#21383c');glass.addColorStop(.3,'#577076');glass.addColorStop(.52,'#7f9b9e');
  glass.addColorStop(.55,'#496a72');glass.addColorStop(.65,'#627c7c');glass.addColorStop(.67,'#7e8077');glass.addColorStop(1,'#424640');
  fill(0,432,1024,250,glass);
  for(let i=0;i<23;i++){let x=rand()*1024;fill(x,433,rand()*39,247,'#182c3738')}
  for(let i=0;i<7;i++)fill(0,442+i*15,1024,2,'#142e3b35');
  fill(0,432,1024,42,'#17262978');
  fill(0,692,1024,224,'#f7f4eb');
  for(let i=0;i<8;i++){fill(0,692+i*28,1024,3,'#9b9185');fill(0,695+i*28,1024,2,'#d7cec6')}
  for(let i=0;i<13000;i++)fill(rand()*1024,692+rand()*218,rand()*12,rand()*1.2,'#6b655a1f');
  const atlas=new T.CanvasTexture(c);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  const mat=new T.MeshLambertMaterial({map:atlas,vertexColors:true});
  const blank=[508,975,8,8],panel=[3,694,1018,218],windows=[3,434,1007,245];
  const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry(),tube=new T.CylinderGeometry(1,1,1,7);
  const disk=new T.CylinderGeometry(1,1,1,11),ball=new T.IcosahedronGeometry(1,0),round=new T.SphereGeometry(1,8,5);
  const tapered=new T.CylinderGeometry(1,.69,1,6),dummy=new T.Object3D(),M=new T.Matrix4(),N=new T.Matrix3();
  const up=V(0,1,0),pt=V(),rgb=new T.Color(),basis=new T.Object3D();
  const batches=Array.from({length:4},()=>({p:[],n:[],u:[],c:[],i:[]}));
  let batch;
  function at(x,z,yaw=0,y=ground(x,z)){
    basis.position.set(x,y,z);basis.rotation.set(0,yaw,0);basis.updateMatrix();
    batch=batches[Math.min(3,Math.max(0,Math.floor((z+360)/180)))];
  }
  function render(geo,color,uv=blank){
    dummy.updateMatrix();M.multiplyMatrices(basis.matrix,dummy.matrix);N.getNormalMatrix(M);
    const pos=geo.attributes.position,normal=geo.attributes.normal,t=geo.attributes.uv;
    const start=batch.p.length/3,idx=geo.index;
    rgb.setHex(color);
    for(let i=0;i<pos.count;i++){
      pt.fromBufferAttribute(pos,i).applyMatrix4(M);
      batch.p.push(pt.x,pt.y,pt.z);
      pt.fromBufferAttribute(normal,i).applyMatrix3(N).normalize();
      batch.n.push(pt.x,pt.y,pt.z);
      const light=.91+.09*Math.max(0,pt.y);
      batch.c.push(rgb.r*light,rgb.g*light,rgb.b*light);
      batch.u.push((uv[0]+uv[2]*t.getX(i))/1024,1-(uv[1]+uv[3]*(1-t.getY(i)))/1024);
    }
    if(idx){for(let i=0;i<idx.count;i++)batch.i.push(start+idx.getX(i))}
    else for(let i=0;i<pos.count;i++)batch.i.push(start+i);
  }
  function put(geo,color,x,y,z,w,h,d,ry=0,rx=0,rz=0,uv){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');render(geo,color,uv);
  }
  function bar(a,b,r,color,geo=cube,depth=r){
    const va=V(...a),vb=V(...b),dir=vb.sub(va);
    dummy.position.copy(va).addScaledVector(dir,.5);
    dummy.scale.set(r,dir.length(),depth);
    dummy.quaternion.setFromUnitVectors(up,dir.normalize());
    render(geo,color);
  }
  const box=(color,...args)=>put(cube,color,...args);
  function sheet(x,y,z,width,height,dir,uv){
    put(quad,0xffffff,x,y,z,width,height,1,dir,0,0,uv);
  }
  function ao(x,z,w,d){
    let a=V(x,0,z).applyMatrix4(basis.matrix);
    shade.push([a.x,ground(a.x,a.z)+.029,a.z,w,d,basis.rotation.y]);
  }
  const cream=0xece8d8,silver=0xbabcb6,metal=0x697171,red=0xd33f22,dark=0x2e474c;
  function station(x,z,id){
    const aqua=[0x39b2af,0x65aaa2,0x4caab0,0x56a7ae][id],trim=[0x13777a,0x375f63,0x15737c,0x345d72][id];
    const deck=[1.69,2.14,1.98,2.34][id],rise=[-.03,.11,-.141,.01][id];
    at(x,z);ao(0,0,10,9);ao(.5,3.2,4.6,7.4);
    boxes.push({x,z,w:6.6,d:5.56},{x:x+.34,z:z+4.09,w:1.8,d:3.54});
    for(let i of [-1,1])for(let j of [-1,1]){
      const px=2.24*i,pz=1.94*j;
      put(tube,0x88765a,px,deck*.5-.2,pz,.158,deck+.48,.158);
      put(tube,0x73664d,px,.43,pz,.164,.07,.164);
      bar([px,.43,pz],[px-i*1.26,deck-.18,pz],.145,0x93846e);
      bar([px,.43,pz],[px,deck-.18,pz-j*1.3],.145,0x93846e);
      ao(px,pz,1.5,1.5);
    }
    for(let j of [-1,0,1])box(0x756653,0,deck-.19,j*2,6.12,.23,.155);
    box(0xb9ad97,0,deck-.077,0,6.22,.15,5.38);
    for(let j=-11;j<=11;j++)box(0xb4a58f,0,deck+.016,j*.23,6.13,.032,.222);
    for(let s of [-1,1]){
      box(cream,3.08*s,deck-.057,0,.11,.29,5.48);
      box(cream,0,deck-.057,s*2.66,6.23,.29,.109);
      for(let i=-2;i<=2;i++)box(cream,s*3,deck+.48,i*1.28,.086,1,.086);
      for(let h of [.39,.94])box(cream,s*3,deck+h,0,.092,h>.5?.12:.067,5.29);
    }
    function rail(lo,hi,off){
      for(let i=lo;i<=hi+.02;i+=(hi-lo)/3)box(cream,i,deck+.46,off,.088,1,.088);
      for(let h of [.39,.94])box(cream,(hi+lo)*.5,deck+h,off,hi-lo,.083,.104);
    }
    rail(-3,3,-2.57);rail(-3,-.5,2.57);rail(1.2,3,2.57);
    for(let s of [-1,1]){
      let a=.35+s*.82;
      bar([a,-.35,5.87],[a,deck-.07,2.64],.105,0x94836e,cube,.16);
      bar([a,.86,5.87],[a,deck+.94,2.64],.081,cream,cube,.098);
      for(let k of [0,.48,1])box(cream,a,deck*k+.3,5.85-3.22*k,.089,1.3,.086);
    }
    for(let i=0;i<10;i++){
      box(0xc6b59d,.35,deck*(i+1)/10-.06,5.64-i*.316,1.66,.113,.35);
      box(cream,.35,deck*(i+1)/10-.045,5.826-i*.316,1.67,.087,.026);
    }
    // Board-clad cabin, wraparound reflective glazing, awnings and roof.
    box(trim,-.59,deck+1.42,0,3.81,2.76,3.86);
    for(let s of [-1,1]){
      const a=-.59+s*1.922;
      box(aqua,a,deck+.615,0,.088,1.19,3.94,0,0,0,panel);
      box(aqua,-.59,deck+.615,1.95*s,3.86,1.19,.085,0,0,0,panel);
      for(let h of [.097,1.2,2.52]){
        box(cream,a,deck+h,0,.189,.087,4.03);
        box(cream,-.59,deck+h,s*1.94,4,.087,.19);
      }
      sheet(a+s*.059,deck+1.86,0,3.84,1.22,s*pi/2,windows);
      sheet(-.58,deck+1.86,s*1.987,3.81,1.22,s>0?0:pi,windows);
      for(let i=-2;i<=2;i++){
        box(cream,a,deck+1.88,i*.964,.15,1.35,.063);
        box(cream,-.59+i*.964,deck+1.88,s*1.94,.063,1.35,.157);
      }
      for(let q of [-1,1]){
        box(cream,a,deck+1.39,q*1.93,.139,2.81,.14);
        bar([a,deck+2.35,q*1.97],[a+s*.67,deck+2.76+rise*(a+.56),q*2.22],.067,cream);
      }
      box(cream,-1.72,deck+1.24,s*2.046,1.08,2.41,.068);
      box(trim,-1.72,deck+1.23,s*2.093,.96,2.27,.034);
      sheet(-1.7,deck+1.75,s*2.123,.78,1.04,s>0?0:pi,windows);
      box(silver,-1.36,deck+1.05,s*2.143,.15,.042,.08);
      box(cream,.57,deck+.737,s*2.035,1.08,.974,.083);
      sheet(.57,deck+.737,s*2.079,1.07,.963,s>0?0:pi,[id*256+3,171,250,250]);
    }
    box(cream,-.33,deck+2.94,0,5.39,.193,5.17,0,0,rise);
    box(trim,-.33,deck+3.091,0,5.53,.135,5.29,0,0,rise);
    for(let i=-6;i<=6;i++)box(0x789990,-.33,deck+3.183,i*.41,5.55,.045,.052,0,0,rise);
    if(id===0||id===3){
      // Short cap roof, with deep shade and a sea-facing sun screen.
      box(trim,-.38,deck+3.33,0,3.75,.25,3.53);
      box(cream,-.38,deck+3.49,0,4.01,.082,3.76);
      for(let j=0;j<8;j++)box(id?0xb64d36:trim,2.065,deck+2.43+j*.053,0,.082,.033,4.41,0,0,-.34);
      for(let k of [-1,1])bar([2.1,deck+2.44,k*1.86],[1.53,deck+2.31,k*1.86],.072,cream)
    }else if(id===1){
      box(aqua,.17,deck+3.48,-2.16,.79,.63,.14);
      sheet(.19,deck+3.48,-2.08,.76,.62,0,[259,171,250,250]);
    }
    for(let s of [-1,1]){
      box(cream,1.47,deck+.622,1.77*s,.083,.985,.102)
      box(trim,1.46,deck+.62,s*.64,.07,.66,.92)
      for(let j=0;j<7;j++)box(cream,1.52,deck+.37+j*.081,s*.64,.097,.039,.91,0,0,-.29);
    }
    // Equipment fixed to the lookout rail.
    for(let i=0;i<20;i++){
      const a=tau*i/20;
      box(i%5<2?cream:red,3.12,deck+.64+.397*sin(a),1.64+.397*cos(a),.157,.15,.142,0,-a,0);
    }
    box(0xcbb892,3.106,deck+.63,-.21,.076,.59,1.62);
    sheet(3.146,deck+.63,-.21,1.58,.54,pi/2,[3,3,1018,154]);
    // Orange rescue board with a white stripe, cradled along one rail.
    put(round,0xe95023,-1.15,deck+.62,-2.701,1.49,.215,.099);
    box(cream,-1.08,deck+.62,-2.8,.184,.365,.025);
    for(let i=-1;i<2;i++)put(tube,0x6b7776,-1.93+i*.14,deck+3.82,.4,.023,1.65,.023);
    const mast=deck+4.04;
    put(tube,silver,2.98,deck+2.98,-2.46,.052,5.97,.046);
    put(round,cream,2.98,mast+1.98,-2.46,.084,.084,.084);
    const fg=new T.PlaneGeometry(1.51,.84,12,4);
    const flag=new T.Mesh(fg,new T.MeshLambertMaterial({color:id%2?0xeeba34:0x1c946d,side:T.DoubleSide}));
    flag.position.set(x+2.98,ground(x,z)+mast+1.4,z-2.46);
    flag.rotation.y=1.13;flag.castShadow=true;flags.push(flag);scene.add(flag);
  }
  function sailPanel(){
    const pos=[],uv=[];
    const triangle=(a,b,c)=>{pos.push(...a,...b,...c);uv.push(0,0,0,0,0,0)};
    const strip=(a,b,c,d)=>{triangle(a,b,c);triangle(a,c,d)};
    const v=(i,r,y)=>{
      const angle=i*tau/30;
      return [cos(angle)*r,y,sin(angle)*r];
    };
    for(let i=0;i<3;i++){
      let a=v(i,.52,.411),b=v(i+1,.52,.411),c=v(i+1,1,0),d=v(i,1,0);
      triangle([0,.53,0],b,a);strip(a,b,c,d);
      strip(d,c,v(i+1,1.006,i===2?-.105:-.148),v(i,1.006,i===0?-.105:-.148));
      triangle(a,b,[0,.53,0]);strip(d,c,b,a);
      strip(v(i,1.006,i===0?-.105:-.148),v(i+1,1.006,i===2?-.105:-.148),c,d);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();return geo;
  }
  const sail=sailPanel();
  function parasol(x,z,r,color,striped){
    at(x,z,rand()*tau);
    boxes.push({x,z,w:.35,d:.35});ao(0,0,2.4,2.4);
    const ht=1.99+rand()*.19;
    put(tube,0xb4a486,0,1.23,0,.044,2.82,.044);put(tube,cream,0,ht-.32,0,.08,.14,.08);
    const c2=striped?cream:color===0x208f94?0x239c9f:color;
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      put(sail,i%2?color:c2,0,ht,0,r,r,r,a);
      if(i%2===1)bar([0,ht-.29,0],[cos(a)*r*.67,ht+.27*r,-sin(a)*r*.67],.019,silver);
    }
    put(tube,cream,0,ht+.53*r,0,.066,.118,.066);
  }
  const towels=[0x346569,0x9cb49e,0xd28765,0x9a4c3e,0x5a7e94,0xd5ba80];
  function chair(x,z,rot){
    at(x,z,rot);ao(.04,0,3.1,1.58);
    const incline=.46+.59*rand(),c=cos(incline),s=sin(incline),cushion=pick([0xe6ddca,0xf0e7d8,0x94b4b1]);
    const towel=rand()<.47?pick(towels):null;
    box(cushion,.41,.336,0,1.31,.07,.664);
    box(cushion,-.25-c*.42,.34+s*.42,0,.86,.076,.664,0,0,-incline);
    for(let side of [-1,1]){
      const z=side*.34;
      box(cream,.22,.295,z,1.79,.07,.061);
      box(cream,-.25-c*.42,.335+s*.42,z,.91,.062,.064,0,0,-incline);
      for(let x of [.86,-.465])box(silver,x,.121,z,.055,.378,.064,0,0,x>0?.35:-.35);
    }
    if(towel){
      box(towel,.026,.375,0,.54,.027,.524);
      box(towel,-.25-c*.431+s*.052,.347+s*.431+c*.052,0,.9,.022,.524,0,0,-incline);
      for(let i=1;i<4;i++)box(cream,.097+i*.055,.394,0,.023,.011,.523);
    }
  }
  function setup(x,z,color,stripes){
    let theta=(rand()-.5)*.42;
    parasol(x,z,1.41+rand()*.31,color,stripes);
    for(let side of [-1,1])chair(x+.49+side*.2,z+side*.83,theta-.11*side);
    boxes.push({x:x+.4,z,w:2.38,d:2.49});
    if(rand()<.38){
      at(x+.77,z,theta);box(pick([0x649c9a,0xa14131,0x4f7c97]),0,.169,0,.317,.376,.444);
      box(cream,0,.36,0,.345,.077,.464);box(silver,0,.253,0,.372,.033,.234);
    }
  }
  // Relaxed clothed figures, with different builds and sun hats.
  function visitor(x,z,rot){
    at(x,z,rot);ao(0,0,1.21,.94);
    const shirt=pick([0xe4dbc0,0x7f9c91,0xd56a52,0x47717b,0xc8deda,0x828fa6,0xf1c572]);
    const skin=pick([0xbe8461,0xefba97,0xcc9674,0x84523d,0x955f47]);
    const shorts=pick([0x405575,0x2b464c,0x63726b,0x534548,0xb19976]);
    const hair=pick([0x423027,0x28201c,0x4e3321,0x9e7744]);
    const h=1.66+rand()*.21,b=.9+.15*rand(),funk=rand();
    for(let side of [-1,1]){
      let dx=side*.102*b,stride=side*(funk-.42)*.26;
      put(ball,0x61564c,stride+.035,.049,dx,.135,.058,.068);
      bar([stride,.071,dx],[stride*.46,.291*h,dx],.065,skin,tapered,.059);
      bar([stride*.46,.272*h,dx],[.007,h*.536,side*.082*b],.086,skin,tapered,.08);
      bar([stride*.54,.322*h,dx],[.009,h*.535,side*.085*b],.115*b,shorts,tapered,.109*b);
      const p=[-.034,h*.788,side*.181*b],el=[(funk-.7)*.183,h*.624,side*.229*b];
      const hand=[.028+funk*.105,h*.457,side*.236*b];
      if((funk<.42&&side>0)||(funk>.82&&side<0)){el[0]=.12;el[1]=h*.64;hand[0]=.321;hand[1]=h*.665;hand[2]*=.51}
      if(funk>.48&&funk<.62){el[0]=-.13;el[1]=h*.666;el[2]*=1.41;hand[0]=.019;hand[1]=h*.562;hand[2]*=.77}
      bar(el,p,.067,skin,tapered,.067);bar(hand,el,.052,skin,tapered,.05);
      bar([el[0]*.57,h*.693,side*.214*b],p,.088,shirt,tapered,.082);
      put(ball,skin,hand[0],hand[1],hand[2],.051,.089,.044);
    }
    put(tube,shirt,0,h*.651,0,.127*b,h*.302,.192*b);
    put(ball,shirt,0,h*.778,0,.153*b,.13,.252*b);
    put(tube,skin,0,h*.854,0,.065,.19,.067);
    put(round,skin,.016,h*.923,0,.105,.147,.1);
    put(ball,hair,-.022,h*.954,0,.127,.123,.12);
    if(funk<.31){
      put(disk,0xd8bd8b,0,h*.974,0,.213,.016,.213);
      put(tube,0xbda477,0,h*.994,0,.117,.104,.116);
    }else if(funk>.64){
      put(ball,shorts,.027,h*.972,0,.123,.089,.123);
      put(ball,shorts,.131,h*.95,0,.117,.014,.101);
    }
  }
  const huts=[[-303,39],[-116,42],[148,42],[304,40]];
  huts.forEach(([z,x],id)=>station(x,z,id));
  for(let band=0;band<8;band++){
    const lo=band*90-360,anchor=huts.find(([z])=>z>lo&&z<lo+90);
    const baseColor=pick([0x1e8990,0x26878e,0x669ea5,0x1b8385,0x208f94]);
    for(let row=0;row<2;row++){
      let length=row===0?4:6,x=(row===0?28:38)+rand()*4;
      for(let k=0;k<length;k++){
        let z=lo+17+k*10+(row===0?6:0)+rand();
        if(anchor&&Math.abs(anchor[0]-z)<11&&row>0)continue;
        if(rand()<.22&&band!==6)continue;
        setup(x+rand()*.56,z,row===1&&band===6?0x208f94:baseColor,band%3===0&&row===0);
        if(row===1&&rand()<.61){
          visitor(x+1.34,z-2.15,rand()*1.4-.45);
          if(rand()<.78)visitor(x+2.44,z-2.42,pi+rand()-.4);
          // Group clearances prevent access through a gathering.
          boxes.push({x:x+1.84,z:z-2.33,w:2.16,d:1.53});
        }
      }
    }
  }
  // Shaded rental rows by the main access gate.
  for(let [x,z] of [[45.3,197],[45.3,207],[45.3,217],[45.3,227],[45.3,237],[45.3,247],[29.1,147],[29.2,156]]){
    if(boxes.some(b=>Math.abs(b.z-z)<3.5&&Math.abs(b.x-x)<3.3))continue;
    setup(x,z,0x208f94,false);
  }
  // Narrow, discontinuous wrack line above the water's edge.
  for(let k=-359;k<359;k+=3+rand()*4.6){
    if(Math.abs(k-Math.round(k/90)*90)<13||rand()<.23)continue;
    let x=typeof coastX==="function"?coastX(k)-6.31+.51*sin(k*.22):74.5+1.49*sin(k*.043)+.55*sin(k*.232);
    const count=4+rand()*10;
    for(let i=0;i<count;i++){
      const xx=x+(rand()-.5)*1.45,zz=k+(rand()-.5)*3.6;
      at(xx,zz,rand()*pi);
      put(ball,pick([0x675945,0x725e3c,0x8f7856,0x817043,0x5f5039,0x99815e]),0,.009,0,.04+rand()*.071,.014+rand()*.036,.074+rand()*.289);
    }
  }
  for(const b of batches){
    const geom=new T.BufferGeometry();
    for(const [name,a,n] of [['position',b.p,3],['normal',b.n,3],['uv',b.u,2],['color',b.c,3]])geom.setAttribute(name,new T.Float32BufferAttribute(a,n));
    geom.setIndex(b.i);
    const m=new T.Mesh(geom,mat);m.castShadow=m.receiveShadow=true;scene.add(m);
  }
  const stamp=document.createElement('canvas');stamp.width=stamp.height=96;
  const p=stamp.getContext('2d'),f=p.createRadialGradient(48,48,0,48,48,48);
  f.addColorStop(0,'#241b13a0');f.addColorStop(.52,'#33281d54');f.addColorStop(1,'#32261b00');
  p.fillStyle=f;p.fillRect(0,0,96,96);
  const aoMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),depthWrite:false,transparent:true,opacity:.68});
  const flat=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),aoMat,shade.length);
  shade.forEach(([x,y,z,w,d,rot],i)=>{
    const ax=.42*w,az=.42*d;
    const a=(ground(x+ax*cos(rot),z-ax*sin(rot))-ground(x-ax*cos(rot),z+ax*sin(rot)))/(2*ax);
    const b=(ground(x+az*sin(rot),z+az*cos(rot))-ground(x-az*sin(rot),z-az*cos(rot)))/(2*az);
    dummy.position.set(x,y,z);dummy.rotation.set(-b,rot,a,"YXZ");dummy.scale.set(w,1,d);dummy.updateMatrix();flat.setMatrixAt(i,dummy.matrix);
  });
  scene.add(flat);
  function update(t){
    for(let j=0;j<flags.length;j++){
      let flag=flags[j],geo=flag.geometry,uv=geo.attributes.uv,pos=geo.attributes.position;
      for(let i=0;i<uv.count;i++){
        const u=uv.getX(i),v=uv.getY(i),a=t*5-u*8+v*1.34+j*2.81;
        pos.setXYZ(i,u*1.49,(v-.5)*.83-.105*u+.067*u*sin(a),.194*u*cos(a)+.036*u*sin(a*2));
      }
      pos.needsUpdate=true;geo.computeVertexNormals();
    }
  }
  update(0);
  return {boxes,update};
}
