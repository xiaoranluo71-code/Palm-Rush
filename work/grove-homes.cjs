// Small Gulf Coast homes. Local +Z faces the road. Colours are stored in
// linear space; a house, its porch, driveway and yard share one surface.
const T = require('three')
const pi=Math.PI, sides=[-1,1], tau=2*pi
const palettes=[
  // plaster, trim, shutters, front door, metal, clay
  [0x96c8bf,0xf7efe1,0x24575c,0xb95137,0xb9c4bc,0xae593d],
  [0xf2ddae,0xf7f2dd,0x317973,0x246361,0x8eaaa4,0xb95f40],
  [0xe3aa92,0xf8efda,0x515e55,0x774a32,0x899e94,0xb3593d],
  [0xeae2d2,0xe5d4b4,0x41798a,0xd37c45,0x849fa4,0xc27e53],
  [0xb7cbd2,0xfaefda,0x425467,0xac6643,0x91abae,0xa35438],
  [0xb5c8a7,0xfaf1db,0x3a645c,0x835639,0xb5b1a6,0xa95c40],
  [0xf1ceba,0xf3ead9,0x326569,0x317977,0x95b2b0,0xb57853],
  [0xd2d7bb,0xf0e9d4,0x53664f,0x974833,0x879d95,0xb46647]
]
module.exports=function home(index=0){
  const group=new T.Group(), solids=group.userData.solids=[]
  const style=index%5
  group.name=['Bayside veranda','Coral cottage','Casa del Sol','Sun terrace','Key bungalow'][style]+' '+index
  let seed=(index+1)*136697
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=arr=>arr[Math.floor(rand()*arr.length)]
  const [plaster,trim,accent,door,metal,clay]=palettes[index*3%8]
  const stone=0xc0b6a5, shadow=0x34393b, terra=0xaa6243, wood=0x8b664a
  const col=(c,f=1)=>new T.Color(c).multiplyScalar(f)
  const pos=[],nor=[],rgb=[],idx=[]
  let ox=0,oz=0,yaw=0,c=1,s=0
  // Use a local coordinate system per facade and per roof plane.
  function frame(x,z,r,draw){
    const old=[ox,oz,yaw,c,s]
    ox+=c*x+s*z;oz+=c*z-s*x
    yaw+=r;c=Math.cos(yaw);s=Math.sin(yaw)
    draw()
    ;[ox,oz,yaw,c,s]=old
  }
  function face(color,...points){
    const [a,b,d]=points
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],p=d[0]-a[0],q=d[1]-a[1],r=d[2]-a[2]
    const nx=v*r-w*q,ny=w*p-u*r,nz=u*q-v*p,l=Math.hypot(nx,ny,nz)
    if(l<1e-8)return
    let j=pos.length/3
    const base=col(color)
    for(const [x,y,z,light=1] of points){
      pos.push(ox+c*x+s*z,y,oz+c*z-s*x)
      nor.push((c*nx+s*nz)/l,ny/l,(c*nz-s*nx)/l)
      rgb.push(base.r*light,base.g*light,base.b*light)
    }
    for(let i=2;i<points.length;i++)idx.push(j,j+i-1,j+i)
  }
  function pane(color,x,y,z,w,h,a=.97,b=1){
    const l=x-w/2,r=x+w/2,u=y+h/2,v=y-h/2
    face(color,[l,v,z,a],[r,v,z,a],[r,u,z,b],[l,u,z,b])
  }
  function box(color,x,y,z,w,h,d){
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2
    const A=[a,l,f,.89],B=[b,l,f,.89],C=[b,t,f],D=[a,t,f],E=[a,l,k,.89],F=[b,l,k,.89],G=[b,t,k],H=[a,t,k]
    face(color,A,B,C,D);face(color,F,E,H,G);face(color,E,A,D,H);face(color,B,F,G,C)
    face(color,D,C,G,H);face(col(color,.71),E,F,B,A)
  }
  function solid(x,z,w,d){solids.push({x,z,w,d})}
  function rod(color,x,y,z,rx,rz,h,n=8,bottom=1){
    const at=(i,t)=>[x+Math.cos(i*tau/n)*rx*t,y+(t===1?h:0),z+Math.sin(i*tau/n)*rz*t]
    const top=[]
    for(let i=0;i<n;i++){
      const a=at(i,1),b=at(i+1,1),lo=[x+(a[0]-x)*bottom,y,z+(a[2]-z)*bottom,.82],hi=[x+(b[0]-x)*bottom,y,z+(b[2]-z)*bottom,.82]
      face(color,lo,a,b,hi);top.unshift(a)
    }
    face(color,...top)
  }
  function slope(color,x,y,xx,yy,z,width,depth){
    const angle=Math.atan2(yy-y,xx-x)
    const a=Math.sin(angle)*width/2,b=Math.cos(angle)*width/2
    const q=[[x+a,y-b],[xx+a,yy-b],[xx-a,yy+b],[x-a,y+b]]
    const p=q.map(([u,v])=>[u,v,z+depth/2]),r=q.map(([u,v])=>[u,v,z-depth/2])
    face(color,...p)
    for(let i=0;i<4;i++){let j=(i+1)%4;face(color,r[i],r[j],p[j],p[i])}
  }

  // Hipped and gabled roofs use raised ribs clipped to each sloping face.
  // Tile courses have a short shadow below the nose of each row.
  function roof(x,z,width,depth,y,rise,hip,tile,rot=0){
    frame(x,z,rot,()=>{
      const tone=tile?clay:metal
      const ridge=hip?Math.max(0,(width-depth)*.5):width*.5
      function pitch(span,run,top){
        const half=span*.5,edge=run*.5
        const at=(u,v,dy=0)=>[u,y+v*rise+dy,edge*(1-v)]
        const shade=col(tone,.93+rand()*.11)
        if(top<.01)face(shade,at(-half,0),at(half,0),at(0,1))
        else face(shade,at(-half,0),at(half,0),at(top,1),at(-top,1))
        box(trim,0,y-.105,edge-.047,span,.206,.11)
        box(col(tone,.78),0,y-.02,edge+.007,span,.061,.063)
        let count=Math.ceil(span/(tile?.234:.48))
        for(let i=1;i<count;i++){
          let u=span*i/count-half,t=top===half?1:Math.min(1,(half-Math.abs(u))/(half-top))
          let a=tile?.046:.021,h=tile?.039:.032
          const k=.88+.21*rand()
          face(col(tone,.68*k),at(u-a,0,.004),at(u,0,h),at(u,t,h),at(u-a,t,.004))
          face(col(tone,1.07*k),at(u,0,h),at(u+a,0,.004),at(u+a,t,.004),at(u,t,h))
        }
        if(tile) for(let v=.34/edge;v<.99;v+=.34/edge){
          let u=half+(top-half)*v
          face(col(tone,.54),at(-u,v,.002),at(u,v,.002),at(u,v,.032),at(-u,v,.032))
        }
      }
      for(const side of sides){
        frame(0,0,side===1?0:pi,()=>pitch(width,depth,ridge))
        if(!hip)frame(0,0,side*pi/2,()=>{
            const f=width*.5-.19
            face(plaster,[-depth/2,y-.1,f],[depth/2,y-.1,f],[0,y+rise-.025,f])
            for(const sign of sides)slope(trim,sign*depth*.5,y-.085,0,y+rise-.065,width*.5,.178,.115)
            if(rise>.78){
              pane(accent,0,y+.32,f+.012,.88,.42)
              for(let j=0;j<4;j++)pane(trim,0,y+.17+j*.09,f+.022,.86,.034)
            }
        })
      }
      if(hip){
        for(const sign of sides){
          frame(0,0,sign*pi/2,()=>frame(0,ridge,0,()=>pitch(depth,depth,0)))
          for(const side of sides){
            const a=[side*width/2,y+.024,sign*depth/2],b=[side*ridge,y+rise+.044,0]
            face(col(tone,1.05),[a[0]-.061,a[1],a[2]],a.map((v,i)=>i===1?v+.05:v),
                 [b[0],b[1]+.05,b[2]],[b[0]-.061,b[1],b[2]])
          }
        }
      }
      box(tone,0,y+rise+.031,0,Math.max(.14,2*ridge+.09),.117,.152)
      face(col(trim,.58),[-width/2,y-.18,-depth/2],[width/2,y-.18,-depth/2],[width/2,y-.18,depth/2],[-width/2,y-.18,depth/2])
    })
  }

  function windowUnit(x,w,front,shutters){
    const y=1.91,h=1.46
    pane(shadow,x,y,.009,w+.17,h+.14)
    pane(trim,x,y,.019,w+.125,h+.103)
    pane(accent,x,y,.025,w,h)
    const glint=pick([0x52737e,0x476873,0x546c77,0x647e7b])
    pane(glint,x,y,.034,w-.08,h-.09,.35,1.13)
    pane(0x273e43,x,y-.279,.039,w-.09,.795,.61,1.12)
    pane(trim,x,y,.046,.045,h)
    pane(trim,x,y+.13,.046,w,.045)
    if(front){
      for(const side of sides)pane(trim,x+side*w*.251,y+.37,.049,.023,.66)
      pane(trim,x,y+.378,.049,w,.023)
      if(rand()<.52){
        for(const side of sides)face(0xd8c5a7,[x+side*(w/2-.055),y-.66,.041,.51],[x+side*w*.294,y-.66,.041,.36],[x+side*w*.435,y+.66,.041,.77],[x+side*(w/2-.055),y+.66,.041,.72])
      }
    }
    box(trim,x,y-h/2-.066,.069,w+.24,.09,.205)
    if(shutters){
      for(const side of sides){
        const a=x+side*(w/2+.262)
        box(accent,a,y,.036,.338,1.53,.083)
        pane(col(accent,.58),a,y,.084,.267,1.37)
        for(let i=0;i<10;i++){
          let v=y-.634+i*.139
          face(col(accent,1.28),[a-.132,v,.113],[a+.132,v,.113],[a+.132,v+.071,.085],[a-.132,v+.071,.085])
        }
      }
    } else if(front || style===3){
      face(accent,[x-w*.55,2.49,.5],[x+w*.55,2.49,.5],[x+w*.55,2.75,.04],[x-w*.55,2.75,.04])
      pane(accent,x,2.435,.50,w*1.1,.12)
    }
  }

  function pot(x,y,z,big){
    const radius=big?.263:.19,h=big?.444:.322
    const potColor=pick([terra,0x777e77,0xb08061,0x46635c])
    rod(potColor,x,y,z,radius,radius,h,9,.69)
    rod(col(potColor,1.13),x,y+h-.067,z,radius*1.08,radius*1.08,.078,9)
    for(let i=0;i<12;i++){
      let a=i*2.4,k=big?.86:.56,u=Math.cos(a),v=Math.sin(a)
      const top=y+h+k*(.31+.65*rand()),r=(.19+rand()*.41)*k
      const A=[x,y+h,z],B=[x+u*r,top,z+v*r],C=[x+u*r*.68,(top+y+h)*.5+.07,z+v*r*.68]
      const green=pick([0x34624a,0x788542,0x567746,0x91a14c,0x678c55])
      face(green,A,B,[C[0]-v*.092,C[1],C[2]+u*.092])
      face(col(green,.66),B,A,[C[0]+v*.092,C[1]-.034,C[2]-u*.092])
    }
  }

  const sign=(index%2===0?1:-1), width=11.1+rand()*.98, front=2.79, rear=-4.66
  const base=.39, eave=3.38+(style===4?.21:0), entry=style===4?-sign*1.88:0
  const gallery=style===0?width-.38:style===2?7.3:style===3?5.5:3.7
  const galleryX=style===3?sign*1.16:entry
  const porchZ=4.54,postZ=4.29
  box(col(stone,.73),0,.183,(front+rear)/2,width+.17,.46,front-rear+.12)
  box(plaster,0,(base+eave)/2,(front+rear)/2,width,eave-base,front-rear)
  solid(0,(front+rear)/2,width+.17,front-rear+.12)
  box(trim,0,eave-.21,(front+rear)/2,width+.088,.18,front-rear+.11)
  if(style===3){
    box(trim,0,eave-.039,-.92,width+.89,.232,8.28)
    box(accent,0,eave+.105,-.92,width+.83,.08,8.2)
    box(plaster,0,eave+.238,-.92,width+.05,.278,7.57)
    box(trim,0,eave+.431,-.92,width+.18,.109,7.76)
    box(plaster,-sign*3.47,eave+.569,2.21,2.41,1.04,1.59)
    box(trim,-sign*3.47,eave+1.111,2.21,2.59,.138,1.79)
    for(let i=0;i<3;i++)box(accent,-sign*3.47,eave+.513+i*.163,3.052,2.25,.065,.098)
  } else {
    roof(0,-.935,width+.84,8.31,eave,style===1?1.78:style===2?1.24:1.53,
         style!==1,style===2||style===1&&index%2===0)
    if(style===4)roof(2.72*sign,2.13,2.62,5.55,eave+.115,1.15,false,false,pi/2)
  }

  frame(0,front,0,()=>{
    for(const side of sides){
      const x=side*(width*.5-.12)
      box(trim,x,1.85,.022,.18,2.88,.126)
      const outside=style===2||style===4
      windowUnit(side*(outside?width*.5-1.52:width*.326),outside?1.45:1.65,true,style!==3)
    }
    if(style===4)windowUnit(.68*sign,1.23,true,false)
    // Recessed, panelled door, brass hardware, porch light and mat.
    box(trim,entry,1.516,.065,1.34,2.262,.158)
    pane(shadow,entry,1.482,.15,1.164,2.18)
    pane(door,entry,1.482,.166,1.086,2.129,.74,1.03)
    pane(col(door,.62),entry,1.942,.174,.849,.928)
    pane(0x46676f,entry,1.942,.18,.77,.841,.36,1.26)
    pane(trim,entry,1.94,.183,.04,.85)
    pane(trim,entry,1.96,.183,.78,.037)
    for(const k of sides){
      pane(col(door,.62),entry+k*.221,.942,.175,.392,.76)
      pane(door,entry+k*.221,.942,.18,.343,.70)
    }
    box(0xc6995c,entry+.428,1.385,.193,.056,.233,.041)
    box(0xe9c785,entry+.356,1.393,.234,.173,.034,.068)
    box(shadow,entry-.819,2.154,.094,.132,.317,.146)
    box(0xf4dfab,entry-.819,2.205,.2,.137,.186,.142)
    box(shadow,entry-.819,2.344,.196,.211,.083,.207)
    box(0x7c5e42,entry,.428,.55,1.11,.021,.59)
    // Small enamel address tile with seven-segment house number.
    let num=String(137+index*7)
    pane(accent,entry+.997,1.899,.059,.601,.281)
    for(let k=0;k<3;k++){
      const x=entry+.84+k*.159
      const code=[63,6,91,79,102,109,125,7,127,111][Number(num[k])]
      for(let j=0;j<7;j++)if(code&(1<<j)){
        const [dx,dy]=[[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]][j]
        pane(trim,x+.046*dx,1.899+.046*dy,.063,dx?.019:.109,dx?.104:.019)
      }
    }
  })
  for(const k of sides)frame(k*width/2,-.955,k*pi/2,()=>{
    for(const a of [-1.67,1.534])windowUnit(a,1.36,false,false)
    for(const a of [-3.53,3.53])box(trim,a,1.856,.051,.14,2.85,.091)
  })
  frame(0,rear,pi,()=>{
    for(const x of [-3.87,0,3.87])windowUnit(x,1.47,false,false)
    box(0xadaea2,1.78,.501,.34,.94,.832,.677)
    pane(shadow,1.78,.525,.688,.79,.634)
    for(let j=0;j<7;j++)pane(stone,1.78,.25+.089*j,.697,.822,.03)
    solid(-1.78,rear-.336,.94,.672)
  })

  // Arcade, porch or shaded stoop.
  box(stone,galleryX,.202,3.649,gallery,.414,1.782)
  box(0xe1d7c1,galleryX,.379,3.655,gallery+.09,.076,1.782)
  solid(galleryX,3.645,gallery+.09,1.804)
  for(let i=0;i<2;i++){
    box(stone,entry,.069*(2-i),4.72+i*.33,1.86,(2-i)*.138,.353)
    box(0xe6dfcf,entry,.138*(2-i),4.72+i*.33,1.91,.038,.373)
  }
  solid(entry,4.884,1.91,.708)
  const top=style===2?3.27:3.018, arc=style===2, posts=style===0?5:arc?3:1
  const dx=(gallery-.46)/posts
  box(trim,galleryX,top-.093,3.655,gallery+.51,.199,2.24)
  if(style===1){
    roof(galleryX,3.721,2.398,gallery+.7,top+.042,1.07,false,index%2===0,pi/2)
  } else if(style===3){
    for(const k of [0,1])box(accent,galleryX,top-.139*k,4.828,gallery+.76,.059,.189)
  } else {
    const y=arc?top+.18:eave+.077
    const paint=arc?clay:metal
    const a=galleryX-gallery*.5-.266,b=galleryX+gallery*.5+.266
    face(paint,[a,top,4.852],[b,top,4.852],[b,y,2.49],[a,y,2.49])
    for(const x of [a,b])face(trim,[x,top,4.852],[x,y,2.49],[x,top,2.49])
    box(paint,galleryX,top-.01,4.835,b-a,.079,.077)
    for(let x=a+.097;x<b-.07;x+=arc?.237:.41)
      face(col(paint,.54),[x,top,4.852],[x+.016,top+.041,4.852],[x+.016,y+.041,2.49],[x,y,2.49])
  }
  for(let j=0;j<=posts;j++){
    const x=galleryX+(j-posts*.5)*dx
    const w=arc?.329:style===3?.245:.167
    box(arc?plaster:trim,x,(top+.395)*.5,postZ,w,top-.395,w)
    box(style===1?accent:trim,x,.649,postZ,w+.124,.507,w+.126)
    box(trim,x,.93,postZ,w+.156,.09,w+.158)
    box(trim,x,top-.292,postZ,w+.148,.177,w+.154)
    if(j===posts)continue
    const mid=x+.5*dx
    if(arc){
      const half=(dx-w)*.5
      function point(t,y){return [mid-Math.cos(t)*half,y===undefined?2.244+.719*Math.sin(t):y,postZ+.17]}
      for(let k=0;k<12;k++){
        const a=k*pi/12,b=(k+1)*pi/12,u=point(a),v=point(b)
        face(plaster,u,v,point(b,top-.105),point(a,top-.105))
        face(trim,u,v,[v[0],v[1]+.096,v[2]+.022],[u[0],u[1]+.096,u[2]+.022])
        face(col(trim,.68),u,[u[0],u[1],u[2]-.34],[v[0],v[1],v[2]-.34],v)
      }
    } else if(style===0&&j!==2){
      for(const y of [.589,1.24])box(trim,mid,y,postZ,dx-.12,.104,.097)
      slope(trim,x+.079,.594,x+dx-.079,1.24,postZ+.018,.055,.055)
      slope(trim,x+.079,1.24,x+dx-.079,.594,postZ,.055,.055)
    }
  }
  // A pair of pots flanks the stoop. A few homes keep a small deck chair.
  for(const k of sides)pot(entry+1.143*k,.418,3.855,k===sign)
  if(style===0||style===2){
    const x=sign*(style===0?2.98:2.27)
    const hue=pick([0x457b7a,0xc19458,0x6c8b8c])
    box(hue,x,.829,3.552,.627,.076,.65)
    for(let i=0;i<5;i++)box(hue,x+(i-2)*.116,1.09,3.229,.096,.691-.026*Math.abs(i-2),.063)
    for(const side of sides){
      box(hue,x+.297*side,1.033,3.523,.101,.081,.69)
      for(const d of sides)box(wood,x+.258*side,.722,3.56+d*.239,.069,.62,.076)
    }
  }

  // The carport is open at vehicle height. Only the support posts collide.
  const drive=7.859*sign
  const hasPort=(index%4!==2)
  if(hasPort){
    const near=width*.5-.057,outside=9.771
    const middle=(near+outside)*sign*.5,w=outside-near
    box(trim,middle,2.777,1.018,w,.19,6.5)
    box(style===2?clay:metal,middle,2.895,1.018,w+.091,.062,6.607)
    for(let x=near+.211;x<outside;x+=.43)box(metal,x*sign,2.931,1.018,.033,.048,6.6)
    for(const z of [-2.043,1.047,4.091]){
      box(trim,9.576*sign,1.385,z,.157,2.742,.157)
      box(col(stone,.87),9.576*sign,.26,z,.273,.454,.273)
      solid(9.576*sign,z,.273,.273)
    }
  }
  // Separated pavement slabs and a narrow path to the door.
  for(let i=0;i<6;i++){
    const z=12.998-2.48*(i+.5)
    box(col(0xbcb6a9,.857+.129*rand()),drive,.015,z,3.443,.087,2.459)
  }
  for(let i=0;i<8;i++)
    box(col(0xcfc6b2,.85+rand()*.15),entry,.018,5.75+i*.962,1.525,.089,.917)

  // Short painted garden fence or low rendered wall, with room for the gate.
  const lo=entry-sign*1.304, hi=-sign*(8.82+rand()*.83)
  const w=Math.abs(hi-lo),mid=(lo+hi)*.5,zf=10.72+rand()*.81
  if(index%4!==0){
    if(style===2||style===3){
      box(plaster,mid,.363,zf,w,.727,.246)
      box(trim,mid,.751,zf,w,.078,.289)
      for(let i=0;i<=3;i++){
        const x=lo+(hi-lo)*i/3
        box(plaster,x,.524,zf,.322,1.055,.322)
        box(trim,x,1.083,zf,.371,.085,.376)
      }
    } else {
      for(const y of [.334,.762])box(trim,mid,y,zf,w,.086,.066)
      for(let i=0;i<=3;i++)box(trim,lo+(hi-lo)*i/3,.496,zf,.128,1.034,.13)
      const n=Math.ceil(w/.224)
      for(let i=0;i<n;i++){
        const x=lo+(hi-lo)*(i+.5)/n, h=.911+.035*Math.cos(i*.57)
        pane(trim,x,h*.5,zf+.07,.115,h)
        face(trim,[x-.0575,h,zf+.07],[x+.0575,h,zf+.07],[x,h+.073,zf+.07])
      }
    }
    solid(mid,zf,w+.24,.268)
  }

  const mailbox=sign*5.464
  box(wood,mailbox,.584,12.24,.132,1.19,.131)
  box(wood,mailbox,1.09,12.35,.14,.104,.621)
  const lid=pick([accent,0x5a656b,0x445a62,0x7e8576])
  box(lid,mailbox,1.217,12.325,.259,.179,.469)
  for(let i=0;i<7;i++){
    const a=pi*i/7,b=pi*(i+1)/7
    const round=(t,d)=>[mailbox+.13*Math.cos(t),1.301+.134*Math.sin(t),12.325+d]
    face(lid,round(a,.236),round(a,-.236),round(b,-.236),round(b,.236))
    for(const q of sides)face(lid,[mailbox,1.301,12.325+q*.236],round(a,q*.236),round(b,q*.236))
  }
  box(0xd44035,mailbox+.144,1.357,12.31,.027,.253,.029)
  box(0xd44035,mailbox+.144,1.485,12.36,.027,.078,.141)
  box(trim,mailbox,1.366,12.576,.069,.024,.032)
  solid(mailbox,12.294,.246,.359)

  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*pos.length/3),2))
  geometry.setIndex(idx)
  const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  return group
}
