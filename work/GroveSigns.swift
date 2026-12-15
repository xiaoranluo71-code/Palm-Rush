import Foundation
import CoreGraphics
import CoreText
import ImageIO

let size=1536
let cs=CGColorSpace(name:CGColorSpace.sRGB)!
let c=CGContext(data:nil,width:size,height:size,bitsPerComponent:8,bytesPerRow:size*4,space:cs,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
c.translateBy(x:0,y:CGFloat(size))
c.scaleBy(x:1,y:-1)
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
func leaf(_ x:F,_ y:F,_ w:F,_ h:F,_ rad:F,_ color:Int) {
 c.saveGState();c.translateBy(x:x,y:y);c.rotate(by:rad)
 c.setFillColor(col(color));c.move(to:.zero)
 c.addCurve(to:CGPoint(x:w,y:0),control1:CGPoint(x:0.26*w,y:-h),control2:CGPoint(x:w*0.79,y:-h*0.54))
 c.addCurve(to:.zero,control1:CGPoint(x:w*0.79,y:h*0.64),control2:CGPoint(x:w*0.36,y:h*0.82))
 c.fillPath(); c.restoreGState()
}
func citrus(_ x:F,_ y:F,_ r:F,_ badge:Bool){
 c.saveGState();c.translateBy(x:x,y:y);c.scaleBy(x:r/100,y:r/100)
 circle(0,0,100,orange);circle(-8,-10,87,0xff9823)
 curve(-74,-28,-74,-46,-55,-66,-35,-70,9,0xffcd5b)
 for (a,b) in [(56,37),(43,57),(39,31),(23,54),(67,9)]{circle(F(a),F(b),3.1,0xd7591b)}
 curve(1,-66,12,-88,9,-111,4,-120,9,ink)
 leaf(4,-80,107,53,-0.57,teal)
 leaf(3,-92,81,44,-2.70,ink)
 if badge {
   circle(-18,14,74,cream);circle(-18,14,64,0xffb633)
   for j in 0..<9 {
     let t=F(j)*F.pi*2/9
     line(-18,14,-18+65*cos(t),14+65*sin(t),5.3,cream)
   }
   circle(-18,14,10,cream)
 }
 c.restoreGState()
}
func palm(_ x:F,_ y:F,_ q:F,_ flip:F,_ color:Int) {
 c.saveGState();c.translateBy(x:x,y:y);c.scaleBy(x:q*flip,y:q)
 c.setFillColor(col(color));c.move(to:CGPoint(x:-11,y:0));c.addQuadCurve(to:CGPoint(x:-24,y:-153),control:CGPoint(x:3,y:-79))
 c.addLine(to:CGPoint(x:-15,y:-153));c.addQuadCurve(to:CGPoint(x:12,y:0),control:CGPoint(x:12,y:-90));c.fillPath()
 c.translateBy(x:-20,y:-150)
 for (a,sz) in [(-2.65,0.90),(-2.12,0.66),(-1.11,0.73),(-0.43,1.06),(0.18,0.88),(0.96,0.71),(2.47,0.75),(3.08,0.98)]{
   c.saveGState();c.rotate(by:F(a));c.scaleBy(x:F(sz),y:F(sz)*(cos(a)<0 ? -1:1))
   c.setFillColor(col(color));c.move(to:.zero)
   c.addCurve(to:CGPoint(x:92,y:35),control1:CGPoint(x:32,y:-29),control2:CGPoint(x:74,y:-12))
   for (px,py) in [(77,24),(72,12),(72,20),(62,15),(59,5),(57,13),(47,10),(43,0),(43,9),(33,8),(30,0),(28,7),(15,6),(0,0)]{
    c.addLine(to:CGPoint(x:px,y:py))
   }
   c.fillPath();c.restoreGState()
 }
 c.restoreGState()
}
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
func road(_ i:Int,_ title:String,_ left:Bool){
 panel(i,0x0b6246){
  gradient(6,6,756,372,0x087853,0x075d43)
  frame(18,28,11,pale)
  let grove=title=="Palm Grove"
  let x:F=left ? 222:52
  let w:F=grove ? 494:435
  let center=x+247
  arrow(left ? 123:635,193,left ? 117:130,left ? -.pi/2:0)
  text(title,"HelveticaNeue-Bold",center-w/2,grove ? 93:91,w,grove ? 100:111,pale)
  let label=grove ? "COUNTY RD 6":"CITY CENTER"
  text(label,"HelveticaNeue-Bold",center-155,244,310,40,pale,13)
  for z:F in [44,724] {for y:F in [44,340]{screw(z,y)}}
 }
}
road(0,"Palm Grove",false)
road(1,"Palm Bay",false)
panel(2,ink){
 rect(12,12,744,360,cream,26)
 rect(23,23,722,338,teal,21)
 rect(28,28,712,328,cream,17)
 c.saveGState()
 c.clip(to:CGRect(x:30,y:30,width:708,height:132))
 circle(552,153,105,amber)
 for i in 0..<6{rect(435,F(81+i*14),230,F(1+i),cream)}
 polygon([(31,155),(111,142),(183,151),(280,156),(393,143),(481,149),(698,135),(738,155),(738,162),(30,162)],0x54aa81)
 palm(115,161,0.56,1,teal);palm(58,165,0.37,-1,ink)
 palm(666,165,0.59,1,ink);palm(698,167,0.36,-1,teal)
 c.restoreGState()
 text("Welcome to","BrushScriptMT",181,55,309,81,0xc45121)
 rect(30,160,708,7,ink)
 text("PALM GROVE","AvenirNextCondensed-Heavy",53,193,665,114,0xf0ae49,1)
 text("PALM GROVE","AvenirNextCondensed-Heavy",49,188,665,114,ink,1)
 for x:F in [54,428]{line(x,332,x+286,332,5,teal)}
 citrus(385,334,17,false)
}
panel(3,ink){
 rect(12,12,744,360,0xffb335,20)
 rect(21,21,726,342,cream,16)
 rect(32,33,704,223,ink,12)
 circle(150,146,100,cream)
 citrus(155,162,75,true)
 text("SUNTIDE","AvenirNextCondensed-Heavy",279,55,423,87,0xffb536,3)
 text("CITRUS","AvenirNextCondensed-Heavy",281,158,416,73,cream,11)
 text("FRESH JUICE","AvenirNextCondensed-Bold",176,276,416,63,ink,5)
 for i in 0..<3{
   let step=F(i)*13
   polygon([(48+step,292+step),(135,292+step),(135,299+step),(48+step,299+step)],orange)
   polygon([(633,292+step),(720-step,292+step),(720-step,299+step),(633,299+step)],orange)
 }
}
panel(4,0xc1dbd1){
 citrus(110,205,69,false)
 text("PALM GROVE","AvenirNextCondensed-Heavy",211,122,518,137,ink,2)
}
panel(5,0x674026){
 gradient(6,6,756,372,0x814c2d,0x60391f)
 frame(18,28,11,pale)
 text("PALM GROVE","HelveticaNeue-Bold",57,92,482,74,pale,2)
 text("SCENIC LOOP","HelveticaNeue-Bold",57,208,482,74,pale,2)
 arrow(639,192,126,.pi/2)
 for z:F in [44,724]{for y:F in [44,340]{screw(z,y)}}
}
road(6,"Palm Bay",true)
road(7,"Palm Grove",true)
var seed:UInt32=719833
func next()->UInt32{seed=seed &* 1664525 &+ 1013904223; return seed}
let pixels=c.data!.assumingMemoryBound(to:UInt8.self)
precondition(pixels[(800*size+8)*4]==0xc1 && pixels[(800*size+8)*4+1]==0xdb && pixels[(800*size+8)*4+2]==0xd1)
for y in 0..<size{
 for x in 0..<size{
  let r=Int(next()>>28)
  if y/384==2 && x<768 {continue}
  if x%768<5 || x%768>=763 || y%384<5 || y%384>=379 {continue}
  let delta=r<2 ? -5:r<6 ? -2:r>13 ? 3:0
  let i=(y*size+x)*4
  for k in 0..<3{pixels[i+k]=UInt8(clamping:Int(pixels[i+k])+delta)}
 }
}
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:"work/UnityCheck/Assets/Resources/Art/GroveSigns.png") as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,c.makeImage()!,nil)
precondition(CGImageDestinationFinalize(dest))
