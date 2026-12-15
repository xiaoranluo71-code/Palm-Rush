// Two back-lit analogue gauges with a digital trip display. Bake the dials once,
// then upload only when the rounded instrument readings or telltales change.
function makeCluster(truck) {
  function panel() {
    const c=document.createElement('canvas')
    c.width=750;c.height=270
    const g=c.getContext('2d',{alpha:false})
    g.scale(2,2)
    g.textAlign='center';g.textBaseline='middle'
    return g
  }
  const base=panel(),live=panel(),texture=new THREE.CanvasTexture(live.canvas)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=2
  const ice=truck?'#6bdcff':'#ffab4f',white=truck?'#f2faff':'#fff5db',red='#ff4836'
  const angle=t=>Math.PI*(.75+1.5*t)
  const maxRev=truck?7:9
  function type(g,value,x,y,sz,color,style='bold',w=375) {
    g.fillStyle=color;g.font=style+' '+sz+'px Arial, sans-serif'
    g.fillText(value,x,y,w)
  }
  function ring(g,r,color,width=0,a=0,b=Math.PI*2) {
    g.beginPath();g.arc(0,0,r,a,b)
    if(width) {g.lineWidth=width;g.strokeStyle=color;g.stroke()}
    else {g.fillStyle=color;g.fill()}
  }
  function line(g,x,y,x2,y2,c,width) {
    g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=c;g.lineWidth=width;g.stroke()
  }
  function gradient(y1,y2,...colors) {
    const gr=base.createLinearGradient(0,y1,0,y2)
    colors.forEach((col,i)=>gr.addColorStop(i/(colors.length-1),col));return gr
  }
  base.fillStyle=gradient(0,135,'#191c20','#070809','#040405','#101215')
  base.fillRect(0,0,375,135)
  const chrome=truck?['#747f85','#34373d','#13151b','#565963','#1e2024']:['#61332a','#222226','#19191c','#484747','#161619']
  const rpmX=truck?68:307,kmX=375-rpmX
  for (const x of [rpmX,kmX]) {
    const tach=x===rpmX,steps=tach?maxRev*5:48
    base.save();base.translate(x,67.5)
    ring(base,65,'#030405')
    ring(base,63,gradient(-63,63,...chrome))
    ring(base,60.5,'#0a0c0f')
    const enamel=base.createRadialGradient(0,-14,3,0,0,60)
    enamel.addColorStop(0,truck?'#192734':'#2b2323')
    enamel.addColorStop(.76,truck?'#0c1118':'#100f0f');enamel.addColorStop(1,'#040608')
    ring(base,59,enamel)
    ring(base,58,ice,1.3,angle(0),angle(1))
    ring(base,32,'#30343a',.6,angle(0),angle(1))
    const limit=truck?.78:.83
    if(tach)ring(base,56.9,'#d82516',3.6,angle(limit),angle(1))
    for(let i=0;i<=steps;i++){
      const t=i/steps,major=i%(tach?5:4)===0,
        danger=tach&&t>=limit,r=major?48:52,a=angle(t),cs=Math.cos(a),sn=Math.sin(a)
      line(base,r*cs,r*sn,56*cs,56*sn,danger?red:major?white:ice,major?2.3:1)
      if(major)type(base,i/(tach?5:.2),40*cs,40*sn+.5,tach?10.7:8.6,danger?red:white,truck?'bold':'italic bold',tach?14:17)
    }
    type(base,tach?'×1000':'km/h',0,-20,6.4,white)
    type(base,tach?'RPM':truck?'4×4':'GT',0,24,7.2,ice,'italic bold')
    ring(base,59.6,'#646971',.65)
    base.restore()
  }
  const mid=187.5
  base.fillStyle=truck?gradient(12,117,'#13232e','#071018','#0b171f'):gradient(12,117,'#2b1b15','#100c0d','#201613')
  base.fillRect(133,12,109,105)
  for(let y of [12,117])line(base,133,y,242,y,ice,1.1)
  type(base,truck?'C A Y O':'K E S T R E L',mid,22,8.4,ice,truck?'bold':'italic bold')
  type(base,'km/h',176,76,10,white)
  line(base,140,85,235,85,'#52575b',.6)
  type(base,'N₂O',151,101,9,white,'bold')
  const gearColor='#99ffc9'
  function needle(x,t) {
    live.save();live.translate(x,67.5);live.rotate(angle(t))
    live.fillStyle='#100d0e';live.fillRect(-12,-1.1,67,3.8)
    live.fillStyle=truck?'#ff5339':'#ff2828'
    live.beginPath();live.moveTo(-12,-2.1);live.lineTo(56,-.8);live.lineTo(56,.8);live.lineTo(-12,2.1);live.closePath();live.fill()
    line(live,5,-1.2,54,-.48,'#ffceae',.84)
    live.restore()
    live.save();live.translate(x,67.5)
    ring(live,7,'#020405');ring(live,5.6,'#aeb7bd');ring(live,4.4,'#22262b')
    live.restore()
  }
  let previous='',gear=0
  function update(speed,turn,brake,boost,fuel,time) {
    const v=Math.abs(speed),km=Math.round(v*3.6),mode=speed<-.1?'R':speed>.2?'D':'N'
    // Use the same upshift / downshift thresholds as the engine sound.
    while(gear<4&&v>(gear+1)*13)gear++
    while(gear>0&&v<gear*13-3)gear--
    const rev=Math.round(Math.min(.97,(truck?.113:.125)+Math.min(v/13,1)*.36+
      (v-gear*13)/13*.32+.028*gear+(boost?.115:0))*100)
    const fill=Math.round(Math.max(0,Math.min(1,fuel))*12)
    const signal=Math.abs(turn)>.55&&time% .74<.42?Math.sign(turn):0
    const key=[km,mode,rev,brake,boost,fill,signal].join('|')
    if(previous===key)return
    previous=key
    live.drawImage(base.canvas,0,0,375,135)
    needle(rpmX,rev/100);needle(kmX,km/240)
    type(live,km,176,52,45,white,truck?'bold':'italic bold',72)
    const light=mode==='R'?'#ffb556':gearColor
    live.lineWidth=1;live.strokeStyle=light;live.strokeRect(215,39,20,24)
    type(live,mode,225,52,17,light)
    if(brake)type(live,'(!)',225,75,10,red)
    for(let i=0;i<12;i++){
      live.fillStyle=i<fill?(boost?'#afffff':ice):'#333c42'
      live.fillRect(164+6*i,96,4.6,9)
    }
    if(signal){
      live.save();live.translate(mid-signal*43,22);live.scale(-signal,1)
      live.fillStyle='#56ff95';live.fillRect(-6,-1.6,8,3.2)
      live.beginPath();live.moveTo(1,-5);live.lineTo(7,0);live.lineTo(1,5);live.fill()
      live.restore()
    }
    texture.needsUpdate=true
  }
  update(0,0,false,false,1,0)
  return {texture,update}
}
