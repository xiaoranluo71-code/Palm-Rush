// Palm Bay · Cayo 4x4. All geometry in metres, Y up, nose forward (-Z).
function createPickup(color=0xf3f3ef){
 const T=THREE,pi=Math.PI,tau=2*pi,cos=Math.cos,sin=Math.sin,sides=[-1,1]
 const group=new T.Group(),body=new T.Group(),axles=[-1.66,1.58],wheels=[]
 group.add(body)
 let seed=782
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const C=(v,l=1)=>new T.Color(v).multiplyScalar(l)
 function canvas(w,h,draw){
   let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
   let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
 }
 const dustmap=canvas(512,512,(a,w,h)=>{
   a.fillStyle='#000';a.fillRect(0,0,w,h)
   for(let i=0;i<26100;i++){
    const r=.38+rnd()**4*2.45
    a.fillStyle='rgba(255,255,255,'+(.15+.85*rnd())+')';a.fillRect(rnd()*512,rnd()*512,r*.82,r*1.36)
   }
 })
 dustmap.colorSpace=T.NoColorSpace;dustmap.wrapS=dustmap.wrapT=T.RepeatWrapping
 const material=(roughness,metalness,opts={})=>new T.MeshStandardMaterial({roughness,metalness,side:T.DoubleSide,vertexColors:true,envMapIntensity:.73,...opts})
 const lacquer=material(.272,.19),rubber=material(.76,.045),metal=material(.26,.79),chrome=material(.155,.885),lamps=material(.175,.32),stops=material(.15,.20),reverse=material(.18,.17)
 const glazing=material(.098,.42,{transparent:true,opacity:.86,depthWrite:false,envMapIntensity:1.07,forceSinglePass:true})
 const paint=C(color,.694),ink=0x1b1c20,seal=0x101215,under=0x080a0d,steel=0x60666a,satin=0x34373a,silver=0xb6bfc1,white=0xe5eaec,fire=0xc11315
 lacquer.onBeforeCompile=(s)=>{
   s.uniforms.dustmap={value:dustmap}
   s.vertexShader='varying vec3 objectP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nobjectP=position;')
   s.fragmentShader='varying vec3 objectP;uniform sampler2D dustmap;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float grit=texture2D(dustmap,vec2(objectP.x+objectP.z+objectP.y*.24,objectP.y)*.83).r;
    float tire=min(abs(objectP.z+1.66),abs(objectP.z-1.58));
    float rim=length(vec2(tire,objectP.y-.403));
    float spray=(1.-smoothstep(.5,.747,rim))*smoothstep(.88,.98,abs(objectP.x));
    float dust=((1.-smoothstep(.365,.995,objectP.y))+.76*spray)*(.059+.52*grit);
    diffuseColor.rgb*=.795+.205*smoothstep(.43,.84,objectP.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.195,.128,.073),dust);
    `)
 }
 const batches=new Map()
 // Accumulate position, colour, normals and indices once per surface finish.
 function section(mat,col,points,normals,idx){
   if(!batches.has(mat))batches.set(mat,{p:[],n:[],c:[],i:[]})
   let b=batches.get(mat),s=b.p.length/3,t=C(col)
   for(let i=0;i<points.length;i++){
     let p=points[i],l=p[3]??1
     b.p.push(p[0],p[1],p[2]);b.n.push(...normals[i]);b.c.push(t.r*l,t.g*l,t.b*l)
   }
   for(let k of idx)b.i.push(k+s)
 }
 function flush(parent){
   for(let [mat,b] of batches){
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setIndex(b.i)
     const obj=new T.Mesh(g,mat);obj.castShadow=mat!==glazing;obj.receiveShadow=true;parent.add(obj)
   }
   batches.clear()
 }
 function unit(x,y,z){let f=Math.hypot(x,y,z)||1;return [x/f,y/f,z/f]}
 function normal(a,b,c,d){
   let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=d[0]-c[0],v=d[1]-c[1],w=d[2]-c[2]
   return unit(y*w-z*v,z*u-x*w,x*v-y*u)
 }
 function face(m,c,a,b,d,e){let n=normal(a,b,a,d);section(m,c,e?[a,b,d,e]:[a,b,d],[n,n,n,n],e?[0,1,2,0,2,3]:[0,1,2])}
 function grid(m,c,W,H,fn,nfn){
   let p=[],n=[],idx=[]
   for(let j=0;j<=H;j++)for(let i=0;i<=W;i++)p.push(fn(i,j))
   for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
     let t=j*(W+1)+i
     if(i<W&&j<H)idx.push(t,t+1,t+W+2,t,t+W+2,t+W+1)
     n.push(nfn?nfn(i,j):normal(p[i?t-1:t],p[i<W?t+1:t],p[j?t-W-1:t],p[j<H?t+W+1:t]))
   }
   section(m,c,p,n,idx)
 }
 // Rounded sheet-metal blanks built from concentric bevel rings.
 function box(m,c,x,y,z,w,h,l,r=0,rot=0,center=[x,y,z]){
   const spans=[w*.5,h*.5,l*.5],u=[x,y,z],cr=cos(rot),sr=sin(rot)
   r=Math.min(r,Math.min(...spans)*.99)
   let lines=spans.map(q=>r?[-q,-q+r,q-r,q]:[-q,q]),D=r?3:1
   for(let k=0;k<3;k++)for(let s of sides){
    let p=(k+1)%3,q=(k+2)%3,n=[]
    grid(m,c,D,D,(i,j)=>{
     let v=[0,0,0],b=[0,0,0]
     v[k]=spans[k]*s;v[p]=lines[p][s===1?i:D-i];v[q]=lines[q][j]
     for(let a=0;a<3;a++)b[a]=Math.sign(v[a])*Math.min(Math.abs(v[a]),spans[a]-r)
     let a=r?unit(v[0]-b[0],v[1]-b[1],v[2]-b[2]):[0,0,0]
     if(!r)a[k]=s
     let out=b.map((f,t)=>u[t]+f+r*a[t]),oy=out[1]-center[1],oz=out[2]-center[2]
     out[1]=center[1]+oy*cr-oz*sr;out[2]=center[2]+oz*cr+oy*sr
     n.push([a[0],a[1]*cr-a[2]*sr,a[1]*sr+a[2]*cr])
     return out
    },(i,j)=>n[j*(D+1)+i])
   }
 }
 function rod(m,c,a,b,r,steps=10,caps=true){
   const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
   let x=new T.Vector3().crossVectors(axis,Math.abs(axis.x)>.96?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize(),y=new T.Vector3().crossVectors(axis,x)
   let n=i=>[x.x*cos(i*tau/steps)+y.x*sin(i*tau/steps),x.y*cos(i*tau/steps)+y.y*sin(i*tau/steps),x.z*cos(i*tau/steps)+y.z*sin(i*tau/steps)]
   let at=(v,i)=>n(i).map((q,j)=>v[j]+q*r)
   grid(m,c,steps,1,(i,j)=>at(j?b:a,i),n)
   if(caps)for(let i=0;i<steps;i++)for(let v of [a,b])face(m,c,at(v,i),at(v,i+1),v)
 }
 function decal(map,x,y,z,w,h,back=false){
   const m=new T.MeshStandardMaterial({map,roughness:.53,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
   let a=new T.Mesh(new T.PlaneGeometry(w,h),m);a.position.set(x,y,z);if(back)a.rotation.y=pi;a.receiveShadow=true;body.add(a)
 }
 // Ladder frame, rear axle, differential and shocks.
 box(rubber,under,0,.47,.005,1.42,.205,4.91,.035)
 box(rubber,seal,0,.586,1.712,1.72,.142,1.67,.018)
 for(let axle of axles){
    rod(rubber,seal,[-.83,.417,axle],[.83,.417,axle],.062)
    box(rubber,ink,0,.412,axle,.30,.252,.287,.08)
    for(let s of sides){
     rod(metal,steel,[s*.48,.552,axle-.1],[s*.71,.358,axle],.036)
     box(rubber,satin,.594*s,.365,axle,.073,.047,1.03,.01)
    }
 }
 // Main flanks follow the flared arches. The cargo box and passenger cell are separated by a small panel seam.
 function flank(z){
   const u=Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]))
   const f=Math.max(0,1-(u/.695)**3)
   let q=Math.max(0,Math.abs(z)-2.32)
   const x=.982+.046*f-.80*q*q
   const h=1.255-.117*Math.max(0,-z-1.478)**2-.027*Math.max(0,z-.83)*.336
   const base=u<.493?.403+Math.sqrt(Math.max(0,.493**2-u*u)):.429
   return {x,h,base}
 }
 function sidePanel(s,z){
   let {x,h,base}=flank(z)
   return [[.714,base-.005,.125],[x-.033,base,.79],[x-.014,base+.046,.87],[x-.011,.917,.89],[x,.99,.94],[x,1.032,1.02],[x-.021,h-.065,.96],[x-.036,h-.025,1],[x-.084,h,1.03],[.824,h-.003,.96]].map(([u,y,b])=>[s*u,y,z,b])
 }
 for(let s of sides){
   for(let [start,end] of [[-2.579,.79],[.805,2.51]]){
     let zs=[start,end];for(let p of [-2.536,-2.413,-1.432,-1.189,-.987,-.3,.3,.992,2.32,2.412])if(p>start&&p<end)zs.push(p)
     for(let axle of axles)if(axle>start&&axle<end){
       for(let i=0;i<=26;i++)zs.push(axle+.493*cos(i*pi/26))
       zs.push(axle-.494,axle+.494,axle-.571,axle+.571,axle-.677,axle+.677)
     }
     zs.sort((a,b)=>a-b)
     let rows=zs.map(z=>sidePanel(s,z))
     grid(lacquer,paint,zs.length-1,8,(i,j)=>rows[i][j+1])
     grid(rubber,seal,zs.length-1,1,(i,j)=>rows[i][j])
   }
   for(let ax of axles){
     let arch=[[.484,-.013,ink],[.495,.009,ink],[.52,.005,satin],[.535,-.004,ink]]
     for(let j=1;j<arch.length;j++){
       grid(rubber,arch[j][2],26,1,(i,v)=>{
        let a=pi*i/26,[r,q]=arch[j-1+v],z=ax+cos(a)*r
        return [(flank(z).x+q-.022)*s,.403+r*sin(a),z]
       })
     }
     box(rubber,ink,.865*s,.343,ax+.497,.298,.34,.034,.015,-.114)
     box(rubber,under,.727*s,.651,ax,.087,.517,1.011,.024)
   }
   // Doors, beltline creases, handles, footboard, fuel flap.
   let contour=(z,y)=>{let rows=sidePanel(s,z);let k=2;while(k<8&&rows[k][1]<y)k++;let a=rows[k-1],b=rows[k];return [a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+s*.003,y,z]}
   for(let [z,lo,top] of [[-1.379,-1.096,1.25],[-.139,-.146,1.25],[.703,.643,1.25],[.798,.798,1.248]]){
     let p=[[lo,.477],[lo,.617],[z,.93],[z,1.025],[z,1.15],[z,top-.05],[z,top-.025],[z,top-.006]]
     for(let i=1;i<p.length;i++)rod(rubber,0x292b2e,contour(...p[i-1]),contour(...p[i]),.0046,5,false)
   }
   for(let z of [-.331,.499]){
    box(rubber,seal,s*.982,1.063,z,.018,.059,.211,.008)
    box(metal,silver,s*.997,1.067,z,.03,.036,.174,.01)
    box(rubber,ink,s*1.013,1.068,z+.062,.005,.024,.012)
   }
   
   for(let z of [-.64,.246]){
      const w=z<0?.93:.748
      box(rubber,C(paint,.73),s*.969,.525,z,.008,.026,w,.003)
   }
   rod(rubber,0x57585b,contour(-1.07,.479),contour(.635,.479),.0037,6,false)
   box(rubber,seal,s*.915,.402,.005,.082,.079,2.25,.021)
   box(rubber,ink,s*.985,.339,.005,.211,.067,2.116,.026)
   box(metal,steel,s*1.09,.339,.005,.012,.027,2.032,.005)
   for(let z of [-.655,.446])box(rubber,satin,s*.958,.375,z,.232,.089,.075,.016)
   if(s<0){
    box(rubber,satin,s*1.011,.993,1.16,.012,.15,.163,.005)
    box(lacquer,paint,s*1.018,.993,1.16,.009,.139,.152,.004)
   }
 }
 // Bonnet, pressed ridges and moulded nose.
 grid(lacquer,paint,16,14,(i,j)=>{
   let x=(i-8)/8,z=-2.574+1.147*j/14,{h}=flank(z)
   let y=h+.042*(1-x*x)+.021*Math.exp(-((Math.abs(x)-.71)**2)/.005)
   return [x*.844,y,z]
 })
 box(lacquer,paint,0,.814,-2.486,1.895,.644,.259,.054)
 box(rubber,ink,0,.872,-2.617,1.019,.432,.075,.03)
 box(metal,steel,0,.875,-2.644,.964,.383,.042,.02)
 box(rubber,under,0,.874,-2.663,.931,.352,.025,.011)
 for(let i=-3;i<=3;i++)box(metal,i===0?silver:satin,0,.882+i*.045,-2.679,.927,.013,.008)
 box(metal,steel,0,.882,-2.69,.163,.132,.032,.014)
 for(let s of sides){
    rod(chrome,white,[s*.051,.916,-2.71],[0,.844,-2.71],.012)
    box(rubber,ink,s*.698,.744,-2.616,.308,.052,.021,.009)
    box(chrome,silver,s*.697,.75,-2.629,.285,.011,.007)
 }
 box(rubber,satin,0,.504,-2.558,1.958,.205,.213,.053)
 box(metal,steel,0,.467,-2.652,1.042,.116,.064,.024)
 box(rubber,seal,0,.573,-2.666,.735,.057,.014)
 for(let s of sides){
    box(rubber,seal,s*.716,.956,-2.601,.408,.234,.089,.036)
    box(chrome,white,s*.715,.961,-2.643,.375,.185,.039,.018)
    box(lamps,0x98a4af,s*.728,.959,-2.662,.298,.115,.018,.008)
    for(let x of [.635,.759]){
      rod(chrome,silver,[s*x,.96,-2.681],[s*x,.96,-2.661],.051,12)
      rod(lamps,white,[s*x,.96,-2.687],[s*x,.96,-2.682],.033,12)
    }
    box(lamps,0xdb7317,s*.872,.96,-2.674,.052,.134,.021,.01)
    box(lamps,white,s*.687,.473,-2.681,.116,.064,.017,.008)
    box(rubber,seal,s*.682,.465,-2.667,.223,.103,.028,.012)
 }
 // Crew cab. Real window openings with perimeter rubber, black B-posts and seats visible through the glass.
 box(lacquer,paint,0,.821,-.181,1.414,.844,1.916,.036)
 box(lacquer,paint,0,1.083,-.332,1.708,.325,2.22,.036)
 box(rubber,ink,0,1.231,-.28,1.742,.078,2.074,.031)
 const glassbase=0x22323c
 const cab=(s,u,f,extra=0)=>{
   let x=.913-.125*f+.009*sin(f*pi),h=1.25+f*.566+.017*u,z=(-1.459+.606*f)*(1-u)+(.772-.075*f)*u
   return [s*(x+extra),h,z]
 }
 for(let s of sides){
   let vals=[0,.043,.062,.556,.604,.833,.868,.903,1]
   for(let j=0;j<vals.length-1;j++){
     let boundaries=[0,.037,.08,.852,.896,1]
     for(let k=1;k<boundaries.length;k++){
       let pane=j===2||j===4||j===6,finish=(j===0||j===7||k===5)?lacquer:pane&&k===3?glazing:rubber
       grid(finish,finish===lacquer?paint:finish===glazing?glassbase:seal,2,3,(a,b)=>{
         let u=vals[j]+(vals[j+1]-vals[j])*a/2,t=boundaries[k-1]+(boundaries[k]-boundaries[k-1])*b/3
         if((u>.52&&u<.636))u-=.129*t
         if(u>.816&&u<.893)u-=.019*t
         return cab(s,u,t)
       })
     }
   }
   // Side mirrors with painted caps, indicators and silvered glass.
   rod(rubber,ink,cab(s,.09,.14),[s*1.101,1.363,-1.188],.047)
   box(rubber,ink,s*1.087,1.387,-1.181,.217,.155,.137,.043)
   box(lacquer,paint,s*1.09,1.415,-1.195,.21,.10,.136,.041)
   box(chrome,silver,s*1.089,1.385,-1.11,.185,.126,.017,.008)
   box(lamps,white,s*1.089,1.384,-1.257,.176,.017,.015,.006)
   // Seats, headrests, steering wheel, dashboard.
   for(let z of [-.336,.461]){
      box(rubber,ink,.432*s,1.212,z,.493,.42,.23,.077,-.091)
      box(rubber,satin,.432*s,1.514,z+.02,.278,.209,.147,.054)
   }
 }
 box(rubber,ink,0,1.279,-1.095,1.612,.197,.421,.056)
 for(let rear of [false,true]){
   const edges=rear?[-1,-.898,-.859,-.301,-.272,.272,.301,.859,.898,1]:[-1,-.942,-.921,.921,.942,1]
   const rows=rear?[0,.081,.126,.833,.869,1]:[0,.055,.087,.911,.942,1]
   const point=(u,v)=>{
     let [,y,z]=cab(1,rear?1:0,v)
     return [u*(.913-.125*v+.009*sin(v*pi)),y+.023*(1-u*u),z+(rear?.026:-.057)*(1-u*u)]
   }
   for(let j=1;j<edges.length;j++)for(let k=1;k<rows.length;k++){
      const pillar=j===1||j===edges.length-1||k===1||k===rows.length-1
      const pane=k===3&&j%2===1
      grid(pillar?lacquer:pane?glazing:rubber,pillar?paint:pane?glassbase:seal,5,2,(a,b)=>point(edges[j-1]+a*(edges[j]-edges[j-1])/5,rows[k-1]+b*(rows[k]-rows[k-1])/2))
   }
   if(!rear)for(let u of [-.79,.028]){
     let a=point(u,.103),b=point(u+.635,.145);a[2]-=.008;b[2]-=.008;rod(rubber,ink,a,b,.007,6)
   }
 }
 box(lacquer,paint,0,1.827,-.082,1.593,.078,1.564,.037)
 for(let s of sides)box(rubber,satin,s*.732,1.867,-.079,.027,.016,1.425,.006)
 box(rubber,seal,0,1.794,.718,.381,.079,.055,.021)
 box(stops,fire,0,1.795,.749,.264,.053,.018,.006)
 for(let s of sides)box(lamps,0xb8b8b5,s*.158,1.795,.748,.043,.047,.016,.007)
 // Deep textured cargo box with double walls, stamped ribs, flared wheel housings and tie-downs.
 box(rubber,seal,0,.673,1.657,1.729,.085,1.668,.023)
 box(rubber,satin,0,.925,.852,1.82,.62,.104,.022)
 box(rubber,ink,0,1.245,.85,1.888,.037,.11,.014)
 box(rubber,ink,0,.928,2.463,1.707,.56,.098,.019)
 for(let j=-12;j<=12;j++){
  let shade=.52+.48*(1-(Math.abs(j)/12)**3)
  grid(rubber,C(0x383a3d,shade),6,4,(i,k)=>{
    let widths=[-.032,-.026,-.018,0,.018,.026,.032],heights=[0,.009,.017,.018,.017,.009,0]
    return [j*.063+widths[i],.715+heights[i],.905+1.509*k/4,[.18,.87,1,.90,.18][k]]
  })
 }
 for(let j=-5;j<=5;j++){
   box(rubber,ink,j*.14, .951,.908,.081,.411,.025,.01)
   box(rubber,satin,j*.14, .948,2.413,.069,.407,.025,.011)
 }
 for(let s of sides){
   box(rubber,ink,s*.845,.933,1.655,.064,.589,1.676,.021)
   box(rubber,0x333637,s*.727,.796,1.58,.229,.288,.78,.092)
   box(rubber,0x292b2d,s*.888,1.251,1.653,.148,.044,1.728,.018)
   for(let j of [.942,2.312]){
     box(rubber,seal,s*.888,1.274,j,.078,.005,.112)
     rod(metal,steel,[s*.803,1.067,j-.043],[s*.803,1.067,j+.043],.009,8)
   }
   box(rubber,satin,s*.808,1.128,1.626,.019,.038,1.444,.007)
   for(let z of [1.172,1.58,1.982])box(rubber,0x36383b,s*.808,.997,z,.022,.183,.07,.007)
   box(rubber,seal,s*.871,.944,.797,.159,.566,.017)
 }
 // Liftgate and layered reflective lamp clusters. Pressed panel, release handle, rear camera.
 box(rubber,under,0,.929,2.526,1.726,.608,.109,.026)
 box(lacquer,paint,0,.941,2.54,1.593,.575,.103,.037)
 box(lacquer,C(paint,.94),0,.899,2.576,1.497,.232,.044,.018)
 box(lacquer,C(paint,.90),0,.74,2.592,1.444,.011,.005)
 box(rubber,ink,0,1.243,2.519,1.654,.048,.147,.017)
 box(rubber,seal,0,1.143,2.597,.337,.088,.024,.011)
 box(rubber,satin,0,1.161,2.61,.286,.035,.022,.011)
 box(rubber,ink,0,1.101,2.614,.062,.033,.027,.01)
 rod(chrome,steel,[0,1.099,2.625],[0,1.099,2.634],.011)
 const insignia=canvas(1024,192,(a,w,h)=>{
  a.fillStyle='#23262b';a.textAlign='center';a.font='900 114px Arial';a.fillText('C  A  Y  O',510,128,760)
  a.fillStyle='#e1e6e5';a.font='900 109px Arial';a.fillText('C  A  Y  O',510,122,757)
  a.strokeStyle='#4a5153';a.lineWidth=3;a.strokeText('C  A  Y  O',510,122,757)
 })
 decal(insignia,0,.921,2.60,.935,.176)
 const four=canvas(512,144,a=>{
  a.fillStyle='#292d33';a.font='italic 900 112px Arial';a.fillText('4×4',12,115)
  for(let j=0;j<3;j++){a.beginPath();a.moveTo(267+j*63,21);a.lineTo(320+j*63,21);a.lineTo(284+j*63,110);a.lineTo(230+j*63,110);a.closePath();a.fillStyle=['#7d130d','#b42b1c','#de6c26'][j];a.fill()}
 })
 decal(four,.603,.708,2.596,.241,.068)
 for(let s of sides){
   box(lacquer,paint,s*.889,.93,2.425,.168,.607,.228,.042)
   box(rubber,seal,s*.878,.958,2.526,.176,.484,.132,.043)
   box(lamps,0x780914,s*.88,.957,2.537,.164,.464,.123,.034)
   box(rubber,seal,s*.962,.968,2.432,.043,.391,.266,.019)
   box(lamps,0x7a0b11,s*.966,.967,2.437,.047,.368,.246,.021)
   for(let [h,l,c,m] of [[1.068,.145,0xa51c19,stops],[.962,.047,0xafa599,reverse],[.865,.109,0xb31611,stops]]){
     box(m,c,s*.987,h,2.443,.016,l,.199,.007)
   }
   box(rubber,ink,s*.807,1.242,2.513,.248,.045,.138,.013)
   for(let [h,l,c,m] of [[1.09,.167,0xb01413,stops],[.971,.057,0xb8b5b1,reverse],[.922,.022,0xab3c08,lamps],[.84,.115,0xd1221a,stops]]){
     box(m,c,s*.881,h,2.588,.139,l,.048,.019)
     let N=Math.floor(l/.019)
     for(let i=1;i<N;i++)box(m,C(c,.57),s*.881,h+l*(i/N-.5),2.613,.12,.003,.003)
   }
   box(stops,0xe42421,s*.938,1.079,2.612,.009,.175,.006)
 }
 // Split chrome bumper with tread blocks, reverse sensors, recessed plate and trailer receiver.
 box(rubber,ink,0,.526,2.515,1.924,.19,.214,.051)
 box(chrome,0xb8bdba,0,.473,2.601,1.92,.10,.154,.041)
 box(rubber,satin,0,.535,2.654,.491,.195,.047,.022)
 for(let s of sides){
   box(metal,silver,s*.614,.537,2.586,.73,.167,.195,.035)
   box(rubber,ink,s*.599,.629,2.569,.736,.035,.233,.013)
   for(let i=0;i<14;i++)box(rubber,satin,s*(.286+i*.048),.65,2.634,.023,.007,.097)
   box(rubber,seal,s*.848,.565,2.657,.189,.131,.074,.029)
   box(lamps,0xbc2015,s*.847,.565,2.695,.112,.037,.008,.003)
   for(let x of [.291,.65])rod(rubber,ink,[x*s,.526,2.682],[x*s,.526,2.689],.013,9)
   rod(metal,steel,[s*.644,.333,2.166],[s*.644,.333,2.509],.063,18)
   rod(chrome,silver,[s*.644,.333,2.477],[s*.644,.333,2.651],.071,22,false)
   rod(rubber,under,[s*.644,.333,2.637],[s*.644,.333,2.65],.061,22)
 }
 box(metal,steel,0,.325,2.513,.121,.104,.303,.013)
 box(rubber,under,0,.324,2.667,.085,.075,.017)
 box(rubber,ink,0,.396,2.451,.342,.074,.132,.014)
 const plate=canvas(512,228,(a,w,h)=>{
   a.fillStyle='#f4ebd4';a.fillRect(0,0,w,h)
   a.lineWidth=6;a.strokeStyle='#868175';a.strokeRect(5,5,502,218)
   a.fillStyle='#ae4233';a.font='bold italic 37px Georgia';a.textAlign='center';a.fillText('Palm Bay',256,45)
   a.fillStyle='#23475c';a.font='bold 122px Arial';a.fillText('PB  047',256,160,448)
   a.fillStyle='#ad6940';a.font='bold 31px Arial';a.fillText('SUN COAST',256,201)
   a.fillStyle='#2b3030'
   for(let y of [28,198])for(let x of [81,432]){a.beginPath();a.arc(x,y,7,0,tau);a.fill()}
 })
 decal(plate,0,.54,2.68,.392,.175)
 flush(body)
 // Off-road tyres with moulded shoulders, individual staggered tread blocks, drilled hubs and bevelled spokes.
 const wheel=new T.Group()
 const profile=[[-.127,.198,under],[-.144,.299,ink],[-.133,.352,ink],[-.106,.39,ink],[.11,.39,seal],[.142,.36,ink],[.15,.324,0x27282a],[.148,.281,0x222326],[.144,.269,0x131518],[.149,.26,0x38393a],[.146,.236,0x191a1b],[.154,.224,silver,metal],[.154,.216,0x535659,metal],[.147,.198,satin,metal],[.087,.196,ink]]
 for(let j=1;j<profile.length;j++){
   let [,,c,m]=profile[j]
   grid(m||rubber,c,44,1,(i,v)=>{
    let [x,r]=profile[j-1+v],a=tau*i/44
    return [x,r*cos(a),r*sin(a)]
   })
 }
 for(let i=0;i<42;i++){
   let a=i*tau/42
   for(let j=-2;j<=2;j++){
     let t=a+.012*Math.abs(j),r=Math.abs(j)===2?.383:.393
     box(rubber,j===0?0x242529:0x202124,j*.052,cos(t)*r,sin(t)*r,.047,.021,.042,0,t)
   }
   if(i%2===0)box(rubber,0x323234,.143,cos(a)*.339,sin(a)*.339,.009,.041,.029,0,a)
 }
 rod(rubber,ink,[-.111,0,0],[.086,0,0],.211,28)
 rod(metal,steel,[.087,0,0],[.099,0,0],.173,28)
 for(let i=0;i<6;i++){
   let a=tau*i/6
   for(let u of sides){
    let at=(x,r,b)=>[x,cos(a+b*u)*r,sin(a+b*u)*r]
    face(metal,silver,at(.149,.074,.042),at(.149,.075,.293),at(.14,.21,.265),at(.152,.21,.143))
    face(metal,steel,at(.149,.075,.293),at(.11,.075,.293),at(.103,.21,.265),at(.14,.21,.265))
    face(metal,steel,at(.149,.074,.042),at(.115,.074,.042),at(.112,.21,.143),at(.152,.21,.143))
   }
   rod(chrome,white,[.15,.06*cos(a),.06*sin(a)],[.166,.06*cos(a),.06*sin(a)],.011,6)
 }
 rod(metal,satin,[.115,0,0],[.157,0,0],.081,18)
 rod(chrome,silver,[.155,0,0],[.17,0,0],.042,14)
 flush(wheel)
 for(let s of sides)for(let z of axles){
    let w=wheel.clone();w.position.set(.88*s,.403,z);w.rotation.order='YXZ';w.scale.x=s;group.add(w);wheels.push(w)
 }
 const blob=canvas(192,384,(a,w,h)=>{
   a.filter='blur(14px)';a.fillStyle='#1b100ee6';a.fillRect(24,31,144,323);a.fillStyle='#100e0dcc';a.fillRect(37,40,118,306)
 })
 const contact=new T.Mesh(new T.PlaneGeometry(2.74,6.214).rotateX(-pi*.5),new T.MeshBasicMaterial({map:blob,transparent:true,depthWrite:false,opacity:.65,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
 contact.position.y=.041;group.add(contact)
 const flames=[]
 for(let s of sides){
   let stream=new T.Group();stream.position.set(s*.644,.333,2.653);body.add(stream);flames.push(stream)
   for(let j of [0,1]){
     let f=new T.Mesh(new T.ConeGeometry(j?.033:.059,j?.35:.54,12,1,true),new T.MeshBasicMaterial({color:j?0xddffff:0x489aff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}))
     f.rotation.x=.5*pi;f.position.z=j?.175:.27;stream.add(f)
   }
 }
 group.userData.update=(dt,speed,steer,brake,boost,time)=>{
   const ease=1-Math.exp(-dt*9.3),power=Math.min(1,Math.abs(speed)*.083)
   for(let w of wheels){
     w.rotation.x=(w.rotation.x-speed*dt/.403)%tau
     if(w.position.z<0)w.rotation.y+=((.424-.196*power)*steer-w.rotation.y)*ease
   }
   body.rotation.z+=(-steer*power*.051-body.rotation.z)*ease
   body.rotation.x+=((brake?-.031*power:boost?.026:.003*power)-body.rotation.x)*ease
   stops.emissive.setHex(brake?0xff1307:0x3b0503)
   reverse.emissive.setHex(speed<-.1?0xffe0b7:0)
   flames.forEach((a,i)=>{a.visible=!!boost;a.scale.z=.89+.16*sin(44*time+i)+.14*sin(71*time)})
 }
 group.userData.update(0,0,0,false,false,0)
 return group
}
