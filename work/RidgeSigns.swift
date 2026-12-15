import Foundation
import CoreGraphics
import CoreText
import ImageIO

let size=2048
let cs=CGColorSpace(name:CGColorSpace.sRGB)!
let c=CGContext(data:nil,width:size,height:1024,bitsPerComponent:8,bytesPerRow:size*4,space:cs,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
c.translateBy(x:0,y:1024)
c.scaleBy(x:4.0/3.0,y:-4.0/3.0)
c.setShouldAntialias(true)
typealias F=CGFloat
func col(_ v:Int,_ a:F=1)->CGColor{CGColor(colorSpace:cs,components:[F(v>>16)/255,F((v>>8)&255)/255,F(v&255)/255,a])!}
func rect(_ x:F,_ y:F,_ w:F,_ h:F,_ v:Int,_ r:F=0,_ a:F=1){
 c.setFillColor(col(v,a)); c.addPath(CGPath(roundedRect:CGRect(x:x,y:y,width:w,height:h),cornerWidth:r,cornerHeight:r,transform:nil)); c.fillPath()
}
func frame(_ i:F,_ r:F,_ w:F,_ v:Int){
 c.setStrokeColor(col(v));c.setLineWidth(w)
 c.addPath(CGPath(roundedRect:CGRect(x:i,y:i,width:768-2*i,height:384-2*i),cornerWidth:r,cornerHeight:r,transform:nil));c.strokePath()
}
func circle(_ x:F,_ y:F,_ r:F,_ v:Int,_ a:F=1){
 c.setFillColor(col(v,a));c.fillEllipse(in:CGRect(x:x-r,y:y-r,width:2*r,height:2*r))
}
func polygon(_ points:[(F,F)],_ v:Int,_ alpha:F=1){
 c.setFillColor(col(v,alpha));c.beginPath()
 c.move(to:CGPoint(x:points[0].0,y:points[0].1))
 for p in points.dropFirst(){c.addLine(to:CGPoint(x:p.0,y:p.1))}
 c.closePath();c.fillPath()
}
func line(_ x1:F,_ y1:F,_ x2:F,_ y2:F,_ width:F,_ v:Int,_ a:F=1){
 c.setStrokeColor(col(v,a));c.setLineWidth(width)
 c.move(to:CGPoint(x:x1,y:y1));c.addLine(to:CGPoint(x:x2,y:y2));c.strokePath()
}
func curve(_ x:F,_ y:F,_ a:F,_ b:F,_ d:F,_ e:F,_ x2:F,_ y2:F,_ width:F,_ v:Int) {
 c.setStrokeColor(col(v));c.setLineWidth(width);c.move(to:CGPoint(x:x,y:y))
 c.addCurve(to:CGPoint(x:x2,y:y2),control1:CGPoint(x:a,y:b),control2:CGPoint(x:d,y:e));c.strokePath()
}
func gradient(_ x:F,_ y:F,_ w:F,_ h:F,_ a:Int,_ b:Int){
 let g=CGGradient(colorsSpace:cs,colors:[col(a),col(b)] as CFArray,locations:[0,1])!
 c.saveGState();c.clip(to:CGRect(x:x,y:y,width:w,height:h))
 c.drawLinearGradient(g,start:CGPoint(x:x,y:y),end:CGPoint(x:x,y:y+h),options:[]);c.restoreGState()
}
func text(_ label:String,_ font:String,_ x:F,_ y:F,_ w:F,_ h:F,_ ink:Int,_ kerning:F=0) {
 let f=CTFontCreateWithName(font as CFString, 128, nil)
 let attrs=[kCTFontAttributeName as NSAttributedString.Key:f,kCTForegroundColorAttributeName as NSAttributedString.Key:col(ink),kCTKernAttributeName as NSAttributedString.Key:kerning] as [NSAttributedString.Key:Any]
 let l=CTLineCreateWithAttributedString(NSAttributedString(string:label,attributes:attrs))
 let b=CTLineGetBoundsWithOptions(l,[.useGlyphPathBounds])
 c.saveGState(); c.translateBy(x:x,y:y+h);c.scaleBy(x:w/b.width,y:-h/b.height)
 c.textMatrix = .identity;c.textPosition=CGPoint(x:-b.minX,y:-b.minY);CTLineDraw(l,c);c.restoreGState()
}
let cream=0xfff2ce, ink=0x0f4942, teal=0x19765d, pale=0xf3f5e8, amber=0xffb832, orange=0xec6323
func arrow(_ x:F,_ y:F,_ width:F,_ rotation:F){
 c.saveGState();c.translateBy(x:x,y:y);c.rotate(by:rotation);c.scaleBy(x:width/140,y:width/140)
 polygon([(-19,88),(19,88),(19,-13),(66,17),(66,-24),(0,-92),(-66,-24),(-66,17),(-19,-13)],pale)
 c.restoreGState()
}
func screw(_ x:F,_ y:F) {
 circle(x,y+1.1,5.2,0x142d24,0.62);circle(x,y,4.5,0xc0c4b6);circle(x,y,3.1,0x789384);line(x-2.5,y+1,x+2.5,y-1,1.5,0xe6e9d3)
}
func panel(_ i:Int,_ paint:Int,_ draw:()->Void){
 c.saveGState();c.translateBy(x:F(i%2)*768,y:F(i/2)*384)
 c.clip(to:CGRect(x:0,y:0,width:768,height:384));rect(0,0,768,384,paint)
 draw()
 c.restoreGState()
}
func wood(_ base:Int){
 rect(0,0,768,384,base)
 var seed:UInt32=2744043
 func rng(_ a:F,_ b:F)->F{
   seed=seed &* 1664525 &+ 1013904223;return a+(b-a)*F(seed>>8)/16777216
 }
 for j in 0..<6 {
   let y=F(j)*64
   c.saveGState();c.clip(to:CGRect(x:0,y:y,width:768,height:64))
   rect(0,y,768,64,0xe0a159,0,rng(0,0.09))
   let cx=rng(0,768), cy=rng(3,61)
   for _ in 0..<210 {
     let w=rng(13,672)
     let x=rng(-w*0.7,760)
     let h=rng(0,64)
     let a=rng(0.05,0.18)
     c.setStrokeColor(col(rng(0,1) > 0.45 ? 0x180c01:0xb66a2c,a))
     c.setLineWidth(rng(0.22,2.9))
     var d:F=0
     while d<=w {
       let k=(x+d-cx)/47
       let m=(h-cy)/10
       let z=19*m*exp(-(k*k+m*m*0.6))
       let v=y+h+z+sin((d+x)*0.022+h*0.17)*1.8
       if d==0 {c.move(to:CGPoint(x:x+d,y:v))} else {c.addLine(to:CGPoint(x:x+d,y:v))}
       d+=6
     }
     c.strokePath()
   }
   rect(0,y,768,1.2,0xffc090,0,0.24); rect(0,y+61,768,3,0x140d09,0,0.4)
   c.restoreGState()
 }
}
func fir(_ x:F,_ y:F,_ h:F,_ color:Int){
 c.saveGState();c.translateBy(x:x,y:y);c.scaleBy(x:h/100,y:h/100)
 rect(-2.5,-60,5,60,color)
 for i in 0..<5{
   let w=F(10+i*3)
   let v=F(i*14)-100
   polygon([(0,v),(-w,v+31),(-w*0.3,v+29),(-w*0.7,v+34),(0,v+31),(w*0.91,v+34),(w*0.64,v+27),(w,v+29)],color)
 }
 c.restoreGState()
}
func bezierPatch(_ color:Int,_ start:(F,F),_ curves:[[F]]) {
 c.move(to:CGPoint(x:start.0,y:start.1))
 for q in curves {
  c.addCurve(to:CGPoint(x:q[4],y:q[5]),control1:CGPoint(x:q[0],y:q[1]),control2:CGPoint(x:q[2],y:q[3]))
 }
 c.closePath();c.setFillColor(col(color));c.fillPath()
}
func bevelFrame(){
 frame(16,26,6,0x23140c); frame(15,26,3,0xcda868)
 frame(26,18,1.7,0xcda868)
 for x:F in [41,727] {for y:F in [41,343]{screw(x,y)}}
}
let ebony=0x171c1d, warm=0xffedc2
panel(0,0x0b6246){
 gradient(6,6,756,372,0x087853,0x075d43)
 frame(18,28,11,pale)
 arrow(640,193,130,0)
 text("Jade Ridge","HelveticaNeue-Bold",50,77,497,123,pale)
 text("MOUNTAIN RD","HelveticaNeue-Bold",107,242,383,42,pale,11)
 for z:F in [44,724] {for y:F in [44,340]{screw(z,y)}}
}
panel(1,0x4b2717){
 wood(0x4d2e21);bevelFrame()
 c.saveGState()
 c.addPath(CGPath(roundedRect:CGRect(x:55,y:39,width:658,height:139),cornerWidth:10,cornerHeight:10,transform:nil));c.clip()
 gradient(55,39,658,139,0xf8da99,0xfceec4)
 circle(473,90,37,0xf49a41)
 polygon([(53,139),(185,88),(210,97),(254,74),(323,94),(392,52),(529,107),(569,83),(717,122),(717,186),(53,185)],0x779675)
 polygon([(53,113),(122,95),(179,109),(214,100),(293,62),(330,93),(385,113),(411,109),(443,119),(573,68),(607,92),(715,103),(715,184),(53,185)],0x39765b)
 polygon([(293,62),(270,95),(299,82),(327,108),(385,113),(330,93)],0x24574a)
 polygon([(573,68),(542,104),(559,99),(593,120),(685,105),(607,92)],0x24574a)
 polygon([(55,97),(173,132),(252,117),(337,134),(403,126),(462,130),(586,105),(713,78),(713,186),(55,186)],0x215a43)
 polygon([(55,130),(181,149),(301,146),(403,166),(543,139),(713,105),(713,186),(55,186)],0x123e38)
 for i in 0..<16 {
   let dx=F(i*11)
   let hm=F((i*71+5)%34)
   fir(59+dx,157,94-dx*0.4+hm,0x123e38)
   fir(710-dx,144,94-dx*0.4-hm,0x123e38)
 }
 bezierPatch(warm,(400,122),[[287,137,490,132,361,147],[293,157,284,172,238,187],[541,187,531,186,548,184],[337,157,500,152,440,138],[426,131,354,133,400,122]])
 bezierPatch(0x41bfb9,(389,126),[[349,138,461,134,396,146],[320,159,340,165,284,185],[511,185,515,185,534,185],[319,154,516,154,424,138],[411,135,363,136,389,126]])
 for x:F in [97,197,682,607] {fir(x,186,x == 97 || x == 682 ? 139:82,0x0b3029)}
 c.restoreGState()
 text("JADE SPRING","Rockwell-Bold",57,208,656,83,0x21110b,1.8)
 text("JADE SPRING","Rockwell-Bold",55,204,656,83,warm,1.8)
 text("ELEV. 228 m","HelveticaNeue-Bold",268,312,232,28,0xf5d299,13)
 for x:F in [69,532] {line(x,327,x+167,327,2.3,0xe3b870)}
}
panel(2,0x4c2d1b){
 wood(0x4c2d1b);bevelFrame()
 circle(190,192,143,0x26160b);circle(190,190,142,warm)
 circle(190,190,135,0x12372f);circle(190,190,126,warm)
 c.saveGState(); c.addEllipse(in:CGRect(x:67,y:67,width:246,height:246));c.clip()
 gradient(67,67,246,246,0xffdd98,0xffffdd)
 circle(219,126,34,0xf2a243)
 polygon([(64,170),(149,101),(168,117),(187,102),(253,145),(323,92),(320,254),(64,254)],0x698e75)
 polygon([(63,153),(123,131),(230,151),(272,117),(327,159),(327,256),(63,256)],0x347956)
 for i in 0..<9 {
  let x=F(i*24)+85
  let h=F(40+(81*i)%63)
  fir(x,182,h,0x143f35)
 }
 polygon([(54,146),(136,144),(244,163),(276,155),(324,140),(324,318),(59,318)],0x123b34)
 rect(59,254,260,70,0x218887)
 bezierPatch(0xb0eee0,(118,136),[[228,131,218,157,220,193],[221,223,229,254,246,266],[221,262,158,262,125,268],[153,220,150,196,147,168],[144,149,128,144,118,136]])
 bezierPatch(0x42bfb5,(143,140),[[182,141,187,165,186,201],[186,224,191,244,198,257],[185,258,166,257,146,259],[163,227,175,150,143,140]])
 curve(148,142,194,148,159,214,165,252,5,warm)
 curve(164,140,199,141,211,173,206,215,6,warm)
 curve(163,174,163,200,162,214,153,245,3,warm)
 for i in 0..<10 {circle(F(124+i*14),F(253-(i*43)%13),F(13+i%6),0xe9f6dd)}
 for i in 0..<4 {
   let y=F(266+10*i)
   let x=F(94+(i*39)%52)
   rect(x,y,F(167-i*16),3.5,0xc4f6e4,1)
 }
 c.restoreGState()
 for y:F in [66,314] {line(370,y,694,y,3,0xe5b973)}
 text("JADE","Rockwell-Bold",371,96,324,83,0x25130d)
 text("JADE","Rockwell-Bold",369,92,324,83,warm)
 text("FALLS","Rockwell-Bold",370,207,327,82,0x25130d)
 text("FALLS","Rockwell-Bold",368,203,327,82,warm)
}
func squareBorder(_ color:Int){
 c.setLineWidth(9);c.setStrokeColor(col(color))
 c.addPath(CGPath(roundedRect:CGRect(x:15,y:15,width:354,height:354),cornerWidth:22,cornerHeight:22,transform:nil));c.strokePath()
}
panel(3,0xffbd12){
 squareBorder(ebony)
 polygon([(48,192),(181,42),(332,42),(201,192),(332,342),(181,342)],ebony)
 screw(192,30);screw(192,354)
 c.saveGState();c.translateBy(x:384,y:0)
 rect(0,0,384,384,0xf7f7ee)
 squareBorder(ebony)
 text("SPEED","HelveticaNeue-Bold",72,43,240,50,ebony,6)
 text("LIMIT","HelveticaNeue-Bold",92,107,200,46,ebony,10)
 text("35","HelveticaNeue-Bold",78,175,228,163,ebony,1)
 screw(192,30);screw(192,354)
 c.restoreGState()
}
var seed:UInt32=612347
func next()->UInt32{seed=seed &* 1664525 &+ 1013904223; return seed}
let pixels=c.data!.assumingMemoryBound(to:UInt8.self)
for y in 0..<1024{
 for x in 0..<size{
  let r=Int(next()>>28)
  let delta=r<2 ? -5:r<6 ? -2:r>13 ? 3:0
  let i=(y*size+x)*4
  for k in 0..<3{pixels[i+k]=UInt8(clamping:Int(pixels[i+k])+delta)}
 }
}
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:"work/UnityCheck/Assets/Resources/Art/RidgeSigns.png") as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,c.makeImage()!,nil)
precondition(CGImageDestinationFinalize(dest))

