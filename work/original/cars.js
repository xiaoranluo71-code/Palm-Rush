// Palm Rush · the Kestrel and local traffic
const createCar = (() => {
  const paint = 1, glass = 2, metal = 3, lamp = 4, tail = 5;
  const tire=0x171321, ink=0x141223, black=0x090913, trim=0x332839, alloy=0xc5c6d4;
  const angles = [-1,1], pi=Math.PI;
  let cheap, shadowTex, flareTex;

  // Faceted reflections of a painted-in sunset follow the view and car yaw.
  function finish() {
    return new THREE.ShaderMaterial({
      side:THREE.DoubleSide, fog:true, vertexColors:true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{ stopLamp:{value:0} }]),
      vertexShader:`
        #include <fog_pars_vertex>
        attribute float kind;
        varying vec3 P,N,C;
        varying float surface;
        void main(){
          P=(modelMatrix*vec4(position,1.)).xyz;
          N=mat3(modelMatrix)*normal;
          C=color; surface=kind;
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <fog_pars_fragment>
        varying vec3 P,N,C;
        varying float surface;
        uniform float stopLamp;
        void main(){
          vec3 v=normalize(cameraPosition-P), n=normalize(N);
          if (dot(n,v)<0.) n=-n;
          vec3 r=reflect(-v,n), sun=normalize(vec3(.32,.23,-1.));
          float sky=smoothstep(-.09,.08,r.y), facing=dot(n,sun);
          float f=pow(1.-max(dot(n,v),0.),3.);
          vec3 direct=vec3(1.08,.67,.41)*max(facing,0.);
          vec3 diffuse=C*(vec3(.55,.48,.69)*(.85+.42*n.y)+direct);
          vec3 horizon=mix(vec3(1.,.23,.29),vec3(1.45,.64,.28),.5+.5*dot(r,sun));
          vec3 env=mix(vec3(.068,.025,.085),mix(horizon,vec3(.15,.07,.39),smoothstep(.08,.67,r.y)),sky);
          float glint=pow(max(dot(r,sun),0.),55.);
          vec3 rgb=diffuse;
          if (surface>3.5){
            rgb=C*(surface>4.5 ? 1.25+3.2*stopLamp : 1.25);
          } else if (surface>2.5){
            rgb=diffuse*.5+.85*env*C+vec3(.10)+glint;
          } else if (surface>1.5){
            rgb=mix(vec3(.012,.018,.056),env,.14+.43*f)+vec3(1.,.67,.31)*glint;
          } else if (surface>.5){
            rgb=diffuse*1.20+C*env*.35+env*(.035+f*.39)+vec3(1.,.68,.25)*glint*1.72;
          } else {
            rgb+=env*(.006+f*.026);
          }
          gl_FragColor=vec4(rgb,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`
    });
  }
  // Batch the separate body panels and details into a single mesh per moving part.
  function batch(){
    const pos=[], rgb=[], k=[], c=new THREE.Color();
    function face(a,b,d,e,t,s=0){
      c.set(t);
      for(const v of e?[a,b,d,a,d,e]:[a,b,d]){
        pos.push(...v); rgb.push(c.r,c.g,c.b); k.push(s);
      }
    }
    function box(x,y,z,w,h,l,t,s=0) {
      const p=[];
      for (let i=0;i<8;i++) p.push([x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?l:-l)/2]);
      for (const a of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]) face(...a.map(i=>p[i]),t,s);
    }
    function tube(x,y,z,r,l,t,s=0,count=16,onZ=false,caps=true) {
      const p=(i,u)=> {
        const a=i*2*pi/count,b=r*Math.cos(a),c=r*Math.sin(a);
        return onZ?[x+b,y+c,z+l*u]:[x+l*u,y+c,z+b];
      }
      for(let i=0;i<count;i++){
        face(p(i,-.5),p(i,.5),p(i+1,.5),p(i+1,-.5),t,s);
        if(caps) for(const u of [-.5,.5]) face(p(i,u),p(i+1,u),onZ?[x,y,z+l*u]:[x+l*u,y,z],null,t,s);
      }
    }
    function mesh(mat,group){
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      geo.setAttribute('kind',new THREE.Float32BufferAttribute(k,1));
      geo.computeVertexNormals();
      const result=new THREE.Mesh(geo,mat); result.castShadow=true;
      if(group) group.add(result);
      return result;
    }
    return {face,box,tube,mesh};
  }
  function stamp(glow) {
    const c=document.createElement('canvas'); c.width=256; c.height=128;
    const g=c.getContext('2d');
    if(glow){
      g.scale(2,1);
      const grad=g.createRadialGradient(64,64,0,64,64,64);
      grad.addColorStop(0,'#fff'); grad.addColorStop(.45,'rgba(255,255,255,.32)'); grad.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=grad; g.fillRect(0,0,128,128);
    }else{
      g.filter='blur(8px)';
      g.fillStyle='rgba(14,3,22,.84)'; g.fillRect(24,20,208,88);
      g.fillStyle='rgba(8,1,16,.85)'; g.fillRect(43,30,170,68);
    }
    return new THREE.CanvasTexture(c);
  }
  function label(group){
    const c=document.createElement('canvas'); c.width=320; c.height=122;
    const g=c.getContext('2d');
    g.fillStyle='#ffecca'; g.fillRect(0,0,320,122);
    g.strokeStyle='#322947'; g.lineWidth=5; g.strokeRect(4,4,312,114);
    g.fillStyle='#d52764'; g.textAlign='center'; g.font='italic bold 26px Arial'; g.fillText('•  Palm Bay  •',160,29);
    g.fillStyle='#251c39'; g.font='900 77px Arial'; g.fillText('PM RUSH',160,100,285);
    const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
    const plate=new THREE.Mesh(new THREE.PlaneGeometry(.47,.177),new THREE.MeshBasicMaterial({map,toneMapped:false}));
    plate.position.set(0,.352,2.347); group.add(plate);
  }

  function traffic(group,col,variant){
    const van=variant%4===2, hatch=variant%4===1;
    const b=batch(), {face,box,tube}=b, w=van?1.0:.92, length=van?2.28:hatch?1.92:2.12;
    const y=van?1.01:.85, top=van?2.0:hatch?1.58:1.44;
    const rear=van||hatch?length-.07:1.49, front=van?-1.87:-1.36;
    const roofZ=rear-(van||hatch?.16:.57), windZ=front+(van?.40:.66);
    box(0,.36,0,w*1.85,.32,2*length-.16,ink);
    box(0,.33+y*.5,0,w*2,y-.36,2*length,col,paint);
    box(0,.59,0,2*w+.02,.042,2*length+.02,trim);
    const bottom=w*.95, roof=w*(van?.88:.78);
    box(0,top, (windZ+roofZ)/2,2*roof,.073,roofZ-windZ,col,paint);
    for (let sign of angles) {
      face([-bottom,y,sign<0?front:rear],[bottom,y,sign<0?front:rear],[roof,top,sign<0?windZ:roofZ],[-roof,top,sign<0?windZ:roofZ],ink,glass);
      const pt=(u,v)=>[sign*(bottom+(roof-bottom)*v),y+(top-y)*v,(front+(windZ-front)*v)*(1-u)+(rear+(roofZ-rear)*v)*u];
      const part=(a,b,c,d,t,s)=>face(pt(a,c),pt(b,c),pt(b,d),pt(a,d),t,s);
      part(0,1,0,.09,col,paint); part(0,.043,.09,1,col,paint); part(.043,.456,.09,1,ink,glass);
      part(.456,.50,.09,1,ink); part(.50,.915,.09,1,van?col:ink,van?paint:glass);
      part(.915,1,.09,1,col,paint);
      box(sign*w,.88,-.75,.25,.13,.18,trim);
      for(let z of [-.645*length,.645*length]){
        tube(sign*(w-.059),.326,z,.326,.212,tire,0,10);
        tube(sign*(w+.050),.326,z,.175,.013,0x858293,3,8);
      }
      box(.65*sign,.694,length,.40,.14,.03,0xff1735,tail);
      box(.83*sign,.694,length+.017,.07,.14,.02,0xff9433,lamp);
      box(.65*sign,.694,-length,.43,.135,.035,0xffdfaa,lamp);
      box(0,.37,sign*length,w*2.02,.16,.12,ink);
    }
    box(0,.695,-length,.83,.16,.04,ink); box(0,.59,length,.38,.147,.045,0xfff1bb);
    b.mesh(cheap||(cheap=finish()),group);
    group.userData.update=()=>{};
    return group;
  }
  function sports(group,col){
    const mat=finish(), body=new THREE.Group(); group.add(body);
    const b=batch(), {face,box,tube}=b;
    const front=-1.426, rear=1.407;
    // Longitudinal sections [station, width, deck, shoulder].
    const stations=[
      [-2.31,.865,.521,.528],[-2.23,.959,.555,.587],[-2.03,1,.602,.698],
      [-1.79,1.03,.631,.787],[front,1.043,.675,.843],[-1.07,1.02,.73,.809],
      [-.88,1,.751,.79],[-.40,.978,.754,.78],[.48,.978,.76,.805],
      [.83,1.012,.77,.845],[1.08,1.063,.783,.891],[rear,1.09,.82,.923],
      [1.79,1.084,.843,.911],[2.10,1.049,.863,.896],[2.252,1,.855,.858],[2.30,.956,.823,.822]
    ];
    function at(z) {
      let i=1; while(i<stations.length-1 && stations[i][0]<z) i++;
      const a=stations[i-1],b=stations[i];
      return a.map((n,j)=>n+(b[j]-n)*(z-a[0])/(b[0]-a[0]));
    }
    const zs=stations.map(p=>p[0]);
    for(let z of [front,rear]){
      for(let i=0;i<=14;i++) zs.push(z+.412*Math.cos(i*pi/14));
      zs.push(z-.419,z+.419);
    }
    zs.sort((a,b)=>a-b);
    for (const side of angles) {
      let prev;
      for (let z of zs) {
        const [,w,h,f]=at(z), d=Math.min(Math.abs(z-front),Math.abs(z-rear));
        const y=d>.4121?.206:.349+Math.sqrt(Math.max(0,.412**2-d*d));
        const row=[
          [0,h],[w*.38,h-.006],[w*.595,h-.021],[w*.758,h*.38+f*.62-.009],
          [w*.892,f],[w*.955,f-.017],[w*.992,f-.056],[w,Math.max(f-.144,y+.016)],
          [w*.996,Math.max(y+.009,.448)],[w*.976,y],[.756,y-.012],[.756,.195]
        ].map(([x,y])=>[side*x,y,z]);
        if(prev && Math.abs(prev[0][2]-z)>.0001) {
          for(let i=0;i<row.length-1;i++) {
            const shade=i>=9 ? black:col;
            face(prev[i],prev[i+1],row[i+1],row[i],shade,i>=9?0:paint);
          }
        }
        if(z===zs[0] || z===zs[zs.length-1]){
          for(let i=0;i<row.length-1;i++) face(row[i],row[i+1],[row[i+1][0],.212,z],[row[i][0],.212,z],col,paint);
        }
        prev=row;
      }
      // Side skirts, inset brake duct and a thin belt trim.
      box(side*.916,.213,-.008,.151,.123,2.012,col,paint);
      box(side*.936,.156,0,.168,.054,2.025,ink);
      const p=(y,z,dx=.005)=>[side*(at(z)[1]+dx),y,z];
      face(p(.311,.238),p(.349,.917),p(.659,.882),p(.607,.657),black);
      for(let i=0;i<4;i++) {
        const y=.354+i*.071,z=.248+i*.095;
        face(p(y,z,.011),p(y+.016,z,.011),p(y+.053,.91,.013),p(y+.034,.91,.013),col,paint);
      }
      box(side*.981,.69,.255,.019,.032,.204,ink);
      box(side*.994,.695,.26,.015,.018,.158,0x928398,metal);
      for(const [a,d] of [[-2.24,-1.84],[-1.014,.993],[1.82,2.239]]){
        const count=6;
        for(let i=0;i<count;i++) {
          const z=a+i*(d-a)/count,q=z+(d-a)/count;
          face(p(.43,z),p(.452,z),p(.452,q),p(.43,q),ink);
        }
      }
      // Mirrors with lacquered housings and reflected glass.
      box(side*.969,.827,-.642,.234,.052,.08,ink);
      box(side*1.115,.874,-.641,.235,.119,.16,col,paint);
      box(side*1.115,.869,-.556,.207,.087,.015,ink);
      box(side*1.115,.872,-.546,.178,.065,.009,ink,glass);
      // Pop-up headlamp covers & hood vents.
      for(let j=0;j<3;j++){
        const z=-1.49+.088*j;
        const hood=(x,z)=>[side*x,at(z)[2]-.011*(x-.15)/.28+.004,z];
        face(hood(.15,z),hood(.443,z),hood(.443,z+.042),hood(.15,z+.042),trim);
      }
      for(let i=0;i<3;i++){
        const z=[-2.227,-2.03,-1.87,-1.80][i], zz=[-2.03,-1.87,-1.80][i];
        const lid=(x,z)=>{
          const [,w,h,f]=at(z);
          return [side*w*x,(h*.38+f*.62-.009)+(f-(h*.38+f*.62-.009))*(x-.758)/.134+.012,z];
        };
        face(lid(.73,z),lid(.937,z),lid(.937,zz),lid(.73,zz),i===2?trim:col,i===2?0:paint);
      }
    }
    box(0,.247,0,1.55,.187,4.45,black);
    // Greenhouse, sloped A and C pillars and black glass seals.
    const cabin=[[-1.148,.765,.759,.826,.723],[-1.065,.783,.807,.84,.739],
      [-.335,.667,1.257,.855,.753],[-.233,.661,1.297,.858,.75],
      [.465,.669,1.297,.872,.756],[.578,.684,1.249,.874,.758],
      [1.547,.814,.84,.899,.779],[1.639,.827,.807,.913,.776]];
    for(let side of angles){
      let prev;
      for(let i=0;i<cabin.length;i++){
        const [z,w,h,base,low]=cabin[i];
        const row=[[0,h],[w*.72,h-.014],[w*.927,h-.038],[w,h-.056],[w+.022,h-.077],[base,low+.018],[base+.007,low-.038]].map(([x,y])=>[x*side,y,z]);
        if(prev)for(let j=0;j<6;j++){
          const window=(i===2||i===6)&&j<2||j===4&&i>=2&&i<=5;
          const gasket=j===5||j===3&&i>=2&&i<=5;
          face(prev[j],prev[j+1],row[j+1],row[j],window||gasket?ink:col,window?glass:gasket?0:paint);
        }
        prev=row;
      }
      for (let z of [.255,.54]) {
        const p=(u,z)=>[side*(.705*(1-u)+.884*u),1.222-.456*u,z];
        face(p(0,z),p(1,z),p(1,z+.056),p(0,z+.045),ink);
      }
      // Raised rear quarter fins.
      face([side*.692,1.19,.588],[side*.849,.831,1.721],[side*.872,.788,1.618],[side*.871,.771,.555],col,paint);
    }
    // Rear window louver blades
    for(let i=0;i<7;i++){
      const z=.635+i*.129, y=1.25-(z-.578)*.421, w=.635+.125*(z-.578);
      for(let s of angles){
        const a=[0,y,z], d=[s*w,y-.04,z], e=[s*w,y-.058,z+.093], f=[0,y-.018,z+.093];
        face(a,d,e,f,0x241e35);
        face(e,f,[0,f[1]-.021,f[2]],[e[0],e[1]-.021,e[2]],black);
      }
    }
    // Integrated bumper / front lighting
    box(0,.191,-2.196,1.88,.081,.32,ink);
    box(0,.342,-2.311,1.745,.17,.028,black);
    box(0,.425,-2.326,1.72,.017,.015,trim);
    for(let s of angles){
      box(.638*s,.35,-2.333,.411,.088,.025,0xffedce,lamp);
      box(.851*s,.35,-2.327,.064,.091,.018,0xff7429,lamp);
      box(.405*s,.328,-2.331,.031,.139,.03,col,paint);
    }
    // Rear fascia and stepped diffuser.
    box(0,.201,2.218,1.926,.11,.218,ink);
    box(0,.293,2.319,1.681,.14,.031,black);
    for(let i=-3;i<=3;i++) box(i*.143,.199,2.239,.021,.136,.226,trim);
    box(0,.452,2.312,1.889,.043,.051,col,paint);
    box(0,.624,2.306,1.894,.30,.044,black);
    box(0,.35,2.327,.522,.207,.024,ink);
    for(let j=0;j<8;j++) box(0,.512+j*.032,2.331,.723,.01,.014,trim);
    for(let s of angles) {
      box(s*.637,.633,2.333,.572,.21,.017,0x65091e);
      for(let j=0;j<4;j++){
        box(s*.637,.558+.05*j,2.35,.554,.031,.016,0xff142e,tail);
        box(s*.891,.558+.05*j,2.358,.046,.026,.006,0xff7130,tail);
      }
      box(s*.399,.534,2.342,.095,.018,.014,0xffccbd,lamp);
      box(s*.508,.318,2.342,.138,.037,.019,0xd51725,tail);
      for(let x of [.676,.823]){
        tube(x*s,.231,2.308,.071,.144,alloy,metal,16,true,false);
        tube(x*s,.231,2.373,.063,.016,black,0,16,true);
      }
      // Deck wing with tapered supports.
      const strut=(y,z,x=.618)=>[s*x,y,z];
      for(let x of [.592,.647]){
        face(strut(.839,1.883,x),strut(1.035,2.003,x),strut(1.035,2.15,x),strut(.839,2.108,x),ink);
      }
      face(strut(.839,2.108,.592),strut(.839,2.108,.647),strut(1.036,2.15,.647),strut(1.036,2.15,.592),trim);
      box(s*.975,1.053,2.114,.064,.108,.353,col,paint);
      face([0,.589,2.36],[s*.106,.662,2.36],[s*.062,.662,2.36],[0,.627,2.36],alloy,metal);
    }
    box(0,1.038,2.112,1.942,.047,.28,col,paint);
    box(0,1.066,2.227,1.955,.024,.067,col,paint);
    box(0,1.021,2.255,.554,.018,.015,0xfa0926,tail);
    b.mesh(mat,body); label(body);
    const wheels=[];
    for(const side of angles){
      const wh=batch(),R=.353;
      // Sidewall and machined rim rings
      const rim=[[0,.23,tire],[-.137,.303,tire],[-.136,.328,tire],[-.113,R,black],[.107,R,tire],[.134,.333,tire],[.142,.296,tire],[.139,.269,black],[.144,.266,alloy,metal],[.146,.242,0x656577,metal],[.115,.234,black]];
      for(let j=1;j<rim.length;j++){
        const segment=(i,k)=>[rim[i][0]*side,Math.sin(k*pi/12)*rim[i][1],Math.cos(k*pi/12)*rim[i][1]];
        for(let i=0;i<24;i++){
          wh.face(segment(j-1,i),segment(j,i),segment(j,i+1),segment(j-1,i+1),rim[j][2],rim[j][3]);
        }
      }
      wh.tube(.082*side,0,0,.253,.055,ink,0,24);
      wh.tube(.112*side,0,0,.19,.009,0x655d6d,0,24);
      for(let i=0;i<5;i++){
        const angle=i*pi*2/5;
        const point=(x,r,a)=>[x*side,Math.sin(angle+a)*r,Math.cos(angle+a)*r];
        for(let s of angles) {
          wh.face(point(.143,.047,0),point(.143,.053,.48*s),point(.144,.25,.27*s),point(.144,.25,.14*s),alloy,metal);
          wh.face(point(.143,.053,.48*s),point(.119,.053,.48*s),point(.12,.25,.27*s),point(.144,.25,.27*s),trim);
        }
      }
      wh.tube(.144*side,0,0,.062,.014,ink,0,12);
      wh.tube(.152*side,0,0,.027,.009,0xe39353,metal,10);
      const wheel=wh.mesh(mat);
      for(const z of [front,rear]){
        const m=wheel.clone(); m.position.set(side*(z===front?.882:.925),.353,z);
        m.rotation.order='YXZ'; group.add(m); wheels.push(m);
      }
    }
    const lamps=[], flames=[];
    function glow(x,y,z,width,height,tint){
      if (!flareTex) flareTex=stamp(true);
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({
        map:flareTex,transparent:true,color:tint,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
      }));
      plane.position.set(x,y,z); plane.renderOrder=2; body.add(plane); return plane;
    }
    for(let sign of angles){
      lamps.push(glow(sign*.643,.633,2.39,1.12,.53,0xff1747));
      const flame=new THREE.Group();
      body.add(flame); flame.position.set(sign*.75,.236,2.38);
      for(let i of [0,1]){
        const cone=new THREE.Mesh(new THREE.ConeGeometry(i?.062:.106,i?.44:.79,8,1,true),new THREE.MeshBasicMaterial({
          color:i?0xbfffff:0x436fff,transparent:true,opacity:i?.96:.73,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false
        }));
        cone.rotation.x=Math.PI/2; cone.position.z=i?.215:.392; flame.add(cone);
      }
      const halo=glow(sign*.75,.24,2.51,1.06,.79,0x54aaff);
      halo.position.set(0,0,.134); flame.add(halo);
      flames.push(flame); flame.visible=false;
    }
    group.userData.update=(dt,speed,steer,brake,boost,time)=>{
      const t=time||0, ease=1-Math.exp(-dt*10), power=Math.min(1,Math.abs(speed)*.06);
      for(const wheel of wheels){
        wheel.rotation.x=(wheel.rotation.x-dt*speed/.353)%(2*pi);
        if(wheel.position.z<0) wheel.rotation.y+=(steer*(.37-.164*power)-wheel.rotation.y)*ease;
      }
      body.rotation.z+=(-steer*.033*power-body.rotation.z)*ease;
      body.rotation.x+=((brake?-.023*power:boost?.018:.003*power)-body.rotation.x)*ease;
      mat.uniforms.stopLamp.value=brake?1:0;
      lamps.forEach(p=>p.material.opacity=brake?.67:.235);
      flames.forEach((p,i)=>{
        p.visible=!!boost;
        p.scale.z=.93+.27*Math.sin(56*t+i*1.37)+.17*Math.cos(105*t);
      });
    };
    group.userData.update(0,0,0,false,false,0);
    return group;
  }

  return function createCar(color=0xff3b59, hero=true, variant=0){
    const group=new THREE.Group();
    if (!shadowTex) shadowTex=stamp(false);
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(hero?5.96:5.63,hero?3.51:3.24),
      new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:shadowTex,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    shadow.rotation.order='YXZ'; shadow.rotation.set(-pi/2,pi/2,0); shadow.position.y=.028; group.add(shadow);
    return hero?sports(group,color):traffic(group,color,variant);
  };
})();
