import Foundation
import CoreGraphics
import CoreText
import ImageIO

let size=768
let cs=CGColorSpace(name:CGColorSpace.sRGB)!
let c=CGContext(data:nil,width:size,height:384,bitsPerComponent:8,bytesPerRow:size*4,space:cs,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
c.translateBy(x:0,y:384)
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

let mint = 0x92f5e2, rose = 0xffbad0, frost = 0xf5f7ff
let bg = 0x122833
rect(0,0,768,384,bg)
let grad = CGGradient(colorsSpace:cs,colors:[col(0x161930),col(bg)] as CFArray,locations:[0,1])!
c.drawLinearGradient(grad,start:CGPoint(x:0,y:0),end:CGPoint(x:455,y:0),options:[])
func sparkle(_ x:F, _ y:F, _ r:F){
 c.saveGState();c.translateBy(x:x,y:y)
 c.setFillColor(col(rose)); c.move(to:CGPoint(x:0,y:-r))
 c.addQuadCurve(to:CGPoint(x:r,y:0),control:CGPoint(x:r*0.13,y:-r*0.13))
 c.addQuadCurve(to:CGPoint(x:0,y:r),control:CGPoint(x:r*0.13,y:r*0.13))
 c.addQuadCurve(to:CGPoint(x:-r,y:0),control:CGPoint(x:-r*0.13,y:r*0.13))
 c.addQuadCurve(to:CGPoint(x:0,y:-r),control:CGPoint(x:-r*0.13,y:-r*0.13))
 c.fillPath(); c.restoreGState()
}
for y:F in [79,276] {rect(32,y,700,2,0x557182)}
for i in 0..<4 {
 let a=F(i)
 rect(34+a*9,46-a*5,5,7+a*5,mint,1)
}
text("FM  /  02","HelveticaNeue-Bold",83,31,112,22,mint,4)
sparkle(467,44,16)
sparkle(481,30,6)
text("LUSH 105.3","HelveticaNeue-BoldItalic",496,25,236,34,rose,3)
text("Snooze","HelveticaNeue-Bold",34,108,345,79,frost,-3)
text("SZA","HelveticaNeue-Bold",36,209,108,36,rose,12)
text("棕榈湾","PingFangSC-Semibold",33,312,107,35,0xd1e8f2,3)
text("PALM BAY","HelveticaNeue-Bold",454,315,167,25,mint,4)
line(656,340,665,314,4,mint)
let pixels=c.data!.assumingMemoryBound(to:UInt8.self)
for y in 0..<384{
 for x in 0..<size{
  if (x>479 && abs(y-178)<73) || (x>680 && y>292){
   let i=(y*size+x)*4
   precondition(pixels[i]==18 && pixels[i+1]==40 && pixels[i+2]==51)
  }
 }
}
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:"work/UnityCheck/Assets/Resources/Art/LushRadio.png") as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,c.makeImage()!,nil)
precondition(CGImageDestinationFinalize(dest))

