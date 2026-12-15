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
  const glints=['#ffe6b4','#ffb886','#fff6d9','#ffadc7'];
  const glass=[
    ['#473775','#bd84ad','#665286','#31284a'],
    ['#153c5b','#65becb','#467393','#27274e'],
    ['#382956','#fa9e96','#b75889','#3f3465'],
    ['#373365','#85b7dc','#55548e','#1c2852'],
    ['#28234b','#a674b7','#714b88','#3f2b57'],
    ['#193c57','#3c879f','#31507a','#1b284e']
  ];
  for(let r=0;r<10;r++) tile(0,128*r,1152,128,()=>{
    const store=r>=6, palette=glass[r%6], line=store?'#242441':'#2c2949';
    fill(0,0,1152,128,grad(128,...palette));
    // Reflections of a second skyline.
    for(let k=0;k<35;k++)fill(int(1152),50+int(54),17+int(45),80,'#18183445');
    for(let i=0;i<9;i++) tile(i*128,0,128,128,()=>{
      const lit=rnd()<(store?.58:.16);
      if(lit){
        fill(1,0,126,128,grad(112,'#ab6c74',glints[int(4)],'#dc877a','#7c4564'));
        fill(1,8,126,3,'#fff2bb');
        fill(5,12,25,114,'#ffe9c749');
        fill(100,12,25,114,'#702d5242');
        for(let x=8;x<28;x+=6)fill(x,9,2,114,'#fff0ab5e');
      } else {
        fill(0,0,63,128,rnd()<.5?'#51266044':'#ffdbed21');
        if(rnd()<.55){
          g.fillStyle='#ffe4ee21';g.beginPath();g.moveTo(104,0);g.lineTo(119,0);
          g.lineTo(53,128);g.lineTo(39,128);g.fill();
        }
      }
      if(store){
        fill(1,2,128,25,'#192045af');
        fill(8,11,110,3,lit?'#ffd585':'#89faff');
        for(let j=0;j<3;j++)fill(int(112),79+int(23),15+int(31),40,'#261a36a8');
        fill(1,24,128,4,line);fill(55,65,3,15,'#ffd8b4');fill(70,65,3,15,'#ffd8b4');
      }
      fill(61,0,4,128,line);fill(65,0,1,128,'#ffffff56');
      fill(0,0,5,128,line);fill(124,0,4,128,line);fill(6,0,2,128,'#fffad960');
      fill(0,0,128,5,line);fill(0,122,128,6,line);
      fill(0,115,128,3,'#ffe1d052');
    });
  });
  const hotels=['SOLARA','MARIS','PALOMA','COVE','LUCIA','VIENTO','LAGO','BRISA','HOTEL','HOTEL','HOTEL','HOTEL','HOTEL','HOTEL'];
  const neon=['#ff3886','#27e9ea','#ffa336','#bb77ff','#ff5c67','#5bfdd7'];
  const tubes=['#fff1f6','#e4ffff','#fff4b7','#ffddff','#ffeccf','#e2fff2'];
  for(let n=0;n<14;n++) tile(1152+(n%7)*128,768*~~(n/7),128,768,()=>{
    const c=neon[(n<8?n:n-8)%6],tube=tubes[(n<8?n:n-8)%6],name=hotels[n];
    fill(0,0,128,768,grad(768,'#291942','#40204c','#21183c'));
    for(let x of [9,116]){fill(x-4,9,10,750,c+'80');fill(x,9,3,750,c)}
    word('✦',64,58,'bold 71px serif',tube,16,c);
    for(let p=0;p<name.length;p++){
      word(name[p],64,90+(p+.5)*580/name.length,'bold 84px Arial, sans-serif',tube,21,c,88);
    }
    for(let x=0;x<3;x++)fill(26+x*7,704+x*13,76-x*14,5,c);
  });
  for(let n=0;n<8;n++) tile(1024*(n%2),1536+128*~~(n/2),1024,128,()=>{
    const c=neon[n%6],tube=tubes[n%6];
    fill(0,0,1024,128,grad(128,'#261a40','#40224b','#181a37'));
    for(let y of [9,116])fill(6,y,1012,3,c);
    for(let l=0;l<3;l++){
      let w=l===1?128:88;fill(40,50+l*14,w,4,c);fill(984-w,50+l*14,w,4,c);
    }
    word(hotels[n].split('').join(' '),512,69,'bold 96px Arial, sans-serif',tube,21,c,655);
  });
  for(let n=0;n<2;n++)tile(576*n,1280,576,256,()=>{
    fill(0,0,576,256,grad(256,'#30184c','#a4378f','#ff765f','#fcaf50'));
    g.fillStyle='#ffed84';g.beginPath();g.arc(391,150,115,0,7);g.fill();
    for(let y=134;y<247;y+=17)fill(270,y,245,3+(y-134)*.06,'#fa7366');
    g.fillStyle='#27153d';
    for(let k=0;k<3;k++){
      g.save();g.translate(k===0?12:k===1?531:469,k===0?80:k===1?54:142);
      g.rotate(k<1?.32:-.23);
      fill(-4,0,10,230,'#241537');
      for(let j=0;j<9;j++){
        g.save();g.rotate(-2.43+j*.6);
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(39,-56,94,2);
        g.quadraticCurveTo(35,-23,0,8);g.fill();g.restore();
      }
      g.restore();
    }
    fill(0,204,576,52,'#27153d');
    word(n?'PALM':'WAVE',284,83,'italic 1000 124px Arial, sans-serif','#fffaca',10,'#d90378',460);
    word(n?'RUSH':'98.6',296,166,'italic 1000 115px Arial, sans-serif','#39fff7',14,'#190763',422);
    word(n?'S U N S E T   S E R I E S':'L A T E    T I D E',288,233,'bold 22px Arial, sans-serif','#ffbbdb');
  });
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const solid=new THREE.MeshLambertMaterial({vertexColors:true});
  const paint=new THREE.MeshBasicMaterial({vertexColors:true,map:tex});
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
    if(mat===solid)geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,mat);
    mesh.castShadow=mesh.receiveShadow=mat===solid;
    scene.add(mesh);
  }
  function vertex(b,x,y,z,c,v){
    b.p.push(x,y,z);b.c.push(c.r*v,c.g*v,c.b*v);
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
    [0xffdeb5,0xff715f,0xfff0cb],[0xffbbca,0x46cfc7,0xffe5d0],
    [0x98e0dc,0x116d95,0xfff1cc],[0xfda99e,0xc14c78,0xffdbbb],
    [0xfce0c6,0x21b9b6,0xfff3e3],[0xb9b8e3,0x6167bd,0xffcebf],
    [0xffc979,0xd44b5b,0xffe1c3],[0xf5c6de,0x8c55af,0xffefd1]
  ];
  const skyline=[
    [0x496088,0x27345d,0x88a9ba],[0x608fa6,0x314775,0xb8d2d4],
    [0x9178a2,0x574676,0xf8b8a8],[0x69668b,0x4c3a6a,0xf5b6be],
    [0xb3a9bc,0x61537f,0xffceb1]
  ];
  const signDark=0x41284b;
  function building(bx,bz,sx,sz){
    const beachfront=bx===3&&sx>0, inner=bx===1||bx===2;
    const hotel=beachfront||rnd()<(inner?.13:.46);
    const tower=!hotel&&rnd()<(inner?.76:.41);
    const modern=!tower&&rnd()<.45;
    const featured=beachfront&&bz===5&&sz>0;
    const w=24+int(5),d=24+int(5);
    const x=-315+90*bx+sx*(29.9-w*.5),z=-315+90*bz+sz*(29.9-d*.5);
    boxes.push({x,z,w,d});
    const name=beachfront?(bz*2+(sz===1?0:1)+6)%8:int(8);
    const floors=featured?4:tower?7+int(inner?20:10):beachfront?2+int(5):3+int(5);
    const fh=tower?3.02:3.18,base=4.35,top=base+fh*floors;
    const [body,accent,edge]=tower?skyline[int(5)]:hues[beachfront?(bz*3+(sz===1?1:3))%8:int(8)];
    const round=tower?0:modern?1.16:1.62, glassColor=int(6);
    const band=(out,y,h,c,r=round)=>slab(x,z,w+out*2,d+out*2,y,h,c,r);
    band(.1,-.12,.65,accent);
    slab(x,z,w,d,.49,top-.5,body,round,.74);
    band(.25,top-.28,.57,accent);
    band(.5,top+.24,.27,edge);
    band(.88,base-.48,.5,edge);
    band(.94,base-.32,.17,accent);
    if(!tower){
      band(.42,top-.96,.23,edge);
      if(modern){
        for(let f=1;f<floors;f++){
          band(.69,base+fh*f-.25,.25,edge);
          band(.38,base+fh*f-.46,.23,accent);
        }
      }else{
        for(let f=0;f<floors;f++)band(.2,base+fh*f+.33,.16,f%2?edge:accent);
      }
    }else if(floors>12)for(let f=6;f<floors-1;f+=6)band(.35,base+f*fh,.33,edge);
    // Stepped crowns and lift overruns.
    const crown=tower?2+int(5):1.85;
    slab(x+1,z-1,w*.64,d*.63,top+.46,crown,body,0,.65);
    slab(x+1,z-1,w*.64+.42,d*.63+.42,top+crown+.35,.38,edge);
    slab(x-2,z,w*.35,d*.32,top+crown+.73,1.32,accent);
    if(tower&&floors>14){
      slab(x-1,z,1.3,1.3,top+crown+2,4,accent);
      slab(x-1,z,.26,.26,top+crown+6,7,edge);
    }
    for(let [nx,nz] of [[sx,0],[0,sz],[-sx,0],[0,-sz]]){
      const outer=nx===sx||nz===sz;
      const W=nx?d:w,L=(nx?w:d)*.5,X=x+nx*L,Z=z+nz*L;
      const face=(u,off,y,width,height,uu,vv,uw,vh,s=1)=>sheet(X+nz*u+nx*off,Z-nx*u+nz*off,nx,nz,y,width,height,uu,vv,uw,vh,s);
      const part=(u,off,y,width,depth,height,c)=>slab(X+nz*u+nx*off,Z-nx*u+nz*off,nx?depth:width,nx?width:depth,y,height,c);
      const width=W-2*round-(tower?1.2:1.6);
      const bays=Math.min(8,Math.round(width/3.12));
      const tint=(outer?1:.73)*(nz>0?.86:1);
      face(0,.022,.54,width,3.32,0,128*(6+int(4)),128*bays,128,tint);
      for(let f=0;f<floors;f++){
        const fy=base+fh*f,oy=tower?.18:modern?.16:.54;
        const r=rnd()<.2?(glassColor+2)%6:glassColor;
        face(0,.025,fy+oy,width,tower?2.65:modern?2.44:1.78,int(10-bays)*128,128*r,bays*128,128,tint*(.91+.17*rnd()));
      }
      if(!outer)continue;
      if(tower){
        const spacing=width/(floors>13?4:3);
        for(let u=-width*.5;u<width*.5+.05;u+=spacing)part(u,.17,base,.37,.43,top-base+.74,edge);
      }else if(!modern){
        part(0,.16,base,4.2,.52,top-base+1.65,body);
        part(0,.45,base,2.4,.41,top-base+2.6,accent);
        for(let u of [-.62,0,.62])part(u,.7,base,.2,.24,top-base+2.1,edge);
      }else{
        for(let f=0;f<floors;f++){
          const fy=base+fh*f;
          part(0,.56,fy+.23,width,.16,.66,accent);
          part(0,.57,fy+.88,width+.09,.2,.095,edge);
        }
      }
      // Retail level, sheltered entry and pillars.
      for(let u of [-width*.41,-width*.19,width*.19,width*.41]){
        part(u,.27,.38,.46,.58,3.58,edge);
        part(u,.29,.24,.68,.64,.52,accent);
      }
      part(0,.72,3.45,width*.6,1.57,.3,accent);
      part(0,1.48,3.24,width*.6,.2,.34,edge);
      const front=beachfront?!!nx:(nx?sx===1:sx!==1);
      if(!tower&&(front||hotel)){
        const span=width*.64;
        part(0,1.03,3.77,span,.26,1.79,signDark);
        face(0,1.17,3.8,span-.07,1.74,(name%2)*1024,1536+128*~~(name/2),1024,128,1.38);
      }
      if(hotel&&front){
        const u=-(W*.5-round-1.77)*(nx||-nz),sw=2.15,sh=Math.min(12.65,top-4.7);
        const yy=top-sh+.69;
        part(u,.81,yy-.16,sw+.28,1.22,sh+.32,edge);
        part(u,1.46,yy-.05,sw+.12,.24,sh+.1,signDark);
        face(u,1.595,yy,sw,sh,1152+(1+name%6)*128,768,128,768,1.55);
        // Perpendicular blade, legible even from the middle of the road.
        const sx2=nz||0,sz2=nx||0;
        const cx=X+nz*u+nx*.81,cz=Z-nx*u+nz*.81;
        for(let side of [-1,1])sheet(cx+side*sx2*(sw*.5+.15),cz+side*sz2*(sw*.5+.15),sx2*side,sz2*side,yy,1.2,sh,1152+128*(name%7),768*~~(name/7),128,768,1.48);
      }
      if((featured&&nz===1)||(!beachfront&&!tower&&front&&rnd()<.21)){
        const offset=featured?3:0;
        for(let u of [-5,5])part(offset+u,-2,top+.52,.29,.34,4.7,signDark);
        part(offset,-2,top+3.48,16.48,.44,7.38,signDark);
        face(offset,-1.76,top+3.57,16.18,7.2,featured?0:int(2)*576,1280,576,256,1.15);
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
