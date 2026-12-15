window.runTrack=()=>{
 start('race')
 const results=[]
 let prev=0
 for(let t=0;t<150*60+2&&state==='drive';t++){
   let a=[car.x,car.z],b=gates[level],to=pointDist(a,b),ideal=getYaw(a,b),yaw=diff(ideal,car.yaw),v=car.v
   let maxV=nextTurn()==='straight'||nextTurn()==='finish'?40:Math.min(39,Math.sqrt(Math.max(0,to-15)*32+13**2))
   key.clear()
   if(v<maxV+1)key.add('KeyW')
   else if(v>maxV+3)key.add('KeyS')
   if(yaw>.073)key.add('KeyA')
   if(yaw<-.073)key.add('KeyD')
   moveTraffic(1/60)
   simulate(1/120)
   if(state==='drive')simulate(1/120)
   if(level!==prev||t%600===0){prev=level;results.push([level,elapsed.toFixed(1),car.x.toFixed(2),car.z.toFixed(2),Math.round(car.v*3.6),Math.round(car.yaw*180/PI)])}
 }
 console.log('run results',JSON.stringify(results))
}
window.gotoPoint=(x,z,yaw,m='free',l=0)=>{
 if(mode!==m||state!=='drive')start(m)
 level=l;updateMarker()
 car.x=x;car.z=z;car.yaw=car.cam=car.course=yaw;car.v=0
 run=true;elapsed=30
}
window.scoreGems=()=>{start('free');for(let a of gems){car.x=a.x;car.z=a.z;simulate(1/60)}console.log('gems',level,'fuel',car.fuel)}
window.timeOut=()=>{start('race');elapsed=149.9;run=true}
window.fps=()=>[resolution,renderer.info.render.calls,renderer.info.render.triangles,JSON.stringify({state,mode,level,car})]
window.summary=()=>({x:car.x,z:car.z,mph:car.v,yaw:car.yaw,level,run,mode,state,truck,elapsed,fps:samples/slow})
window.runCoast=()=>{
 start('free',false)
 let results=[]
 for(let j=-360;j<=360;j+=90){
  let check=[]
  for(let way of [1,-1]){
   car.x=way===1?3:64;car.z=j;car.v=0;car.yaw=car.course=car.cam=-way*PI/2;car.turn=0;invuln=20
   key.clear();key.add('KeyW')
   for(let i=0;i<1100;i++){
    simulate(1/120)
    if(way===1?car.x>=76:car.x<=1)break
   }
   check.push([+car.x.toFixed(1),+car.z.toFixed(1)])
  }
  results.push([j,check[0][0]>=76&&check[1][0]<=1,...check])
 }
 key.clear()
 console.log('PASSAGES',JSON.stringify(results))
 start('free',true)
 car.x=81;car.z=183;car.yaw=car.course=-Math.PI/2;invuln=30
 key.add('KeyW')
 for(let j=0;j<370;j++)simulate(1/120)
 console.log('sea edge',JSON.stringify(summary()),'coast',coastX(car.z))
 key.clear();start('free',true)
 let checkpoints=[]
 for(let j=0;j<2000;j++){
  key.add('KeyW')
  simulate(1/120)
  if(j%360===0)checkpoints.push([car.x,car.z,car.v])
 }
 console.log('coastal',JSON.stringify(checkpoints));key.clear()
}
