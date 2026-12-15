const assert=require("node:assert/strict")
const road=[{x:-360,y:180}]
let loop
function to(u,z){let a=road.at(-1);curve((-a.x*2+u)/3,(a.y*2+z)/3,(-a.x+u*2)/3,(a.y+z*2)/3,u,z)}
function curve(x1,y1,x2,y2,x3,y3){
 const {x,y}=road.at(-1)
 const steps=Math.ceil((Math.hypot(x1+x,y1-y)+Math.hypot(x2-x1,y2-y1)+Math.hypot(x3-x2,y3-y2))/3)
 for(let i=1;i<=steps;i++){
  const t=i/steps,s=1-t,b=(a,k,l,m)=>Math.round((a*s*s*s+3*k*s*s*t+3*l*s*t*t+m*t*t*t)*1000)/1000
  road.push({x:-b(-x,x1,x2,x3),y:b(y,y1,y2,y3)})
 }
}
to(426,180);curve(461,180,472,153,501,153);curve(533,153,548,180,578,180);to(696,180);to(803,180)
loop=road.length-1
to(1087,180)
curve(1162,180,1206,147,1206,78)
curve(1206,4,1153,-73,1061,-73)
to(997,-73)
curve(927,-73,938,-26,866,-26)
curve(765,-26,749,32,780,94)
curve(794,122,803,146,803,180)
const gems=[{x:-668,y:180},{x:-1148,y:road.find(p=>p.x< -1148).y},{x:-866,y:-26}]
const ground=(x,z)=>.145
const height=x=>.167+(Math.abs(x+623)>=40?0:1.4*Math.cos((x+623)*Math.PI/80)**2)
module.exports={road,loop,gems,ground,height}
if(require.main===module){console.log({loop,total:road.length,meters:road.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-road[i].x,p.y-road[i].y),0),gems});require('fs').writeFileSync('work/grove-test-route.json',JSON.stringify({countryRoad:road,countryLoop:loop,gems}))}
