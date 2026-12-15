import Foundation
import CoreGraphics
import ImageIO
let c = CGContext(data: nil, width: 1024, height: 1024, bitsPerComponent: 8, bytesPerRow: 4096, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
func rgb(_ i:Int, _ a:CGFloat = 1) -> CGColor { CGColor(red: CGFloat(i >> 16)/255, green: CGFloat((i >> 8) & 255)/255, blue: CGFloat(i & 255)/255, alpha:a) }
let rect = CGRect(x:96,y:96,width:832,height:832)
let shape=CGPath(roundedRect: rect, cornerWidth:189, cornerHeight:189, transform:nil)
c.saveGState()
c.setShadow(offset: CGSize(width:0,height:-10),blur:22,color:rgb(0x1e0929,0.4))
c.addPath(shape)
c.setFillColor(rgb(0x13182e))
c.fillPath()
c.restoreGState()
c.addPath(shape)
c.clip()
let grad=CGGradient(colorsSpace:CGColorSpace(name:CGColorSpace.sRGB)!,colors:[rgb(0x0b6077),rgb(0x25c9c2),rgb(0x75f6c9),rgb(0x142942),rgb(0x210e34)] as CFArray,locations:[0,0.19,0.39,0.55,1])!
c.drawLinearGradient(grad,start:CGPoint(x:512,y:928),end:CGPoint(x:512,y:96),options:[])
for i in 0...14 {
 let y=CGFloat(476-i*31)
 let w=CGFloat(3+i/2)
 c.setFillColor(rgb(0x52ecd7,0.20-CGFloat(i)*0.012))
 c.fill(CGRect(x:0,y:y,width:1024,height:w))
}
c.setStrokeColor(rgb(0xffffff,0.34))
c.setLineWidth(5)
c.addPath(shape)
c.strokePath()
let logo=CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(URL(fileURLWithPath:"work/UnityCheck/Assets/Resources/Logo.png") as CFURL, nil)!,0,nil)!
c.interpolationQuality = .high
c.setShadow(offset:CGSize(width:0,height:-12),blur:24,color:rgb(0x161023,0.68))
c.draw(logo,in:CGRect(x:117,y:231,width:790,height:547))
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:"work/UnityCheck/Assets/Brand/AppIcon.png") as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,c.makeImage()!,nil)
print(CGImageDestinationFinalize(dest))
