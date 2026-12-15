#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <string.h>
CGColorRef rgb(int i,CGFloat a){return CGColorCreateGenericRGB((i>>16)/255.,((i>>8)&255)/255.,(i&255)/255.,a);}
CFURLRef file(const char* path){return CFURLCreateFromFileSystemRepresentation(NULL,(UInt8*)path,strlen(path),false);}
int main(){
CGColorSpaceRef space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
CGContextRef c=CGBitmapContextCreate(NULL,1024,1024,8,4096,space,kCGImageAlphaPremultipliedLast);
CGPathRef shape=CGPathCreateWithRoundedRect(CGRectMake(96,96,832,832),189,189,NULL);
CGContextSaveGState(c);
CGContextSetShadowWithColor(c,CGSizeMake(0,-10),22,rgb(0x1e0929,.4));
CGContextAddPath(c,shape);
CGContextFillPath(c);
CGContextRestoreGState(c);
CGContextAddPath(c,shape);
CGContextClip(c);
const void *colors[]={rgb(0x0b6077,1),rgb(0x25c9c2,1),rgb(0x75f6c9,1),rgb(0x142942,1),rgb(0x210e34,1)};
CGFloat loc[]={0,.19,.39,.55,1};
CGGradientRef grad=CGGradientCreateWithColors(space,CFArrayCreate(NULL,colors,5,&kCFTypeArrayCallBacks),loc);
CGContextDrawLinearGradient(c,grad,CGPointMake(512,928),CGPointMake(512,96),0);
for(int i=0;i<15;i++){
 CGContextSetFillColorWithColor(c,rgb(0x52ecd7,.2-i*.012));
 CGContextFillRect(c,CGRectMake(0,476-i*31,1024,3+i/2));
}
CGContextSetStrokeColorWithColor(c,rgb(0xffffff,.34));
CGContextSetLineWidth(c,5);
CGContextAddPath(c,shape);
CGContextStrokePath(c);
CGImageRef logo=CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(file("work/UnityCheck/Assets/Resources/Logo.png"),NULL),0,NULL);
CGContextSetInterpolationQuality(c,kCGInterpolationHigh);
CGContextSetShadowWithColor(c,CGSizeMake(0,-12),24,rgb(0x161023,.68));
CGContextDrawImage(c,CGRectMake(117,231,790,547),logo);
CGImageDestinationRef dest=CGImageDestinationCreateWithURL(file("work/UnityCheck/Assets/Brand/AppIcon.png"),CFSTR("public.png"),1,NULL);
CGImageDestinationAddImage(dest,CGBitmapContextCreateImage(c),NULL);
return !CGImageDestinationFinalize(dest);
}
