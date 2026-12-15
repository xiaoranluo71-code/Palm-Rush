#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <algorithm>
#include <cstdio>
#include <cstdint>
#include <cmath>
using namespace std;
constexpr int W=1024;
float H[W][W],stone[W][W],damp[W][W],cracks[W][W],fine[W][W],vein[W][W];
uint8_t pixels[W][W][4];
float sat(float x){return clamp(x,0.f,1.f);}
float ss(float v,float a,float b){v=sat((v-a)/(b-a));return v*v*(3-2*v);}
float lerp(float a,float b,float t){return a+(b-a)*t;}
float hash2(int x,int y,int k){
 unsigned a=unsigned(x)*0x9e3779b1u+unsigned(y)*0xc2b2ae3du+unsigned(k)*0x86b2af51u;
 a^=a>>16;a*=0x7feb352du;a^=a>>15;a*=0x846ca68bu;a^=a>>16;
 return (a>>8)*(1.f/16777216.f);
}
int md(int i,int n){return (i%n+n)%n;}
float noise(float x,float y,int n,int k){
 x*=n;y*=n;int a=floorf(x),b=floorf(y);float u=x-a,v=y-b;
 int x0=md(a,n),x1=(x0+1)%n,y0=md(b,n),y1=(y0+1)%n;
 float s=lerp(hash2(x0,y0,k),hash2(x1,y0,k),ss(u,0,1));
 float t=lerp(hash2(x0,y1,k),hash2(x1,y1,k),ss(u,0,1));
 return 2*lerp(s,t,ss(v,0,1))-1;
}
float fb(float x,float y,int f,int k,float persistence=.55f){
 float w=.73f,v=0;
 for(int n=f;n<=1200;n*=2){v+=noise(x,y,n,k++)*w;w*=persistence;}
 return v;
}
struct Cell{float seam,level,tilt;};
Cell rock(float x,float y,int nx,int ny,int key){
 x*=nx;y*=ny;
 int a=floorf(x),b=floorf(y);
 float closest=100,second=100,level=0,tilt=0;
 for(int j=b-1;j<=b+1;j++)for(int i=a-1;i<=a+1;i++){
  int ix=md(i,nx),iy=md(j,ny);
  float dx=i+.025f+.95f*hash2(ix,iy,key)-x,dy=j+.025f+.95f*hash2(ix,iy,key+1)-y;
  float q=dx*dx+dy*dy;
  if(q<closest){
   second=closest;closest=q;
   level=hash2(ix,iy,key+2)-.5f;
   tilt=(hash2(ix,iy,key+3)-.5f)*dx+(hash2(ix,iy,key+4)-.5f)*dy;
  }else second=min(second,q);
 }
 return {sqrtf(second)-sqrtf(closest),level,tilt};
}
float ramp(float v){return 1-fabsf(v);}
void field(int i,int j){
 float x=i/float(W),y=j/float(W);
 float gran=hash2(i,j,850)*2-1;
 float grain=fb(x,y,237,432,.7f);
 float ridges=fb(x+y,y,36,132,.65f);
 float a=fb(x,y,3,27),b=fb(x,y,4,78),c=fb(x,y,11,52,.61f);
 float xp=x+.056f*a+.012f*c+.0018f*ridges,yp=y+.058f*b+.009f*fb(x,y,13,75,.61f)+.0015f*grain;
 // Three interlocking scales of erosion, crossed with oblique bedding.
 Cell p=rock(xp,yp,4,6,534),q=rock(xp+yp,yp,9,13,135),r=rock(xp,yp-xp,22,16,61);
 float layer=fb(xp,yp+xp,7,338),block=fb(xp,yp,6,936);
 float oblique=fb(xp-yp,xp+yp,14,572,.64f);
 float moss=fb(x,y,7,320,.64f)+grain*.11f;
 float open=ss(.7f*layer+.3f*ridges,-.70f,.37f);
 float fineOpen=ss(oblique+.28f*grain,-.23f,.63f);
 float p1=ss(p.seam,.0f,.038f),q1=ss(q.seam,.0f,.060f),r1=ss(r.seam,0,.065f);
 float hairline=1-ss(fabsf(.8f*oblique+.2f*c),0,.046f);
 float mineral=1-ss(abs(layer+.36f+.18f*ridges),0,.080f);
 float macro=fb(x,y,4,621,.59f);
 float flake=fb(xp,yp,54,999,.68f);
 float fissure=(1-p1)*(.37f+.59f*open)+(1-q1)*(.18f+.57f*fineOpen)+(1-r1)*.42f*open;
 float h=26*macro+12*block+5*c+9*layer;
 h+=(28*p.level+13*p.tilt)*p1-14*open*(1-ss(p.seam,0,.11f));
 h+=(10*q.level+5*q.tilt)*q1*(.48f+fineOpen)-6*fineOpen*(1-ss(q.seam,0,.12f));
 h+=(4*r.level+2*r.tilt)*r1*open-2.5f*fissure;
 h+=2.2f*abs(oblique)+1.55f*flake+1.6f*ridges+.75f*grain+.29f*gran;
 h-=hairline*open*1.2f;
 H[j][i]=h;
 stone[j][i]=(.41f*macro+.38f*block+.51f*layer+.26f*c+.29f*flake+.24f*ridges+.26f*p.level+.19f*q.level);
 damp[j][i]=moss+.23f*block;
 fine[j][i]=.57f*grain+.68f*gran+.17f*ridges;
 cracks[j][i]=sat(fissure+.21f*hairline*open);
 vein[j][i]=min(1.f,mineral*ss(macro,-.38f,.62f)+.48f*hairline*fineOpen);
}
float height(int x,int y){return H[y&1023][x&1023];}
void paint(int i,int j){
 float h=height(i,j),ambient=0,dx=0,dy=0,shade=0;
 for(int d:{1,2,4,8,16,32,64}){
  float x0=height(i-d,j),x1=height(i+d,j),y0=height(i,j-d),y1=height(i,j+d);
  dx+=clamp((x1-x0)/(2*d),-1.8f,1.8f)*.16f;
  dy+=clamp((y1-y0)/(2*d),-1.8f,1.8f)*.16f;
  ambient+=clamp(((x0+x1+y0+y1)*.25f-h)/d,-.42f,1.37f)*.12f;
  shade+=ss((height(i-d,j-2*d)-h)/d,.75f,4.f)*.135f;
 }
 float n=(.43f*dx+.81f*dy+.47f)/sqrtf(1+dx*dx+dy*dy);
 float detail=fine[j][i],mat=stone[j][i],cut=cracks[j][i],algae=damp[j][i],silica=vein[j][i];
 float sun=.77f+.49f*n-.23f*shade;
 float lum=clamp(sun-.44f*ambient,.23f,1.42f)*(1-.62f*cut);
 float dust=20*detail+23*mat+20*silica;
 float iron=ss(mat+.15f*detail,.15f,.74f);
 float moss=ss(algae+.24f*detail+.31f*dy,.49f,.93f)*.77f;
 float lichen=ss(-algae+.30f*detail,.78f,1.06f)*.63f;
 float rgb[3]={132+dust+9*iron,123+dust-2*iron,110+dust-9*iron};
 float green[3]={74+22*detail,88+21*detail,52+13*detail};
 for(int k=0;k<3;k++){
  float color=lerp(rgb[k],green[k],moss);
  color=lerp(color,175-10*k+19*detail,lichen);
  pixels[j][i][k]=clamp((int)(color*lum+max(0.f,1-lum)*(12+6*k)+detail*5),0,255);
 }
 pixels[j][i][3]=255;
}
int main(){
 for(int j=0;j<W;j++)for(int i=0;i<W;i++)field(i,j);
 for(int j=0;j<W;j++)for(int i=0;i<W;i++)paint(i,j);
 auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 auto src=CGDataProviderCreateWithData(nullptr,pixels,sizeof(pixels),nullptr);
 auto img=CGImageCreate(W,W,8,32,W*4,cs,kCGImageAlphaNoneSkipLast,src,nullptr,false,kCGRenderingIntentDefault);
 auto url=CFURLCreateWithFileSystemPath(nullptr,CFSTR("work/UnityCheck/Assets/Resources/Art/RidgeRock.png"),kCFURLPOSIXPathStyle,false);
 auto dest=CGImageDestinationCreateWithURL(url,CFSTR("public.png"),1,nullptr);CGImageDestinationAddImage(dest,img,nullptr);
 return CGImageDestinationFinalize(dest)?0:1;
}
