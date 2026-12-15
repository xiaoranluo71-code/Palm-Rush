#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
static int16_t *a,*b;
static double corr(int lag,int start,int end,int step){
  double ab=0,aa=0,bb=0;
  for(int i=start;i<end;i+=step){
     double x=a[(i+lag)*2],y=b[i*2];ab+=x*y;aa+=x*x;bb+=y*y;
  }
  return ab/sqrt(aa*bb+1e-12);
}
int main(int argc, char**argv){
 FILE*wav=fopen(argv[1],"rb"),*pcm=fopen("work/soul-check/game.pcm","rb");
 if(!wav||!pcm)return 2;
 char tag[4];int len;
 fseek(wav,12,SEEK_SET);
 while(fread(tag,1,4,wav)==4){
   fread(&len,4,1,wav);if(!memcmp(tag,"data",4))break;fseek(wav,len+(len&1),SEEK_CUR);
 }
 a=malloc(48000*4*69);if(fread(a,4,48000*69,wav)<48000*69)return 3;
 b=malloc(48000*4*18);int count=fread(b,4,48000*18,pcm);
 if(count<60000)return 4;

 int start=(int)(atof(argv[2])*48000),end=(int)(atof(argv[3])*48000);
 if(count<end)return 5;
 int guess=atoi(argv[4]);
 int best=0;double peak=-1;
 for(int offset=(guess-2)*48000;offset<(guess+2)*48000;offset+=8){
  double r=corr(offset,start,end,147);
  if(r>peak){peak=r;best=offset;}
 }
 int base=best;
 for(int offset=base-12;offset<=base+12;offset++){
  double r=corr(offset,start,end,2);
  if(r>peak){peak=r;best=offset;}
 }
 printf("%s at %.3fs, track offset %.4fs; correlation %.4f\n",argv[1],start/48000.,(best+start)/48000.,corr(best,start,end,1));
}
