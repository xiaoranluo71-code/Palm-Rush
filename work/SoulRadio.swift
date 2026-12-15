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
func circle(_ x:F,_ y:F,_ r:F,_ v:Int,_ a:F=1){
 c.setFillColor(col(v,a));c.fillEllipse(in:CGRect(x:x-r,y:y-r,width:2*r,height:2*r))
}
func line(_ x1:F,_ y1:F,_ x2:F,_ y2:F,_ width:F,_ v:Int,_ a:F=1){
 c.setStrokeColor(col(v,a));c.setLineWidth(width)
 c.move(to:CGPoint(x:x1,y:y1));c.addLine(to:CGPoint(x:x2,y:y2));c.strokePath()
}
func text(_ label:String,_ font:String,_ x:F,_ y:F,_ w:F,_ h:F,_ ink:Int,_ kerning:F=0) {
 let f=CTFontCreateWithName(font as CFString, 128, nil)
 let attrs=[kCTFontAttributeName as NSAttributedString.Key:f,kCTForegroundColorAttributeName as NSAttributedString.Key:col(ink),kCTKernAttributeName as NSAttributedString.Key:kerning] as [NSAttributedString.Key:Any]
 let l=CTLineCreateWithAttributedString(NSAttributedString(string:label,attributes:attrs))
 let b=CTLineGetBoundsWithOptions(l,[.useGlyphPathBounds])
 c.saveGState(); c.translateBy(x:x,y:y+h);c.scaleBy(x:w/b.width,y:-h/b.height)
 c.textMatrix = .identity;c.textPosition=CGPoint(x:-b.minX,y:-b.minY);CTLineDraw(l,c);c.restoreGState()
}

let cream = 0xffe6c0, gold = 0xffbf76, ivory = 0xfffaf1
let bg = 0x122833
rect(0,0,768,384,bg)
let grad = CGGradient(colorsSpace:cs,colors:[col(0x271e27),col(bg)] as CFArray,locations:[0,1])!
c.drawLinearGradient(grad,start:CGPoint(x:0,y:0),end:CGPoint(x:455,y:0),options:[])
for y:F in [79,276] {rect(32,y,700,2,0x686975)}
for i in 0..<4 {
 let a=F(i)
 rect(34+a*9,46-a*5,5,7+a*5,gold,1)
}
text("FM  /  03","HelveticaNeue-Bold",83,31,112,22,cream,4)
// A rising sun cut through with record grooves.
c.saveGState()
c.clip(to:CGRect(x:432,y:17,width:48,height:28))
circle(456,45,21,gold)
c.restoreGState()
rect(432,48,48,4,gold,2)
rect(438,55,36,4,gold,2)
text("SOUL 102.7","HelveticaNeue-BoldItalic",492,25,240,34,gold,3)
text("Man I Need","HelveticaNeue-Bold",36,115,415,65,ivory,-2)
text("Olivia Dean","HelveticaNeue-Bold",36,206,259,37,gold,2)
text("棕榈湾","PingFangSC-Semibold",33,312,107,35,0xd1e8f2,3)
text("PALM BAY","HelveticaNeue-Bold",454,315,167,25,cream,4)
line(656,340,665,314,4,cream)
let pixels=c.data!.assumingMemoryBound(to:UInt8.self)
for y in 0..<384{
 for x in 0..<size{
  if (x>479 && abs(y-178)<73) || (x>680 && y>292){
   let i=(y*size+x)*4
   precondition(pixels[i]==18 && pixels[i+1]==40 && pixels[i+2]==51)
  }
 }
}
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:"work/UnityCheck/Assets/Resources/Art/SoulRadio.png") as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,c.makeImage()!,nil)
precondition(CGImageDestinationFinalize(dest))


