// clang++ -std=c++17 -O3 work/PolloSurface.cpp -framework CoreGraphics -framework ImageIO -framework CoreFoundation -o work/PolloSurface && work/PolloSurface
#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <cstdint>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
using namespace std;
constexpr int S=1024;
struct Color {float r,g,b;};
struct XY {float x,y;};
Color scene[S][S]; float cuts[S][S],oil[S][S],relief[S][S];unsigned char rgba[S*S*4];
float rnd(int i,int j,int seed){
 unsigned q=i*24668597u+j*91325719u+seed*100501u;
 q ^=q>>15;q*=0x7feb352du;q^=q>>15;q*=0x846ca68bu;q^=q>>16;
 return float(q>>8)/8388608-1;
}
float sm(float u){u=clamp(u,0.f,1.f);return u*u*(3-2*u);}
int idx(int x,int n){return (x%n+n)%n;}
float n(float x,float y,int freq,int seed){
 x*=freq;y*=freq;int i=floorf(x),j=floorf(y);
 float u=sm(x-i),v=sm(y-j);
 auto h=[&](int a,int b){return rnd(idx(i+a,freq),idx(j+b,freq),seed);};
 return ((1-u)*h(0,0)+u*h(1,0))*(1-v)+((1-u)*h(0,1)+u*h(1,1))*v;
}
float fb(float x,float y,int freq,int seed,int layers=5){
 float w=.9f,t=0;for(int i=0;i<layers;++i){t+=w*n(x,y,freq,seed++);w*=.61f;freq*=2;}return t;
}
mt19937 randgen(1998);
float ran(){return float(randgen())/4294967296.f;}
void split(XY a, XY b,float t,float u,int depth=0){
 float dx=b.x-a.x,dy=b.y-a.y,l=hypotf(dx,dy);
 if(l>4&&depth<16){
    float d=(ran()-.5f)*(.23f+.2f*min(1.f,20.f/l));
    XY m={(a.x+b.x)*.5f-d*dy,(a.y+b.y)*.5f+d*dx};
    float v=clamp(.5f*(t+u)+(.5f-ran())*.34f,.015f,1.2f);
    split(a,m,t,v,depth+1);split(m,b,v,u,depth+1);return;
 }
 for(int y=int(min(a.y,b.y))-4;y<=max(a.y,b.y)+4;y++)
 for(int x=int(min(a.x,b.x))-4;x<=max(a.x,b.x)+4;x++){
   float f=clamp(((x-a.x)*dx+(y-a.y)*dy)/(l*l),0.f,1.f);
   float d=hypotf(a.x+f*dx-x,a.y+f*dy-y);
   float w=t+(u-t)*f;
   float val=w*(.72f*(1-sm(d/(.6f+w*.98f)))+.28f*(1-sm(d/(2+w*2))));
   float &dest=cuts[idx(y,S)][idx(x,S)];dest=max(dest,val);
 }
}
void crack(XY a,float theta,float len,float w,int depth){
 float s=0,bias=(ran()-.5f)*.6f;
 while(s<1){
   float f=clamp(45.f*(.3f+ran())/len,.07f,.28f);
   float u=min(1.f,s+f);
   theta=theta+(ran()-.5f)*1.14f+bias*f;
   XY b={a.x+cosf(theta)*len*(u-s),a.y+sinf(theta)*len*(u-s)};
   auto thick=[&](float q){return w*min(1.f,5.f*min(q,1.f-q));};
   split(a,b,thick(s),thick(u));
   if(depth>0&&ran()<.16f)crack(b,theta+(ran()<.5f?-1:1)*.84f,len*(.17f+.31f*ran()),.62f*w,depth-1);
   s=u;a=b;
 }
}
void stains(){
 for(int i=0;i<10;i++){
  float a=ran()*S,b=ran()*S;
  float scale=3+ran()*16;
  for(int k=0;k<14;k++){
   float cx=a+scale*(ran()-.5f)*5,cy=b+scale*(ran()-.5f)*3;
   float r=(k==0?1:ran()*ran()*.44f)*scale+1;
   for(int j=int(cy-2*r);j<=cy+2*r;j++)for(int t=int(cx-2*r);t<=cx+2*r;t++){
    int x=idx(t,S),y=idx(j,S);
    float d=hypotf((t-cx)*.85f,j-cy)/r + .25f*fb(x/1024.f,y/1024.f,78,i,3);
    float &v=oil[y][x];v=max(v,(1-sm((d-.44f)/.89f))*.7f+.2f*(1-sm((d-.55f)/.41f)));
   }
  }
 }
}
void field(int size,bool asphalt){
 for(int j=0;j<size;j++)for(int i=0;i<size;i++){
   float x=float(i)/size,y=float(j)/size;
   float a=fb(x,y,4,10),b=fb(y,x,19,20),grain=rnd(i,j,30),fine=rnd(i,j,31);
   float u=x+.042f*a+.003f*b,v=y+.029f*fb(x,y,7,42);
   float high=fb(x,y,132,227,3);
   if(asphalt){
     float speck=fb(x,y,326,3,3),chips=sm((speck+.3f*grain-.55f)*2.05f),pits=sm((-speck-.25f*fine-.61f)*2.4f);
     float aggregate=11*grain+6*fine+21*chips-17*pits+high*5+5*speck;
     float worn=fb(u,v,6,26)+.28f*b;
     float coarse=4.2f*a+5.5f*worn+4.f*b+2*fb(u,v,69,77);
     float sunbleach=n(x,y,14,104)+.37f*high;
     float l=coarse+aggregate*(1.f+.1f*worn)-cuts[j][i]*(43+9*grain)-oil[j][i]*(19+7*fine);
     float c=2.1f*sunbleach+2.f*b+2*chips;
     scene[j][i]={l+c,l+.25f*c,l-.65f*c};
     relief[j][i]=.73f*high+.75f*speck+.3f*grain;
   }else{
     float sand=fb(x,y,191,71,2),pit=sm((-sand-.4f*grain-.69f)*2.1f);
     float l=1.85f*a+1.3f*b+1.4f*high+grain*2.3f+fine*1.7f+2.f*sand-10*pit;
     scene[j][i]={l,l,l};
     relief[j][i]=sand+.61f*high+.24f*grain+.94f*fb(u,v,26,88)-.7f*pit;
   }
 }
 for(int j=0;j<size;j++)for(int i=0;i<size;i++){
   float d=relief[(j+1)%size][i]+.4f*relief[j][(i+1)%size]-relief[(j+size-1)%size][i]-.4f*relief[j][(i+size-1)%size];
   float l=d*(asphalt?5.1f:3.7f);
   auto &rgb=scene[j][i];rgb.r+=l;rgb.g+=l;rgb.b+=l;
 }
}
bool output(int size,Color target,CFStringRef name){
 for(int k=0;k<3;k++){
  double sum=0,sq=0,seam=0,ref=0;
  for(int j=0;j<size;j++)for(int i=0;i<size;i++)sum+=(&scene[j][i].r)[k];
  float correction=(&target.r)[k]-sum/(size*size); sum=0;
  auto val=[&](int i,int j){return clamp(int(roundf((&scene[j][i].r)[k]+correction)),0,255);};
  for(int j=0;j<size;j++)for(int i=0;i<size;i++){
   int v=val(i,j);int off=(j*size+i)*4;
   sum+=v;sq+=v*v;rgba[off+k]=v;rgba[off+3]=255;
   if(i==0)seam+=abs(v-val(size-1,j));
   if(j==0)seam+=abs(v-val(i,size-1));
   ref+=abs(v-val((i+1)%size,j))+abs(v-val(i,(j+1)%size));
  }
  sum/=size*size;
  printf("%d px ch %d mean %.2f stdev %.2f edge diff %.2f normalized %.2f\n",size,k,sum,sqrt(sq/(size*size)-sum*sum),seam/(2*size),ref/(2*size*size));
 }
 auto cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 auto src=CGDataProviderCreateWithData(nullptr,rgba,size*size*4,nullptr);
 auto img=CGImageCreate(size,size,8,32,size*4,cs,kCGImageAlphaNoneSkipLast,src,nullptr,false,kCGRenderingIntentDefault);
 auto url=CFURLCreateWithFileSystemPath(nullptr,name,kCFURLPOSIXPathStyle,false);
 auto dest=CGImageDestinationCreateWithURL(url,CFSTR("public.png"),1,nullptr);CGImageDestinationAddImage(dest,img,nullptr);
 bool success=CGImageDestinationFinalize(dest);
 CFRelease(dest);CFRelease(url);CGImageRelease(img);CGDataProviderRelease(src);CGColorSpaceRelease(cs);
 return success;
}
int main(){
 crack({121,689},-.24,420,.94,2);
 crack({837,128},1.74,321,.75,2);
 crack({711,943},-.36,185,.61,1);
 crack({420,194},.79,215,.69,1);
 stains();
 field(S,true);
 if(!output(S,{95,94,92},CFSTR("work/PolloPaving.png")))return 1;
 field(512,false);
 return output(512,{238,238,238},CFSTR("work/PolloPlaster.png"))?0:1;
}
