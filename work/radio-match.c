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
int main(){
 FILE*wav=fopen("work/radio-compare.wav","rb"),*pcm=fopen("work/radio-check/game.pcm","rb");
 if(!wav||!pcm)return 2;
 char tag[4];int len;
 fseek(wav,12,SEEK_SET);
 while(fread(tag,1,4,wav)==4){
   fread(&len,4,1,wav);if(!memcmp(tag,"data",4))break;fseek(wav,len+(len&1),SEEK_CUR);
 }
 a=malloc(48000*4*32);if(fread(a,4,48000*32,wav)<48000*32)return 3;
 b=malloc(48000*4*14);int count=fread(b,4,48000*14,pcm);
 if(count<60000)return 4;
 int best=0;double peak=-1;
 for(int offset=13*48000;offset<16*48000;offset+=8){
  double r=corr(offset,16000,count-16000,229);
  if(r>peak){peak=r;best=offset;}
 }
 int base=best;
 for(int offset=base-12;offset<=base+12;offset++){
  double r=corr(offset,16000,count-16000,1);
  if(r>peak){peak=r;best=offset;}
 }
 printf("frames=%d game=%.4fs matched track start %.4fs\n",count,count/48000.,best/48000.);
 printf("full mix correlation %.5f, by second ",corr(best,16000,count-16000,1));
 for(int sec=0;sec<count/48000;sec++)printf("%.3f ",corr(best,sec*48000,sec*48000+48000,1));
 printf("\n");
 return 0;
}
