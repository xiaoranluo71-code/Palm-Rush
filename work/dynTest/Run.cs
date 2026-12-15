using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using PalmRush;
class Test {
 static int cnt; static float nx, nz, sp;
 static Drive Solo(int num, float angle=0, float initial=0, float off=0) {
   List<Obstacle> parked=new List<Obstacle>();
   for(int j=0;j<num;j++)parked.Add(new Obstacle{x=0,z=-6-5.7f*j,d=4.6f,w=1.9f});
   var d=new Drive(null,parked);d.traffic.RemoveRange(0,31);d.x=off;d.z=0;d.v=34;
   d.impact=(a,b,px,pz,u,w,v)=>{cnt++;nx=u;nz=w;sp=v; Console.WriteLine("  Impact "+a+"->"+b+" at "+px.ToString("F2")+"/"+pz.ToString("F2")+" speed="+sp.ToString("F2")+" n="+nx.ToString("F2")+","+nz.ToString("F2"));};cnt=0;
   var car=d.traffic[0];car.yaw=angle;car.VelocityZ=initial;if (initial!=0){car.displaced=true;car.stop=.6f;}
   return d;
 }
 static void Advance(Drive d, int steps, bool up=false){for(int i=0;i<steps;i++) d.Tick(1/120f,0,up,false,false,false);}
 static void Check(string name,bool pass){Console.WriteLine((pass?"PASS ":"FAIL ")+name);}
 static void Main(){
   var d=Solo(1,(float)Math.PI,17); Advance(d,6);Check("head-on",cnt==1&&sp>49&&nz<-.95f&&d.v<15&&d.traffic[0].VelocityZ<0);
   d=Solo(1,(float)Math.PI*.5f,0,.94f); Advance(d,20);Check("side",cnt>=1&&Math.Abs(d.traffic[0].omega)>.1&&d.traffic[0].VelocityZ<0);
   d=Solo(1,0,-12); Advance(d,9);Check("rear-end",cnt==1&&sp<24&&d.traffic[0].VelocityZ< -12&&d.v<31);
   d=Solo(3);Advance(d,67); Check("chain",cnt>=3&&d.traffic[2].VelocityZ< -1);
   d=Solo(1,0,0,.7f);Advance(d,12); Check("torque",Math.Abs(d.yaw)>0.001&&Math.Abs(d.traffic[0].yaw)>.001);
   d.Recover(float.NaN);Check("recover",d.v==0&&d.VelocityX==0&&d.VelocityZ==0);
   var obs=JsonSerializer.Deserialize<List<Obstacle>>(File.ReadAllText("obstacles.json"),new JsonSerializerOptions{IncludeFields=true});
   var stat=obs.GetRange(207,11);obs.RemoveRange(207,11);
   d=new Drive(obs,stat);Check("parked buses",d.traffic[31].parked&&d.traffic[31].mass>10000);d.Reset(true);Advance(d,1,true);int bad=0,slow=0;
   for(int i=0;i<120*900;i++){
      Advance(d,1);if(i%12!=0)continue;
      for(int a=0;a<31;a++){
         var A=d.traffic[a]; if (A.cruise<1)slow++;
         for(int b=a+1;b<d.traffic.Count;b++){
           var B=d.traffic[b];float x=A.x-B.x,z=A.z-B.z;
           if(x*x+z*z>64)continue;
           double f=Math.Sin(A.yaw)*x+Math.Cos(A.yaw)*z,u=Math.Cos(A.yaw)*x-Math.Sin(A.yaw)*z;
           double e=Math.Sin(B.yaw)*x+Math.Cos(B.yaw)*z,v=Math.Cos(B.yaw)*x-Math.Sin(B.yaw)*z;
           double s=Math.Abs(Math.Sin(A.yaw-B.yaw)),c=Math.Abs(Math.Cos(A.yaw-B.yaw));
           if(Math.Abs(f)*2<A.length+B.width*s+B.length*c&&Math.Abs(u)*2<A.width+B.length*s+B.width*c&&Math.Abs(e)*2<B.length+A.width*s+A.length*c&&Math.Abs(v)*2<B.width+A.length*s+A.width*c){if((bad++%5)==0&&bad<30)Console.WriteLine("ai overlap "+i/120f+" "+a+"/"+b+" "+A.x+"/"+A.z+" "+B.x+"/"+B.z);}
         }
      }
   }
   Check("AI no overlap "+bad+" stopped "+slow,bad==0);
   for(int scenario=0;scenario<4;scenario++){
      var run=new Drive(obs,stat);
      run.traffic.RemoveRange(1,run.traffic.Count-1);
      var bot=run.traffic[0];
      float ang=bot.yaw+(scenario%2==1?(float)Math.PI:0);
      run.x=bot.x+(float)Math.Sin(ang)*7+1.14f*(float)Math.Cos(ang); run.z=bot.z+(float)Math.Cos(ang)*7-1.14f*(float)Math.Sin(ang);
      run.yaw=run.course=ang; run.v=(scenario>=2?62:31);
      int hits=0;run.impact=(a,b,x,z,nx,nz,speed)=>hits++;
      Advance(run,60);
      run.x=75;run.z=100;run.v=0;
      float peak=0;
      for(int n=0;n<2400;n++){
        float lx=bot.x,lz=bot.z;
        Advance(run,1);
        peak=Math.Max(peak,(float)Math.Sqrt((lx-bot.x)*(lx-bot.x)+(lz-bot.z)*(lz-bot.z)));
      }
      Check("return "+scenario+" hits="+hits+" displaced="+bot.displaced+" peak="+peak+" vel="+bot.VelocityX+"/"+bot.VelocityZ, hits>0 && !bot.displaced && peak<.65f);
   }
   d.Reset(false);
   int contacts=0;float maxSpeed=0, maxImpulse=0;
   var rng=new Random(94);d.impact=(a,b,x,z,nx,nz,speed)=>{contacts++;maxImpulse=Math.Max(maxImpulse,speed);};
   for(int crash=0;crash<250;crash++){
      var target=d.traffic[rng.Next(d.traffic.Count)];
      d.yaw=d.course=(float)(rng.NextDouble()*2*Math.PI);
      d.x=target.x+(float)Math.Sin(d.yaw)*9;d.z=target.z+(float)Math.Cos(d.yaw)*9;d.v=62;
      for(int frame=0;frame<120;frame++){
         Advance(d,1,false);maxSpeed=Math.Max(maxSpeed,(float)Math.Sqrt(d.VelocityX*d.VelocityX+d.VelocityZ*d.VelocityZ));
         foreach(var a in d.traffic)maxSpeed=Math.Max(maxSpeed,(float)Math.Sqrt(a.VelocityX*a.VelocityX+a.VelocityZ*a.VelocityZ));
      }
      d.Recover(float.NaN);
   }
   Check("stress contacts="+contacts+" peak speed="+maxSpeed+" maxImpulse="+maxImpulse,contacts>180&&maxSpeed<100);
   d.impact=null;
   var gates=new int[,]{{2,135},{0,-90},{-180,-90},{-180,-270},{-360,-270},{-360,0},{-90,0},{-90,180},{-270,180},{-270,360},{0,360},{2,166}};
   for(int test=0;test<2;test++){
      d.Reset(false);d.truck=test==0;int gate=0,t=0;
      for(;t<150*60&&gate<12;t++){
        double dx=d.x-gates[gate,0],dz=d.z-gates[gate,1];
        double target=Math.Atan2(dx,dz)-d.yaw;
        double yaw=Math.Atan2(Math.Sin(target),Math.Cos(target));
        double vmax=(gate==0||gate==11)?40:Math.Min(39,Math.Sqrt(Math.Max(0,Math.Sqrt(dx*dx+dz*dz)-15)*32+13*13));
        for(int k=0;k<2;k++)d.Tick(1/120f,yaw>.073?1:yaw<-.073?-1:0,d.v<vmax+1,d.v>vmax+3,false,false);
        dx=d.x-gates[gate,0];dz=d.z-gates[gate,1];
        if(Math.Sqrt(dx*dx+dz*dz)<10.74)gate++;
      }
      Check("truck="+d.truck+" gates="+gate+" t="+(t/60f),gate==12);
    }
 }
}
