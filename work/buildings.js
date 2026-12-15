/* Painted glass, marquees and rooftop signs share one atlas. */
function buildCity(scene) {
  let seed = 79414;
  const rnd = () => (seed = Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const int = n => Math.floor(rnd()*n);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const g=canvas.getContext('2d');
  const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  function grad(h,...colors) {
    const v=g.createLinearGradient(0,0,0,h);
    colors.forEach((c,i)=>v.addColorStop(i/(colors.length-1),c));
    return v;
  }
  function tile(x,y,w,h,f) {
    g.save();g.translate(x,y);
    g.beginPath();g.rect(0,0,w,h);g.clip();f();g.restore();
  }
  function word(t,x,y,font,c,blur=0,halo=c,width=2000) {
    g.save();
    g.textAlign='center';g.textBaseline='middle';g.font=font;g.fillStyle=c;
    g.shadowColor=halo;g.shadowBlur=blur;g.fillText(t,x,y,width);
    if(blur){g.shadowBlur=blur*.33;g.fillText(t,x,y,width)}
    g.restore();
  }
  // Diffuse glass carries linework, blinds, interior details and an attenuated
  // reflection. Each horizontal strip has 12 independent window bays.
  function tree(x,y,s,c) {
    g.save();g.translate(x,y);g.scale(s,s);g.lineWidth=2.1;
    g.fillStyle=g.strokeStyle=c;
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-5,21,-2,55);g.stroke();
    for(let j=0;j<9;j++){
      g.save();g.rotate(-2.32+j*.53);g.scale(.64+rnd()*.47,.96);
      g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(11,-17,30,0);
      g.quadraticCurveTo(12,-10,3,3);g.fill();g.restore();
    }
    g.restore();
  }
  const tones=[
    ['#2d373d','#647a8b','#879ca6','#384348'],
    ['#313b40','#4e626a','#7198a7','#343f47'],
    ['#202a2f','#435059','#6f7d7d','#282f32'],
    ['#364951','#8196a4','#a0b0ba','#546571'],
    ['#413e39','#616565','#7b8485','#464449'],
    ['#202c35','#384a55','#5a6f7c','#293034']
  ];
  for(let r=0;r<10;r++)tile(0,r*128,1536,128,()=>{
    const store=r>=6,blind=!store&&r!==5,frame=store?'#282b28':r%2?'#afb1ac':'#393d3b';
    fill(0,0,1536,128,grad(128,...tones[r%6]));
    for(let j=0;j<25;j++){
      let x=int(1500),y=61+int(52),w=23+int(82);
      fill(x,y,w,122,'#1c222651');
      for(let k=y+4;k<120;k+=5)fill(x+1,k,w-3,1.8,'#1018204a');
    }
    for(let j=0;j<10;j++)tree(int(1500),62+int(54),.55+rnd()*.6,'#1523215e');
    for(let i=0;i<12;i++)tile(i*128,0,128,128,()=>{
      fill(0,0,128,128,rnd()<.5?'#0a0d1028':'#ddeafa10');
      if(blind&&rnd()<.77) {
        let w=rnd()<.44?52:12+int(16);
        for(let p of [-1,1]){
          let a=p===1?5:124-w;
          fill(a,2,w,123,rnd()<.5?'#e7dcc671':'#b3b9b644');
          for(let j=0;j<w;j+=3)fill(a+j,3,rnd()*2,123,rnd()<.5?'#161c1c44':'#fefefc45');
        }
      }
      if(blind&&rnd()<.42){
        let b=16+int(90);
        fill(5,3,118,b,'#b9b8a88a');
        for(let p=4;p<b;p+=4)fill(5,p,118,1.7,'#18252e47');
        fill(5,b,118,2,'#1317188a')
      }
      if(store){
        fill(0,0,128,128,'#0c13186b');
        for(let k=0;k<13;k++)fill(int(128),79+int(23),6+int(21),45,'#171e204a')
        fill(1,14,126,3,'#141b1a');
        if(rnd()>.5)for(let k=0;k<4;k++)fill(k*31+11,24+int(8),13,2,'#f8e3ac98')
        if((i+1)%3===0)for(let k of [56,70]){fill(k,61,2.8,18,'#acaaa7');fill(k,61,1,18,'#efefed')}
        fill(3,82,123,5,'#cad4cf47')
      }
      fill(1,1,126,128,grad(128,'#060809a6','#0f13132e','#26292301','#00020322'));
      fill(0,0,128,5,'#171814bd');fill(0,3,128,2,frame);
      fill(0,123,128,5,frame);fill(0,123,128,1,'#f8f9f0a8');
      for(let t of [0,62,124]){
        fill(t,0,4,128,frame);fill(t,0,1,128,'#15181aa8');fill(t+3,0,1,128,'#fefcfd44')
      }
      if(store||r===3)fill(0,22,128,3,frame);
    })
  });
  // Window protection railings, metal louvers and canvas shades.
  tile(0,1280,1024,128,()=>{
    fill(0,0,1024,7,'#252b28');fill(0,10,1024,4,'#42443d');
    fill(0,119,1024,6,'#353833');
    for(let j=0;j<1024;j+=12){fill(j,2,3,119,'#303432');fill(j,2,1,119,'#666864')}
    for(let j=0;j<=1024;j+=128)fill(j-3,0,7,127,'#232927');
    fill(0,0,1024,1,'#a2a198');
  });
  tile(1024,1280,256,128,()=>{
    fill(0,0,256,128,'#948e81');fill(5,4,246,119,'#343b39');
    for(let i=6;i<119;i+=8){fill(7,i,242,5,'#74746b');fill(7,i,242,2,'#999a92')}
    for(let i=8;i<247;i+=79)fill(i,5,3,119,'#b0ada3')
  });
  tile(1280,1280,256,128,()=>{
    fill(1,0,254,128,'#bdbbb2');
    for(let j=0;j<2;j++){
      g.fillStyle='#66675f';g.beginPath();g.arc(64+j*128,64,55,0,7);g.fill();
      for(let i=7;i<56;i+=4){g.strokeStyle='#a6a399';g.lineWidth=1.7;g.beginPath();g.arc(64+j*128,64,i,0,7);g.stroke()}
      fill(8+j*128,62,111,3,'#b4b5b4');fill(62+j*128,8,3,111,'#b4b5b4');
    }
  });
  const fronts=['SOLARA','MARIS','PALOMA','COVE','VICENZA','HARBOR','SANTA ANA','BRISA'];
  const baseColors=['#244047','#2b3630','#4c3b34','#3b4143','#754432','#21404e','#373b3d','#3b4e3f'];
  for(let j=0;j<8;j++)tile(1024*(j%2),1536+Math.floor(j/2)*128,1024,128,()=>{
    fill(0,0,1024,128,grad(128,'#262a27',baseColors[j],baseColors[j]));
    fill(0,122,1024,2,'#9e9174');
    word(fronts[j].split('').join(' '),512,59,'bold 67px Georgia','#f3e9d4',2,'#131c25',761);
    word(['B E A C H    H O T E L','B A R   &   G R I L L','S E A S I D E    S U I T E S','C O F F E E    R O A S T E R S','R I S T O R A N T E','B E A C H    C L U B','B O U T I Q U E','B E A C H    R E S O R T'][j],512,103,'bold 19px Arial','#c0b496');
  });
  for(let j=0;j<4;j++)tile(1536+j*128,0,128,768,()=>{
    const name=['HOTEL','SUITES','CAFE','HOTEL'][j];
    fill(0,0,128,768,baseColors[j]);
    for(let u of [7,119])fill(u,4,2,760,'#b29e78');
    for(let i=0;i<name.length;i++)word(name[i],64,66+(i+.5)*628/name.length,'bold 81px Georgia','#efe7d2');
    for(let u of [35,64,92])word('✧',u,43,'30px serif','#c4ac74');
  });
  tile(1536,768,512,256,()=>{
    fill(0,0,512,256,grad(256,'#0a1419','#193138','#111f27'));
    g.save();g.translate(393,126);g.rotate(-.29);
    fill(-60,-192,120,384,'#7a7669');
    for(let j=-160;j<160;j+=12){fill(-53,j,106,9,'#404448');fill(-51,j,19,9,'#94978e');fill(33,j,19,9,'#a5a698')}
    for(let [i,c] of [[96,'#dbd5be'],[93,'#656764'],[88,'#929b98'],[82,'#10222d']]){
      g.beginPath();g.fillStyle=c;g.arc(0,0,i,0,7);g.fill();
    }
    for(let j=0;j<60;j++){g.rotate(Math.PI/30);fill(-1,-79,j%5?1:3,j%5?4:14,'#f9edca')}
    g.rotate(-1.07);fill(-2,-50,4,62,'#dda874');g.rotate(2.44);fill(-2,-68,4,78,'#faf3cd');g.restore();
    word('VERDI',153,103,'53px Georgia','#f5eacc');
    word('S W I S S    C O L L E C T I O N',153,153,'14px Arial','#e4d5b4');
    word('1 9 4 9',153,195,'14px Georgia','#c1b28e');
  });
  tile(1536,1024,512,256,()=>{
    fill(0,0,512,256,grad(256,'#566f87','#adc6c9','#fbedd7'));
    fill(0,163,512,120,'#3e7885');
    for(let j=0;j<240;j++)fill(int(512),165+int(92),int(54),rnd()*2,'#ebf8ee68');
    tree(427,122,3.4,'#162f30');tree(482,142,2.5,'#162f30');
    word('WAVE',163,70,'italic bold 79px Arial','#122b31');
    word('98.6',173,135,'italic bold 57px Arial','#2b4346');
    word('L A T E    T I D E',162,212,'bold 25px Arial','#fff9de');
  });
  for(let j=0;j<8;j++)tile(192*j,1408,192,128,()=>{
    fill(0,0,192,128,baseColors[j]);
    for(let k=0;k<192;k+=24){fill(k,0,4,128,'#00000033');if(j%2===0)fill(k+5,0,9,128,'#efe1c1')}
    fill(0,0,192,128,grad(128,'#0000008a','#00000000','#00050234'))
  });
  // Tiled textured render with irregular sun bleaching and fine aggregate.
  const plaster=document.createElement('canvas');plaster.width=plaster.height=512;
  const a=plaster.getContext('2d'),im=a.createImageData(512,512);
  for(let i=0;i<im.data.length;i+=4){
    let x=i/4%512,y=(i/2048)|0;
    let k=240+17*(rnd()+rnd()-1)+Math.sin(x*.049+Math.sin(y*.013))*3+Math.cos(y*.049+x*.023)*3+rnd()*4;
    im.data[i]=im.data[i+1]=im.data[i+2]=k;im.data[i+3]=255;
  }
  a.putImageData(im,0,0)
  for(let j=0;j<200;j++){
    a.fillStyle='rgba(85,74,58,'+rnd()*.046+')';a.fillRect(int(512),int(512),2+int(16),int(188));
  }
  const stucco=new THREE.CanvasTexture(plaster);stucco.colorSpace=THREE.SRGBColorSpace;
  stucco.wrapS=stucco.wrapT=THREE.RepeatWrapping;stucco.anisotropy=2;
  const gardenSeed=seed;
  tile(1536,1280,512,256,()=>{
    fill(28,224,454,32,'#373c1c');
    for(let j=0;j<14;j++){
      let ox=48+j*32;
      for(let i=0;i<17;i++){
        g.save();g.translate(ox,241+rnd()*15);g.rotate(rnd()*2.6-1.3);
        let h=32+rnd()*(j%4?105:194);
        let c=grad(h,rnd()<.45?'#7f993c':'#91a168',rnd()<.45?'#33572e':'#5f8036','#222c17');
        g.translate(0,-h);g.fillStyle=c;
        g.beginPath();g.moveTo(0,h);g.quadraticCurveTo(-17,h*.5,3,0);g.quadraticCurveTo(14,h*.58,0,h);g.fill();
        g.strokeStyle='#d0bd8260';g.lineWidth=1.4;g.beginPath();g.moveTo(0,h);g.quadraticCurveTo(-2,h*.5,3,0);g.stroke();
        g.restore()
      }
    }
  });
  seed=gardenSeed;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const solid=new THREE.MeshLambertMaterial({vertexColors:true,map:stucco});
  const paint=new THREE.MeshLambertMaterial({vertexColors:true,map:tex,alphaTest:.34,emissive:0x050708});
  const boxes=[],colors=new Map();
  function col(c){
    if(!colors.has(c))colors.set(c,new THREE.Color(c));
    return colors.get(c);
  }
  const batch=()=>({p:[],c:[],i:[],uv:[]});
  let blocks,decals;
  function finish(b,mat){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
    if(b.uv.length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
    geo.setIndex(b.i);
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,mat);
    mesh.castShadow=mat===solid;mesh.receiveShadow=true;
    scene.add(mesh);
  }
  function vertex(b,x,y,z,c,v){
    b.p.push(x,y,z);b.c.push(c.r*v,c.g*v,c.b*v);if(b===blocks)b.uv.push((x+z)*.121,(y+x*.034)*.121);
  }
  function wall(b,x1,z1,x2,z2,y,h,c,s0=1,s1=1){
    const k=b.p.length/3;
    vertex(b,x1,y,z1,c,s0);vertex(b,x2,y,z2,c,s0);
    vertex(b,x2,y+h,z2,c,s1);vertex(b,x1,y+h,z1,c,s1);
    b.i.push(k,k+1,k+2,k,k+2,k+3);
  }
  // Flat, chamfered and rounded extrusions share the same perimeter builder.
  function slab(x,z,w,d,y,h,color,round=0,shade=1){
    const c=col(color),a=w*.5,b=d*.5;
    let points;
    if(round>0) {
      const r=Math.min(round,a,b),s=.2929*r;
      points=[[a-r,b],[a-s,b-s],[a,b-r],[a,-b+r],[a-s,-b+s],[a-r,-b],
              [-a+r,-b],[-a+s,-b+s],[-a,-b+r],[-a,b-r],[-a+s,b-s],[-a+r,b]];
    }else points=[[a,b],[a,-b],[-a,-b],[-a,b]];
    const len=points.length;
    for(let i=0;i<len;i++){
      const p=points[i],q=points[(i+1)%len];
      wall(blocks,x+p[0],z+p[1],x+q[0],z+q[1],y,h,c,shade,1);
    }
    let k=blocks.p.length/3;
    for(let p of points)vertex(blocks,x+p[0],y+h,z+p[1],c,1);
    for(let i=1;i<len-1;i++)blocks.i.push(k,k+i,k+i+1);
    k=blocks.p.length/3;
    for(let p of points)vertex(blocks,x+p[0],y,z+p[1],c,.68);
    for(let i=1;i<len-1;i++)blocks.i.push(k,k+i+1,k+i);
  }
  function sheet(x,z,nx,nz,y,w,h,u,v,uw,vh,shade=1) {
    let a=nz*w*.5,b=-nx*w*.5;
    wall(decals,x-a,z-b,x+a,z+b,y,h,col(0xffffff),shade,shade);
    const l=(u+2)/2048,r=(u+uw-2)/2048,t=1-(v+2)/2048,s=1-(v+vh-2)/2048;
    decals.uv.push(l,s,r,s,r,t,l,t);
  }
  const hues=[
    [0xe6dfd1,0xb2a08c,0xfffbf2],[0xe3dad1,0x937563,0xf7f4ea],
    [0xd8d8cc,0x7c877f,0xf6f4ed],[0xf1ebde,0xbda286,0xfffaf6],
    [0xd9c9b2,0x8d6a52,0xfff4dc],[0xd6dad5,0x819390,0xf2ede1],
    [0xe2c9b2,0xb1977c,0xfcf1dc],[0xcac9c3,0x746d65,0xf7f7f4]
  ];
  const skyline=[
    [0x839397,0x424d52,0xd6d7d2],[0xc6c3bc,0x5f6461,0xecebe3],
    [0xb5b6b2,0x484c4c,0xdce2e1],[0xd2c5b1,0x7e756c,0xece8dd]
  ];
  const signDark=0x353837;
  function building(bx,bz,sx,sz){
    const beachfront=bx===3&&sx>0,inner=bx===1||bx===2;
    const seq=bz*2+Number(sz>0),featured=beachfront&&seq===11;
    const hotel=beachfront||rnd()<(inner?.16:.38);
    const tower=!hotel&&rnd()<(inner?.66:.31);
    const modern=tower||(!hotel&&rnd()<.42);
    const balcony=hotel&&(beachfront?![1,5,9,11,14].includes(seq):rnd()<.6);
    const w=24+int(5),d=24+int(5);
    const x=-315+90*bx+sx*(29.9-w*.5),z=-315+90*bz+sz*(29.9-d*.5);
    boxes.push({x,z,w,d});
    const name=beachfront?(seq+4)%8:int(8);
    const floors=beachfront?[8,4,11,6,14,4,10,7,15,5,9,4,6,13,5,11][seq]:
      tower?7+int(inner?16:8):hotel?4+int(6):2+int(5);
    const fh=tower?3.31:3.18,base=4.46,top=base+fh*floors;
    const [body,accent,edge]=tower?skyline[int(4)]:hues[beachfront?(seq*3+2)%8:int(8)];
    const round=(modern||balcony||rnd()<.58)?0:1.17,glassColor=tower?int(3)+3:int(4);
    const band=(out,y,h,c,r=round,shade=1)=>slab(x,z,w+out*2,d+out*2,y,h,c,r,shade);
    band(.12,-.12,.63,accent,round,.46);
    slab(x,z,w,d,.48,top-.48,body,round,.67);
    band(.23,top-.27,.45,edge);
    band(.36,top+.17,.1,accent);
    band(.58,base-.48,.43,edge,round,.59);
    band(.65,base-.09,.1,accent);
    if(tower)for(let f=6;f<floors;f+=6)band(.32,base+f*fh-.32,.34,edge);
    const crown=tower?2.4+rnd()*3.9:1.8;
    slab(x+1,z-1,w*.57,d*.51,top+.22,crown,body,0,.61);
    slab(x+1,z-1,w*.57+.34,d*.51+.34,top+crown+.15,.23,edge);
    if(tower&&floors>11){
      slab(x-1,z,.82,.82,top+crown+.38,3,accent);
      slab(x-1,z,.15,.15,top+crown+3.33,5,signDark);
    }
    const fanX=x+w*.36,fanZ=z+d*.35;
    slab(fanX,fanZ,3.68,2,top+.26,1.74,0xa5a8a3);
    slab(fanX,fanZ,3.83,2.16,top+1.96,.19,0xdddbd3);
    sheet(fanX,fanZ+1.016,0,1,top+.46,3.39,1.44,1280,1280,256,128,.98);
    sheet(fanX+1.852,fanZ,1,0,top+.52,1.84,1.32,1024,1280,256,128,.91);
    for(let [nx,nz] of [[sx,0],[0,sz],[-sx,0],[0,-sz]]){
      const outer=nx===sx||nz===sz;
      const W=nx?d:w,L=(nx?w:d)*.5,X=x+nx*L,Z=z+nz*L;
      const face=(u,off,y,width,height,uu,vv,uw,vh,s=1)=>sheet(X+nz*u+nx*off,Z-nx*u+nz*off,nx,nz,y,width,height,uu,vv,uw,vh,s);
      const part=(u,off,y,width,depth,height,c,shade=1)=>slab(X+nz*u+nx*off,Z-nx*u+nz*off,nx?depth:width,nx?width:depth,y,height,c,0,shade);
      const width=W-2*round-(tower?1.2:1.72);
      const bays=Math.min(8,Math.round(width/3.36)),bay=width/bays;
      const tint=(outer?1.08:.83)*(nx>0?1.24:1);
      const terrace=balcony&&outer&&(nx!==0||floors<9);
      const broken=!(modern||terrace);
      face(0,.028,.48,width,3.53,0,128*(6+int(4)),128*bays,128,.96*tint);
      for(let f=0;f<floors;f++){
        const fy=base+fh*f,oy=tower?.12:terrace?.11:modern?.4:.65;
        const r=rnd()<.16?(glassColor+2)%6:glassColor;
        if(broken){
          for(let j=0;j<bays;j++){
            let u=-width*.5+bay*(j+.5),s=tint*(.84+.29*rnd()),bw=bay*.67;
            face(u,.026,fy+oy,bw,1.84,int(12)*128,128*r,128,128,s)
            if(outer&&f<3&&rnd()<.13){
              part(u,.175,fy+.28,1.14,.4,.51,0xcbcac1,.66);
              face(u,.381,fy+.32,1.07,.427,1280,1280,256,128,.93);
            }
          }
        }else{
          face(0,.025,fy+oy,width,tower?2.86:terrace?2.55:2.04,int(13-bays)*128,128*r,bays*128,128,tint*(.89+.22*rnd()));
        }
        if(!outer)continue;
        if(terrace){
          const bw=width+.26;
          part(0,.711,fy-.21,bw,1.45,.26,edge,.66);
          part(0,1.395,fy+.025,bw,.126,.13,accent);
          part(0,1.394,fy+1.07,bw,.105,.064,signDark);
          face(0,1.39,fy+.119,bw,1,0,1280,128*bays,128,1);
          for(let side of [-1,1]) {
            let uu=side*bw*.5;
            sheet(X+nz*uu+nx*.71,Z-nx*uu+nz*.71,nz*side,-nx*side,fy+.036,1.3,1.042,0,1280,168,128,.88)
          }
        }else if(!tower&&f>0&&(!broken||beachfront)){
          part(0,.067,fy-.08,width+.36,.31,.16,edge,.59);
        }
      }
      if(!outer)continue;
      if(terrace){
        part(0,.73,top-.26,width+.44,1.61,.37,edge,.75);
        for(let n=0;n<=bays;n+=2){
          let u=(n/bays-.5)*width;
          part(u,.55,base,.25,1.24,top-base-.27,edge,.66);
        }
      }else if(tower){
        for(let n=0;n<=bays;n++){
          let u=(n/bays-.5)*width;
          part(u,.108,base,.31,.42,top-base+.18,n%2?body:edge,.79)
        }
      }else if(!modern&&rnd()<.46){
        for(let side of [-1,1])part(side*(width*.5+.14),.08,base,.27,.32,top-base,edge,.66)
      }
      // Shaded concrete entrances, awnings and angled shop canopies.
      const front=beachfront?!!nx:(nx?sx===1:sx!==1);
      if(hotel||front&&!tower)for(let side of [-1,1]){
        let u=width*(beachfront?.33:.39)*side,b=hotel?3.51:2.65;
        part(u,1.17,.149,b,.88,.56,0xc2bfb2,.48);
        part(u,1.17,.68,b+.07,.94,.095,edge,.74);
        part(u,1.17,.77,b-.14,.74,.06,0x4a4236);
        for(let t of [-1,0,1])face(u+.054*t,1.17+t*.31,.789,b+.21,1.42+.22*t,1536,1280,512,256,1.39+t*.22);
        for(let t of [-1,1])sheet(X+nz*(u+t*(b*.5-.31))+nx*1.15,Z-nx*(u+t*(b*.5-.31))+nz*1.15,nz*t,-nx*t,.793,1.2,1.27,1572,1280,210,256,1.25);
      }
      for(let n=-2;n<=2;n++){
        let u=n*width*.25;
        part(u,.18,.2,.39,.47,3.87,edge,.48);
        if(front)part(u,.22,.2,.49,.5,.54,accent,.56)
      }
      if(!tower&&(front||hotel)){
        const awning=(beachfront?seq%3!==0:rnd()<.54);
        if(awning){
          for(let j=-1;j<=1;j++){
            let u=j*width*.336,span=width*.313;
            let ax=X+nz*(u-span*.5),az=Z-nx*(u-span*.5);
            let bx=X+nz*(u+span*.5),bz=Z-nx*(u+span*.5);
            let k=decals.p.length/3,off=1.77;
            const color=col(0xffffff);
            vertex(decals,ax+nx*off,3.08,az+nz*off,color,.88);
            vertex(decals,bx+nx*off,3.08,bz+nz*off,color,.88);
            vertex(decals,bx+nx*.05,3.89,bz+nz*.05,color,1.07);
            vertex(decals,ax+nx*.05,3.89,az+nz*.05,color,1.07);
            decals.i.push(k,k+1,k+2,k,k+2,k+3);
            let l=(name*192+2)/2048,r=(name*192+190)/2048;
            decals.uv.push(l,.251,r,.251,r,.312,l,.312);
            let bottom=Number.parseInt(baseColors[name].slice(1),16)
            part(u,1.72,2.86,span,.11,.23,bottom);
            face(u,1.782,2.868,span-.012,.217,192*name,1408,192,128,1);
            for(let side of [-1,1])part(u+side*(span*.5-.072),.91,3.038,.044,1.74,.052,signDark);
          }
        }else{
          part(0,.9,3.18,width*.69,1.86,.29,accent,.46);
          part(0,1.86,3.28,width*.694,.12,.14,edge);
        }
        let span=width*.399;
        let depth=terrace?1.61:.72,signY=terrace?3.61:3.93;
        part(0,depth,signY,span,.35,1.12,signDark);
        face(0,depth+.183,signY+.016,span-.09,1.092,(name%2)*1024,1536+128*~~(name/2),1024,128,1.4);
      }
      if(hotel&&front&&!terrace){
        const u=-(W*.5-round-.68)*(nx||-nz),sw=.93,sh=Math.min(6.22,top-5.12);
        let yy=5.16;
        const cx=X+nz*u+nx*1.16,cz=Z-nx*u+nz*1.16;
        for(let hh of [.66,sh-.57])part(u,.56,yy+hh,.12,1.12,.11,signDark);
        part(u,1.16,yy-.07,.29,sw+.15,sh+.14,accent);
        for(let side of [-1,1])sheet(cx+nz*side*.151,cz-nx*side*.151,nz*side,-nx*side,yy,sw,sh,1536+128*(name%4),0,128,768,1.39)
      }
      if((featured&&nz===1)||(!beachfront&&!tower&&front&&floors<7&&rnd()<.21)){
        const u=featured?2.8:0;
        for(let d of [-5,5])part(u+d,-2.53,top+.22,.28,.32,4.76,signDark);
        part(u,-2.53,top+2.33,14.75,.44,7.37,signDark);
        face(u,-2.298,top+2.42,14.53,7.17,1536,featured?768:768+int(2)*256,512,256,1.22);
        part(u,-2.15,top+2.2,15.22,1.24,.15,signDark);
        for(let d of [-4,-.32,3.36])part(u+d,-1.55,top+2.37,.94,.36,.17,signDark)
      }
    }
  }
  for(let row=0;row<8;row+=2)for(let colIndex=0;colIndex<4;colIndex+=2){
    blocks=batch();decals=batch();
    for(let i=colIndex;i<colIndex+2;i++)for(let j=row;j<row+2;j++){
      for(let a of [-1,1])for(let b of [-1,1])building(i,j,a,b);
    }
    finish(blocks,solid);finish(decals,paint);
  }
  return {boxes,update(){}};
}
