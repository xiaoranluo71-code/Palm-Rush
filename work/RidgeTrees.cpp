#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <algorithm>
#include <cmath>
#include <vector>
#include <cstdlib>
#include <cstdio>
#include <cstdint>
using namespace std;
struct V{
 float x,y,z;
 V operator+(V q)const{return{x+q.x,y+q.y,z+q.z};}
 V operator-(V q)const{return{x-q.x,y-q.y,z-q.z};}
 V operator*(float s)const{return{x*s,y*s,z*s};}
 float dot(V q)const{return x*q.x+y*q.y+z*q.z;}
 V cross(V q)const{return{y*q.z-z*q.y,z*q.x-x*q.z,x*q.y-y*q.x};}
 V norm()const{return *this*(1.f/sqrtf(dot(*this)+1.e-8f));}
};
float sat(float n){return clamp(n,0.f,1.f);}
uint32_t seed=74173;
float rnd(){seed=seed*1664525u+1013904223u;return (seed>>8)*(1.f/16777216.f);}
float rnd(float lo,float hi){return lo+(hi-lo)*rnd();}
V sphere(float yOffset=-2,float a=-1){
 float y=(yOffset==-2?rnd(-1,1):yOffset);float h=sqrtf(max(1-y*y,0.f));a=a==-1?rnd(0,6.283185):a;return{cosf(a)*h,y,sinf(a)*h};
}
V up{0,-1,0},eye{0,0,1},sun=V{-.40f,-.79f,.54f}.norm(),hvec=(sun+eye).norm();
V sunX=up.cross(sun).norm(),sunY=sun.cross(sunX);
V light(V p){return {p.dot(sunX),p.dot(sunY),p.dot(sun)};}
constexpr int ss=3,n=ss*512,m=3*1024;
float leafShade[m*m],zbuf[n*n*2];
V rgb[n*n*2];
uint8_t buf[1024][1536][4];
int kind;
struct Leaf{V p,t,b; float tint,value,bend;};
vector<Leaf> leaves;
struct Stem{V p,q;float a,b;};
vector<Stem> stems;
float fract(float x){return x-floorf(x);}
float treeLean(float y){
 float h=sat((512-y)/1012.f);float p=kind*2.48f;
 return h*(sinf(5*h+p)*5+sinf(h*9+1.44f*p)*4+sinf(h*17+p)*2+5*sinf(1.8f+p));
}
V core(float y){return {treeLean(y), y,2*sinf(y*.019f)};}
float diameter(float y){
 float t=sat((y+492)/1004.f);
 return .6f+(kind==1?11.7f:9.95f)*powf(t,.78f)+max(0.f,(t-.92f)*72.f)+.44f*sinf(y*.029f)+.23f*sinf(y*.083f);
}
void grow(){
 leaves.clear();stems.clear();seed=1871531+kind*761;
 for(int i=-488;i<526;i+=8)stems.push_back({core(i),core(i+8),diameter(i),diameter(i+8)});
 // Remnants of broken lower boughs.
 for(int i=0;i<23;i++){
  float y=rnd(135,426);V p=core(y);V d=sphere(rnd(-.54,.30));float len=rnd(12,42);
  V tip=p+d*len;
  stems.push_back({p,tip,rnd(1.8,3.8),rnd(.85,1.58)});
  if(len>30&&rnd()>.38f)stems.push_back({p+d*(len*.72f),tip+up*rnd(3,13),1,.35});
 }
 int tiers=kind==0?23:kind==1?26:21;
 for(int i=0;i<tiers;i++){
  float v=(i+.65f+rnd(-.23,.23))/(tiers-.23f);
  float y=-478+v*624;
  int runs=(int)rnd(5.0,8.9)+(i>4);
  if(kind==2)runs--;
  float ang0=rnd(0,6.2831853);
  float spread=kind==0?183*powf(v,.78f)+13:kind==1?187*sinf(v*1.56)+6:189*powf(v,.52f)+11;
  if(kind==2 && v>.80f) spread*=1-(v-.80f)*1.68f;
  spread*=rnd(.81f,1.11f);
  for(int bi=0;bi<runs;bi++){
   if(i>11&&rnd()<(kind==2?.13:.05))continue;
   float a=ang0+(bi+rnd(-.17,.17))*6.2831853f/runs;
   V dir={cosf(a),0,sinf(a)},cross={-dir.z,0,dir.x};
   float L=spread*rnd(.66,1.16);
   float hue=rnd(-.14,.18);
   float start=y+rnd(-9,9);
   float slope=kind==0?rnd(-.22,.08):kind==1?rnd(-.09,.19):rnd(-.39,.14);
   slope-=(1-v)*(kind==2?.38:.2);
   if(i<4)slope-=.23f;
   float sag=kind==0?rnd(.10,.22):kind==1?rnd(.12,.28):rnd(.07,.20);
   float twist=rnd(-.11,.11);
   float h0=rnd(0,6.28);
   float w0=rnd(.019,.024)*L;
   auto branch=[&](float u){return core(start)+dir*(L*u)-up*(L*u*(slope+3*sag*(1-u))+.016f*L*u*sinf(u*13+h0))+cross*(L*u*twist*sinf(u*4+h0));};
   for(int q=0;q<11;q++){
    float f=q/11.f,t=(q+1)/11.f;
    stems.push_back({branch(f),branch(t),.49f+w0*(1-f),.48f+w0*(1-t)});
   }
   int forks=int(9+L/(kind==0?7.3:6.2));
   float startAt=rnd(.08,.28);
   if(kind==2)startAt+=v*.16f;
   for(int j=0;j<forks;j++){
    float t=startAt+(1-startAt)*((j+rnd(.0,.92))/forks);
    V origin=branch(t);float side=(j%2==0?1:-1);
    float range=L*(.42f-.3f*t)*rnd(.60,1.25)+5;
    float lift=kind==0?rnd(-.22,.63):kind==1?rnd(-.88,.42):rnd(.01,.99);
    float bend=kind==1?rnd(.09,.37):rnd(.01,.23);
    V axis=(dir*rnd(.48,1)+cross*(side*rnd(.56,1.44))+up*lift).norm();
    if(j%6==1)axis=(dir+up*(kind==1?.18f:.62f)+cross*rnd(-.34,.34)).norm();
    V across=up.cross(axis).norm();
    auto sprig=[&](float s){return origin+axis*(s*range)-up*(s*(1-s)*bend*range*2);};
    for(int b=0;b<3;b++)stems.push_back({sprig(b/3.f),sprig((b+1)/3.f),.97f-.21f*b,.77f-.21f*b});
    int buds=7+range*.23f;
    float tint=hue+rnd(-.13,.17);
    float density=rnd(.86,1.24);
    float tipLength=kind==0?rnd(12,20):kind==1?rnd(11,17):rnd(14,23);
    float droop=kind==1?rnd(-1.72,.29):kind==0?rnd(-.37,.61):rnd(-.17,1.28);
    for(int b=0;b<buds;b++){
     float u=(b+rnd(.15,1))/buds;
     float sign=b%2==0?1:-1;
     V shoot=(axis*(.44f+u*.65f)+across*(sign*(.83f-u*.39f))+up*droop+sphere()*.22f).norm();
     V base=sprig(u);
     float dist=tipLength*rnd(.63,1.37);
     float h=tint+rnd(-.12,.11);
     if(u>.84f)h+=rnd(.02,.29);
     V right=shoot.cross(sphere()).norm();
     V up2=right.cross(shoot);
     float size=kind==0?9.3:kind==1?8.1:11.6;
     int needleCount=kind==2?10:12;
     for(int k=0;k<needleCount;k++){
      float p=(k+rnd(0,1))/needleCount;
      float ang=k*2.399963f+rnd(-.4,.4);
      V side=right*sinf(ang)+up2*cosf(ang);
      V A=(shoot+side*rnd(.21,.78)+up*(p*0.42f)).norm();
      V B=A.cross(eye+sphere()*.72f).norm();
      float sc=size*rnd(.72,1.44)*.5f;
      float wid=sc*rnd(.14,.32);
      V pos=base+shoot*(p*dist)+A*(.69f*sc)+up*(p*p*dist*.18f);
      leaves.push_back({pos,A*sc,B*wid,h+rnd(-.1,.1),density*rnd(.84,1.16),rnd(-.31,.31)});
     }
    }
   }
  }
 }
 // Terminal leader and its shortened sprays.
 for(int j=0;j<175;j++){
  float t=rnd(0,1);V tbase=core(-487+t*32);
  V heading=(sphere(0,rnd(0,6.28))*(.09f+t*.72f)+up).norm();
  float d=rnd(3,8);
  leaves.push_back({tbase+heading*(d*.83f),heading*d,heading.cross(eye).norm()*1.07f,.18f,rnd(.79,1.24),.06f});
 }
 float extent=0,mn=0,mx=0;
 for(auto l:leaves){
  extent=max(extent,abs(l.p.x)+abs(l.t.x)+abs(l.b.x));
  mn=min(mn,l.p.y-abs(l.t.y)-abs(l.b.y));mx=max(mx,l.p.y+abs(l.t.y)+abs(l.b.y));
 }
 float sc=239/extent;
 for(auto& l:leaves){auto reshape=[&](V p){ float t=sat((p.y+500)/160.f);float w=.08f+.92f*(1-(1-t)*(1-t)); p.x=treeLean(p.y)+(p.x-treeLean(p.y))*w;p.z=2*sinf(p.y*.019f)+(p.z-2*sinf(p.y*.019f))*w;p.y+= (kind==2?29:8)*(1-t)*(1-t);return p;};l.p=reshape(l.p);l.p.x*=sc;l.t.x*=sc;l.b.x*=sc;}
 for(auto& s:stems){auto reshape=[&](V p){ float t=sat((p.y+500)/160.f);float w=.08f+.92f*(1-(1-t)*(1-t)); p.x=treeLean(p.y)+(p.x-treeLean(p.y))*w;p.z=2*sinf(p.y*.019f)+(p.z-2*sinf(p.y*.019f))*w;p.y+= (kind==2?29:8)*(1-t)*(1-t);return p;};s.p=reshape(s.p);s.q=reshape(s.q);s.p.x*=sc;s.q.x*=sc;}
 printf("tree %d leaves %zu stems %zu minY %.1f maxY %.1f sc %.3f\n",kind,leaves.size(),stems.size(),mn,mx,sc);
}
float visibility(V p){
 V t=light(p);
 int x=int((t.x+540)*(m/1080.f)), y=int((t.y+540)*(m/1080.f));
 if(x<4 || y<4 || x>=m-4 || y>=m-4)return 1;
 float sum=0;
 for(int i=-2;i<=2;i+=2)for(int j=-2;j<=2;j+=2){
  float d=leafShade[(y+j)*m+x+i]-t.z;
  sum+=d<.88?1.f:d<2.5?.60f:d<6?.24f:d<18?.10f:0;
 }
 return sum/9;
}
template<bool sh> void leaf(Leaf l){
 V c=sh?light(l.p):l.p, a=sh?light(l.t):l.t,b=sh?light(l.b):l.b;
 float det=a.x*b.y-a.y*b.x;
 if(abs(det)<.045f)return;
 V N=l.t.cross(l.b).norm();if(N.z<0)N=N*(-1);
 float sc=sh?(m/1080.f):ss;
 int dim=sh?m:n;
 float xc=c.x*sc+dim*.5f,yc=c.y*sc+(sh?dim*.5f:dim);
 float dx=(abs(a.x)+1.28f*abs(b.x))*sc,dy=(abs(a.y)+1.28f*abs(b.y))*sc;
 int x0=max(0,int(xc-dx)),x1=min(dim-1,int(xc+dx)),y0=max(0,int(yc-dy)),y1=min((sh?dim:2*dim)-1,int(yc+dy));
 float ic=1/(det*sc);
 V U=l.t.norm(),B=l.b.norm();
 V clr=kind==0?V{73,105,69}:kind==1?V{69,105,49}:V{91,114,53};
 float height=sat(.35f-c.y/740);
 float outward=sat(.56f+c.z*.0022f);
 float mood=sat(l.tint+.18f+height*.26f);
 clr=clr+V{53,40,-10}*(mood-.30f);
 V ambient=kind==0?V{19,43,37}:kind==1?V{18,39,29}:V{27,39,26};
 ambient=ambient+V{15,24,7}*(mood-.2f);
 float sky=(.69f+.48f*height+.24f*outward)*l.value;
 for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
  float xp=(x+.5f-xc)*ic,yp=(y+.5f-yc)*ic;
  float u=xp*b.y-yp*b.x,v=yp*a.x-xp*a.y;
  float r=1-u*u;
  if(r<0) continue;
  float d=v-r*l.bend*.62f;
  if(d*d>r*(.40f+.60f*r)*(1-.31f*u))continue;
  float z=c.z+u*a.z+v*b.z;
  int k=y*dim+x;
  if(sh){leafShade[k]=max(leafShade[k],z);continue;}
  if(z<=zbuf[k]) continue;
  zbuf[k]=z;
  V p=l.p+l.t*u+l.b*v;
  V nn=(N+B*(.31f*d+copysignf(.22f,d))+U*(.25f*u)).norm();
  float lit=visibility(p);
  float ndl=abs(nn.dot(sun));
  float side=nn.dot(B)>.0f?1:.86f;
  float spec=powf(max(0.f,nn.dot(hvec)),34.f);
  float edge=abs(d)<.065f?1.17f:1;
  float amp=.42f+.43f*height+.25f*outward;
  float lightval=lit*(.43f+.50f*ndl)*amp;
  V shade=ambient*(sky*(.84f-.25f*nn.y))+clr*(.13f*sky*height);
  V color=(shade+clr*(lightval*l.value))*edge*side;
  rgb[k]=color+V{105,110,92}*(lit*spec*.50f);
 }
}
float hashNoise(int x,int y){
 unsigned h=unsigned(x)*0x85ebca6bu+unsigned(y)*0xc2b2ae35u;
 h^=h>>16;h*=0x7feb352du;h^=h>>15;
 return float(h>>9)/8388608.f;
}
float barkNoise(float x,float y){
 float a=fract(x),b=fract(y);
 int i=floorf(x),j=floorf(y);
 return (hashNoise(i,j)*(1-a)+hashNoise(i+1,j)*a)*(1-b)+(hashNoise(i,j+1)*(1-a)+hashNoise(i+1,j+1)*a)*b;
}
template<bool sh> void bark(Stem s){
 V a=sh?light(s.p):s.p,b=sh?light(s.q):s.q;
 float sc=sh?m/1080.f:ss;
 int w=sh?m:n,h=sh?m:2*n;
 V delta=b-a;float d=delta.x*delta.x+delta.y*delta.y+.00001f;
 float r=max(s.a,s.b)+.9;
 int left=max(0,int((min(a.x,b.x)-r)*sc+w*.5f)),right=min(w-1,int((max(a.x,b.x)+r)*sc+w*.5f));
 int top=max(0,int((min(a.y,b.y)-r)*sc+h*.5f)),bottom=min(h-1,int((max(a.y,b.y)+r)*sc+h*.5f));
 for(int y=top;y<=bottom;y++)for(int x=left;x<=right;x++){
  float u=(x+.5f-w*.5f)/sc-a.x,v=(y+.5f-h*.5f)/sc-a.y;
  float t=sat((u*delta.x+v*delta.y)/d);
  float radius=s.a+(s.b-s.a)*t;
  float px=u-delta.x*t,py=v-delta.y*t;
  float zz=radius*radius-px*px-py*py;if(zz<0)continue;
  float pz=sqrtf(zz);
  float z=a.z+t*delta.z+pz;
  int k=y*w+x;
  if(sh){leafShade[k]=max(leafShade[k],z);continue;}
  if(z<=zbuf[k])continue;
  zbuf[k]=z;
  V p={u+a.x,v+a.y,z};
  float nx=px/radius,nz=pz/radius;
  float vis=visibility(p);
  if(radius>5){
   for(int a=0;a<6;a++)vis+=visibility(p+V{0.f,4.f*sinf(1.048f*a)+.4f*a,0.f});
   vis*=.1428571f;
   vis=vis*.83f+.141f;
  }
  float l=vis*max(.04f,.61f*nz-.78f*nx);
  float bx=p.x+1.4f*sinf(p.y*.064f)+.38f*sinf(p.y*.29f);
  float b1=barkNoise(bx*.46f,p.y*.092f),b2=barkNoise(bx*1.25f,p.y*.38f);
  float b3=barkNoise(bx*.20f,p.y*.052f);
  float grain=.52f+.47f*b1+.33f*b2+.26f*b3+.17f*(hashNoise(x,y)-.5f);
  if(b1<.28f)grain*=.66f;
  if(b3>.60f && b2>.58f)grain+=.22f;
  float q=sat((p.y-86)*.0058f);
  V color=V{40,33,27}*(.78f+.32f*q)+V{103,82,62}*(l*(.57f+.51f*q));
  color=color+V{15,17,22}*(b3*(.66f+.36f*q));
  rgb[k]=color*grain*(.75f+.25f*sat(radius*.22f));
 }
}
void collect(){
 int x0=512,y0=512,x1=0,y1=0,solid=0,holes=0;
 for(int y=0;y<1024;y++)for(int x=0;x<512;x++){
  V c={0,0,0}; int cov=0;
  for(int j=0;j<ss;j++)for(int i=0;i<ss;i++){
   int k=(y*ss+j)*n+x*ss+i;
   if(zbuf[k]<-300)continue;
   cov++; c=c+rgb[k];
  }
  auto b=buf[y][x+512*kind];
  if(cov){
   c=c*(1.f/cov);
   x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);
   if(cov==ss*ss)solid++;
  }else if(hypotf(x-256,y-256)<145)holes++;
  b[0]=clamp(c.x+.5f,0.f,255.f);b[1]=clamp(c.y+.5f,0.f,255.f);b[2]=clamp(c.z+.5f,0.f,255.f);
  b[3]=(cov*255+ss*ss/2)/(ss*ss);
 }
 for(int step=0;step<12;step++){
  for(int y=0;y<1024;y++)for(int x=0;x<512;x++){
   auto b=buf[y][x+512*kind];
   if(b[3]||b[1])continue;
   int s=0;V c{0,0,0};
   for(int j=max(y-1,0);j<=min(y+1,1023);j++)for(int i=max(x-1,0);i<=min(x+1,511);i++){
    auto q=buf[j][i+kind*512];if(!q[1]||q[3]==1) continue;
    c=c+V{float(q[0]),float(q[1]),float(q[2])};s++;
   }
   if(s){b[0]=c.x/s;b[1]=c.y/s;b[2]=c.z/s;b[3]=1;}
  }
  for(int y=0;y<1024;y++)for(int x=0;x<512;x++){auto b=buf[y][x+512*kind];if(b[3]==1)b[3]=0;}
 }
 printf("bounds %d %d %d %d opaque=%d, interior holes=%d\n",x0,y0,x1,y1,solid,holes);
}
int main(){
 for(kind=0;kind<3;kind++){
  fill(zbuf,zbuf+n*n*2,-999);fill(leafShade,leafShade+m*m,-999);
  grow();
  for(auto& s:stems)bark<true>(s);
  for(auto& l:leaves)leaf<true>(l);
  sort(leaves.begin(),leaves.end(),[](auto a,auto b){return a.p.z>b.p.z;});
  for(auto& l:leaves)leaf<false>(l);
  
  for(auto& s:stems)bark<false>(s);
  collect();
 }
 auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 auto src=CGDataProviderCreateWithData(nullptr,buf,sizeof(buf),nullptr);
 auto img=CGImageCreate(1536,1024,8,32,1536*4,cs,kCGImageAlphaLast,src,nullptr,false,kCGRenderingIntentDefault);
 auto url=CFURLCreateWithFileSystemPath(nullptr,CFSTR("work/UnityCheck/Assets/Resources/Art/RidgeTrees.png"),kCFURLPOSIXPathStyle,false);
 auto dest=CGImageDestinationCreateWithURL(url,CFSTR("public.png"),1,nullptr);CGImageDestinationAddImage(dest,img,nullptr);
 return CGImageDestinationFinalize(dest)?0:1;
}
