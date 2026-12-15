// Open roadside fruit stand. Local ground at y=0; the counter faces +Z.
const T=require('three')
const pi=Math.PI,tau=2*pi, sides=[-1,1]
module.exports=function market(){
  const group=new T.Group(), solids=group.userData.solids=[]
  group.name='Suntide citrus stand'
  group.userData.sign={x:0,y:5.36,z:3.05,w:5.56}
  const p=[],n=[],c=[],indices=[]
  const cream=0xf5e7cb, red=0xbe4036, wood=0x98653e, plank=0xc39259,
        teal=0x347874, sea=0x65a49c, tin=0x728e89, dark=0x384541, black=0x252e30,
        brass=0xc89a58, sand=0xc3b79f, chalk=0xf8eed6
  let seed=7197
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=arr=>arr[Math.floor(rng()*arr.length)]
  const tint=(color,k=1)=>new T.Color(color).multiplyScalar(k)
  const solid=(x,z,w,d)=>solids.push({x,z,w,d})
  let frame=new T.Matrix4()
  function local(x,y,z,ry,rx,rz,build){
    const parent=frame
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
    m.setPosition(x,y,z)
    frame=parent.clone().multiply(m)
    build()
    frame=parent
  }
  const v=(x,y,z)=>new T.Vector3(x,y,z)
  function face(color,...verts){
    const base=tint(color),k=p.length/3
    const q=verts.map(a=>v(...a).applyMatrix4(frame))
    const normal=v(0,0,0).subVectors(q[1],q[0]).cross(v(0,0,0).subVectors(q[2],q[0]))
    if(normal.lengthSq()<1e-14)return
    normal.normalize()
    for(let j=0;j<q.length;j++){
      const pt=q[j]
      p.push(pt.x,pt.y,pt.z)
      n.push(normal.x,normal.y,normal.z)
      c.push(base.r,base.g,base.b)
      if(j>=2)indices.push(k,k+j-1,k+j)
    }
  }
  function plane(x,y,z,w,h,color){
    face(color,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z])
  }
  function box(x,y,z,w,h,d,color){
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2
    const A=[a,l,f],B=[b,l,f],C=[b,t,f],D=[a,t,f],E=[a,l,k],F=[b,l,k],G=[b,t,k],H=[a,t,k]
    face(color,A,B,C,D);face(color,F,E,H,G)
    face(color,E,A,D,H);face(color,B,F,G,C)
    face(color,D,C,G,H);face(tint(color,.64),E,F,B,A)
  }
  function bar(a,b,w,h,color){
    const A=v(...a),B=v(...b),m=A.clone().lerp(B,.5),dir=B.clone().sub(A)
    const len=dir.length(),rot=new T.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize())
    const parent=frame
    frame=frame.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(rot).setPosition(m))
    box(0,0,0,w,len,h,color)
    frame=parent
  }
  function round(x,y,z,bottom,top,h,color,count=9){
    const point=(i,r,Y)=>[x+Math.sin(i*tau/count)*r,Y,z+Math.cos(i*tau/count)*r]
    const cap=[]
    for(let i=0;i<count;i++){
      const a=point(i,top,y+h)
      face(color,point(i,bottom,y),point(i+1,bottom,y),point(i+1,top,y+h),a)
      cap.push(a)
    }
    face(color,...cap)
  }
  const ico=new T.IcosahedronGeometry(1,0),verts=ico.getAttribute('position'),tri=[]
  for(let i=0;i<verts.count;i+=3)
    tri.push([0,1,2].map(k=>[verts.getX(i+k),verts.getY(i+k),verts.getZ(i+k)]))
  ico.dispose()
  function fruit(x,y,z,r,h,d,color){
    const a=rng()*tau,cos=Math.cos(a),sin=Math.sin(a)
    for(const poly of tri)face(color,...poly.map(([u,v,w])=>[x+(u*cos-w*sin)*r,y+v*h,z+(u*sin+w*cos)*d]))
  }
  function leaf(x,y,z,a,w,r,h,color){
    const u=Math.cos(a),v=Math.sin(a)
    const A=[x,y,z],B=[x+u*r,y+h,z+v*r]
    const q=[x+u*r*.47,y+.57*h+w*.44,z+v*r*.47]
    face(color,A,B,[q[0]-v*w,q[1],q[2]+u*w])
    face(tint(color,.72),B,A,[q[0]+v*w,q[1]-.033,q[2]-u*w])
  }

  // Worn plinth, back counters, board-and-batten siding and open end bays.
  box(0,.048,-.91,13.56,.224,8.45,sand)
  solid(0,-4.908,13.42,.287)
  box(0,1.79,-4.912,13.31,3.29,.172,teal)
  for(let i=0;i<34;i++){
    const x=-6.46+i*.391
    plane(x,1.75,-4.818,.379,3.18,tint(sea,.77+rng()*.23))
    box(x-.191,1.78,-4.997,.049,3.11,.061,tint(sea,.9))
  }
  box(0,.387,-4.798,13.34,.43,.149,teal)
  box(0,.923,-4.071,10.7,.122,.925,plank)
  box(0,.508,-4.085,10.57,.689,.791,teal)
  solid(0,-4.091,10.65,.92)
  for(const side of sides){
    local(side*6.525,0,-2.46,side*pi/2,0,0,()=>{
      box(0,.704,0,4.79,1.11,.142,teal)
      box(0,1.264,0,4.856,.099,.265,cream)
      box(0,.343,0,4.85,.136,.181,cream)
      for(let i=-6;i<=6;i++)box(i*.35,.81,0,.071,.817,.174,sea)
      for(const k of sides){
        bar([k*2.312,2.49,0],[k*1.583,3.38,0],.112,.149,cream)
        box(k*2.348,1.808,0,.188,3.292,.188,cream)
      }
    })
    solid(side*6.525,-2.46,.233,4.91)
    // Slatted shade screen above the fruit-packing bench.
    const x=3.514*side
    box(x,2.086,-4.775,3.92,1.655,.153,cream)
    plane(x,2.086,-4.686,3.79,1.526,black)
    for(let j=0;j<9;j++)plane(x,1.426+j*.166,-4.664,3.756,.123,tint(teal,.67+.13*rng()))
    box(x,2.092,-4.622,.108,1.573,.12,cream)
  }
  box(0,1.714,-4.768,1.63,2.752,.174,cream)
  plane(0,1.676,-4.669,1.49,2.634,tint(teal,.49))
  box(.564,1.48,-4.595,.139,.082,.181,brass)

  // Galvanized pitched roof with standing seams, eave boards and rafters.
  const roofLeft=-7.18,roofRight=7.18
  for(const side of sides){
    const edge=-1.115+side*4.82
    face(tin,[roofLeft,3.582,edge],[roofRight,3.582,edge],[roofRight,5.11,-1.115],[roofLeft,5.11,-1.115])
    for(let j=0;j<34;j++){
      const x=-7.111+j*.43
      face(tint(tin,.6+rng()*.25),[x,3.583,edge],[x+.033,3.637,edge],[x+.033,5.16,-1.115],[x,5.107,-1.115])
      face(tint(tin,1.21),[x+.033,3.637,edge],[x+.066,3.583,edge],[x+.066,5.107,-1.115],[x+.033,5.16,-1.115])
    }
    box(0,3.481,edge,14.43,.223,.136,cream)
    box(0,3.565,edge+.062*side,14.44,.073,.056,teal)
    for(const x of [-7.103,-6.533,-3.264,0,3.264,6.533,7.103]){
      bar([x,3.455,edge],[x,4.994,-1.115],.131,.177,Math.abs(x)>7?cream:wood)
    }
    const x=6.505*side
    box(x,3.394,-1.115,.192,.23,9.28,teal)
    for(const a of sides)bar([x,3.484,-1.114+a*2.363],[x,4.831,-1.115],.141,.116,cream)
    box(x,4.198,-1.115,.153,1.43,.121,cream)
  }
  box(0,5.117,-1.115,14.46,.13,.209,teal)
  for(const x of [-6.508,-1.779,1.779,6.508]){
    box(x,1.777,2.721,.213,3.431,.213,cream)
    box(x,.555,2.721,.263,.843,.257,teal)
    box(x,.966,2.721,.274,.093,.273,sea)
    solid(x,2.721,.278,.278)
    for(const side of sides)if(Math.abs(x+side)<6.9)
       bar([x,2.49,2.721],[x+side*.934,3.344,2.721],.139,.144,cream)
    bar([x,2.439,2.734],[x,2.784,4.592],.044,.046,dark)
  }
  box(0,3.346,2.73,13.86,.262,.237,teal)
  box(0,2.754,4.598,13.973,.059,.073,dark)

  // Striped canvas awning and stitched scalloped valance.
  const stripeCount=29
  for(let i=0;i<stripeCount;i++){
    const a=-6.982+i*(13.964/stripeCount),b=a+13.964/stripeCount
    const color=tint(i%2?cream:red,.91+.089*rng())
    face(color,[a,2.788,4.694],[b,2.788,4.694],[b,3.453,2.81],[a,3.453,2.81])
    const points=[[a,2.788,4.694],[a,2.632,4.707]]
    for(let j=1;j<=6;j++)points.push([a+(b-a)*j/6,2.632-.111*Math.sin(j*pi/6),4.707])
    points.push([b,2.788,4.694])
    face(tint(color,.937),...points)
    face(color,[a,2.793,4.694],[a+.013,2.798,4.694],[a+.013,3.466,2.81],[a,3.459,2.81])
  }
  for(const k of sides){
    const x=k*6.982
    face(red,[x,2.79,4.692],[x,3.451,2.812],[x,2.808,2.812])
  }

  // Recessed, framed sign board. Its painted face is supplied by the caller.
  const S=group.userData.sign
  box(0,S.y,2.911,S.w+.22,S.w*.5+.243,.227,teal)
  for(const k of sides){
    box(k*(S.w*.5+.036),S.y,3.033,.072,S.w*.5+.141,.091,cream)
    box(0,S.y+k*(S.w*.25+.036),3.033,S.w,.072,.091,cream)
    box(k*2.172,5.144,2.712,.17,3.31,.168,wood)
    bar([k*2.17,5.875,2.705],[k*2.17,4.903,-.125],.091,.113,wood)
    bar([k*1.771,6.797,2.7],[k*1.771,6.797,3.485],.055,.056,dark)
    round(k*1.771,6.662,3.472,.173,.068,.109,teal)
  }
  for(let i=-2;i<=2;i++){
    const x=i*2.585
    round(x,2.687,.791,.022,.022,1.638,dark,5)
    round(x,2.585,.791,.109,.114,.133,0xffe0a6)
    round(x,2.679,.791,.264,.088,.183,teal)
  }

  function label(x,y,z,price){
    box(x,y-.201,z,.041,.406,.054,wood)
    box(x,y,z,.503,.322,.043,plank)
    plane(x,y,z+.028,.464,.278,black)
    const code=[63,6,91,79,102,109,125,7,127,111][price]
    for(let j=0;j<7;j++)if(code&1<<j){
      const [u,v]=[[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]][j]
      plane(x-.061+u*.058,y+v*.053,z+.031,u?.022:.128,u?.12:.022,chalk)
    }
    plane(x+.047,y-.073,z+.032,.022,.022,chalk)
    for(const a of [x+.104,x+.178]){
      plane(a,y+.044,z+.033,.059,.111,chalk)
      plane(a,y+.044,z+.036,.027,.074,black)
    }
  }
  function crate(x,y,z,w,d,angle){
    local(x,y,z,0,angle,0,()=>{
      box(0,0,0,w,.073,d,tint(wood,.67))
      for(const side of sides){
        for(let i=0;i<2;i++)box(0,.099+.145*i,side*d*.5,w,.12,.044,tint(plank,.87+.19*rng()))
        box(side*(w/2-.025),.152,0,.053,.295,d,tint(plank,.84))
        for(const k of sides)box(side*(w/2-.074),.146,k*(d/2-.039),.079,.33,.071,wood)
      }
    })
  }
  const produce=[
    [0xf19921,0xef8717,0xe69413,0xf28519],
    [0xf4d342,0xe3cf38,0xffdf56,0xecc733],
    [0x648642,0x486535,0x527442,0x79984a],
    [0xe77c3b,0xe46937,0xf08b3a,0xff9432],
    [0xa7b64a,0x98b748,0x679143,0x7ba343],
    [0xfb962a,0xff8a17,0xfb9d35,0xe88919]
  ]
  for(const side of sides){
    const x=side*4.116
    box(x,.551,2.916,4.189,.782,1.275,teal)
    box(x,.877,2.907,4.31,.128,1.36,plank)
    solid(x,2.906,4.283,1.354)
    for(let j=0;j<4;j++)plane(x,.258+j*.16,3.559,4.127,.143,tint(sea,.79+.183*rng()))
    for(const k of sides)box(x+k*1.945,.516,3.61,.086,.719,.073,cream)
    for(let i=0;i<3;i++){
      const id=side<0?i:i+3, a=x+(i-1)*1.403
      crate(a,1.058,2.944,1.365,1.14,.252)
      local(a,1.058,2.944,0,.252,0,()=>{
        box(0,.138,0,1.268,.202,1.05,tint(produce[id][0],.49))
        let cols=id===2?3:id===4?6:5,rows=id===2?2:4
        const rx=1.148/(2*cols),rz=.958/(2*rows)
        for(let layer=0;layer<=1;layer++)
        for(let j=0;j<cols-layer;j++)
        for(let k=0;k<rows-layer;k++){
          if(layer&&rng()<.36)continue
          const u=(j-(cols-layer-1)/2)*2.05*rx+.025*(rng()-.5)
          const v=(k-(rows-layer-1)/2)*2.05*rz+.023*(rng()-.5)
          const y=.239+rx*(.48+layer*1.23)+.023*rng()
          fruit(u,y,v,rx*1.08,rx*.994,rz*1.04,pick(produce[id]))
          if(id!==2&&rng()<.23)leaf(u,y+rx*.88,v,rng()*tau,.036,.117,.055,0x5b7633)
          if(id===2)for(let t=-1;t<=1;t++) {
            const q=t*.54
            for(let j=0;j<5;j++){
              function stripe(a,b){
                const s=a*pi/5
                return [u+rx*Math.sin(s)*Math.sin(q+b),y+rx*Math.sin(s)*Math.cos(q+b),v+rz*Math.cos(s)]
              }
              if(j===0)face(0x355e32,stripe(0,0),stripe(1,0),stripe(1,.11))
              else if(j===4)face(0x355e32,stripe(4,0),stripe(5,0),stripe(4,.11))
              else face(0x355e32,stripe(j,0),stripe(j+1,0),stripe(j+1,.11),stripe(j,.11))
            }
          }
        }
      })
      label(a+.32,1.928,2.532,[3,2,6,4,3,5][id])
    }
  }
  // Till, lemonade dispenser and a few jars of preserves.
  box(-.348,.643,2.038,2.16,.968,1.021,teal)
  box(-.348,1.138,2.038,2.28,.103,1.119,cream)
  solid(-.348,2.038,2.26,1.1)
  box(-.66,1.317,2.121,.581,.264,.41,0xb8b8a6)
  box(-.66,1.563,2.157,.49,.286,.226,dark)
  plane(-.66,1.57,2.278,.406,.174,0x658275)
  for(let i=-2;i<=2;i++)plane(-.62+i*.052,1.57,2.283,.027,.062,0xc0d392)
  round(.224,1.194,2.137,.243,.22,.179,cream)
  round(.224,1.367,2.137,.218,.215,.451,0xe49328)
  round(.224,1.804,2.137,.233,.233,.072,cream)
  round(.224,1.872,2.137,.058,.057,.045,dark)
  box(.224,1.452,2.38,.055,.059,.106,dark)
  for(const side of sides)for(let i=0;i<6;i++){
    const x=side*(2.18+i*.411),z=-3.941
    round(x,.996,z,.149,.147,.385,pick([0xca5c22,0xb48d37,0x993c2b]),7)
    round(x,1.105,z,.151,.151,.145,cream,7)
    round(x,1.366,z,.154,.152,.059,brass,7)
  }
  for(const k of sides){
    const x=k*6.593
    round(x,.01,4.239,.257,.422,.712,terraColor(),11)
    round(x,.616,4.239,.447,.447,.116,plank,11)
    for(let i=0;i<23;i++)leaf(x,.729,4.239,i*2.4,.156,.33+rng()*.519,.36+rng()*.966,pick([0x3e7348,0x6e8c39,0x479068]))
    solid(x,4.239,.721,.715)
  }
  function terraColor(){return pick([0xab5e43,0x985031])}

  // One seating area each side of the stand. Their footprint includes
  // the attached benches, not the umbrella overhang.
  function picnic(x,z){
    const faded=pick([0x62837a,0xba6442,0xbe8751])
    for(let i=-2;i<=2;i++)box(x,.775,z+i*.196,2.772,.092,.182,tint(plank,.79+.232*rng()))
    for(const k of sides){
      for(const j of [-1,1])box(x,.432,z+k*.873+j*.092,2.846,.074,.173,faded)
      box(x+k*.868,.344,z,.129,.106,2.05,wood)
      for(const j of sides)
        bar([x+k*.867,0,z+j*.61],[x+k*.867,.737,z+j*.264],.137,.136,wood)
    }
    solid(x,z,2.813,2.006)
  }
  picnic(-9.173,3.752)
  picnic(9.211,1.902)
  const ux=9.211,uz=1.902
  round(ux,.06,uz,.036,.036,3.53,wood)
  for(let i=0;i<12;i++){
    const axis=(t,r,h)=>[ux+r*Math.cos(t*pi/6),h,uz+r*Math.sin(t*pi/6)]
    const a=axis(i,2.047,2.789),b=axis(i+1,2.047,2.789)
    const A=axis(i,1.34,3.163),B=axis(i+1,1.34,3.163),tone=i%2?cream:sea
    face(tone,[ux,3.434,uz],B,A)
    face(tone,A,B,b,a)
    face(tint(tone,.92),a,b,axis(i+1,2.047,2.577),axis(i,2.047,2.577))
  }
  for(let k=0;k<3;k++){
    const x=-9.016+.513*(k%2),z=-1.719-.921*k
    for(let i=0;i<=k;i++)crate(x,i*.361+.059,z,1.449,.812,0)
    solid(x,z,1.468,.852)
  }

  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(p.length/3*2),2))
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  return group
}
