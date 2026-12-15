import Foundation
import CoreGraphics
import CoreText
import ImageIO

let size=2048
let cs=CGColorSpace(name:CGColorSpace.sRGB)!
let c=CGContext(data:nil,width:size,height:1024,bitsPerComponent:8,bytesPerRow:size*4,space:cs,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
c.translateBy(x:0,y:1024)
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
c.setLineJoin(.round); c.setLineCap(.round)
let dark=0x212335, red=0xbf1430, scarlet=0xe8282e, gold=0xffc222, sun=0xffcd1d, amber=0xea7820, blue=0x17abdf, cream=0xfff3d6, navy=0x0d4364, ivory=0xfffdf3, shade=0xc6e4e7
func path(_ str:String,_ fill:Int=0,_ w:F=0,_ edge:Int=dark){
 let a=str.split(separator:" ");var i=0
 func pt()->CGPoint{let p=CGPoint(x:Double(a[i])!,y:Double(a[i+1])!);i+=2;return p}
 c.beginPath()
 while i<a.count {
   let t=a[i];i+=1
   switch t{
    case "M":c.move(to:pt())
    case "L":c.addLine(to:pt())
    case "Q":let u=pt();c.addQuadCurve(to:pt(),control:u)
    case "C":let u=pt(),v=pt();c.addCurve(to:pt(),control1:u,control2:v)
    case "Z":c.closePath()
    default:i-=1;c.addLine(to:pt())
   }
 }
 c.setLineWidth(w);c.setStrokeColor(col(edge));c.setFillColor(col(fill))
 c.drawPath(using:fill==0 ? .stroke:(w==0 ? .eoFill:.eoFillStroke))
}
func oval(_ x:F,_ y:F,_ w:F,_ h:F,_ color:Int,_ outline:F=0){
 c.addEllipse(in:CGRect(x:x-w,y:y-h,width:2*w,height:2*h));c.setFillColor(col(color));c.setLineWidth(outline);c.setStrokeColor(col(dark));c.drawPath(using:outline>0 ? .fillStroke:.fill)
}
func rooster(_ flip:Bool) {
 c.saveGState()
 if flip {c.translateBy(x:512,y:-5); c.scaleBy(x:-1,y:1)} else {c.translateBy(x:0,y:8)}
 // White belly, rolled wing and ochre shirt
 path("M 155 246 C 177 209 214 211 241 239 Q 268 269 260 342 L 261 484 132 489 101 367 Q 116 285 155 246 Z",gold,6)
 path("M 122 307 Q 89 341 117 420 L 232 474 254 446 215 299 152 269 Z",ivory,5)
 path("M 118 357 Q 145 442 220 443 L 240 487 112 443 Z",shade)
 path("M 166 298 Q 126 326 102 312 Q 65 298 65 331 Q 32 327 37 297 Q 43 267 78 264 Q 111 237 141 266 Z",gold,6)
 path("M 47 283 Q 64 275 76 295 Q 83 267 102 273 Q 121 277 131 304 L 106 306 Q 72 288 68 320 Q 30 313 47 283 Z",amber)
 path("M 82 292 Q 70 276 54 286 M 98 272 Q 91 275 88 281",0,4)
 // Elbow and curled fingers
 path("M 41 310 Q 29 349 53 380 Q 65 399 106 400 L 118 361 Q 91 352 84 320 Q 65 315 41 310 Z",gold,6)
 path("M 53 333 Q 58 361 86 372",0,5,0xffe48a)
 path("M 102 353 Q 120 349 145 363 L 165 375 Q 176 386 154 389 Q 166 403 143 400 Q 144 410 121 405 L 89 392 Q 72 370 102 353 Z",gold,5)
 path("M 153 389 135 381 M 143 400 128 392 M 93 366 Q 106 354 125 370",0,4)
 // Red comb
 path("M 166 138 Q 148 115 132 99 C 108 67 137 66 154 81 C 146 45 176 55 181 78 C 185 44 212 53 206 86 C 239 53 251 91 195 135 Z",scarlet,6)
 path("M 154 90 Q 168 110 185 110 Q 206 112 219 94 L 199 136 169 128 Z",red)
 path("M 164 73 169 83 M 192 68 193 82",0,5,0xff8561)
 // Neck and cheek plume
 path("M 125 154 C 125 111 163 94 196 108 C 224 112 238 145 233 181 Q 231 204 245 226 L 232 225 242 240 223 240 220 264 154 273 Q 163 236 142 214 L 116 180 Z",ivory,6)
 path("M 222 132 Q 272 149 240 160 Q 266 183 237 181 L 244 202 223 190 Q 236 170 222 132 Z",ivory,5)
 path("M 217 186 Q 208 222 162 216 L 166 252 215 249 230 241 222 216 236 221 Z",shade)
 // Wattles
 path("M 142 187 C 134 211 123 238 144 241 Q 156 241 157 220 C 177 247 197 228 169 191 Z",scarlet,5)
 // Eye and brow
 oval(160,151,23,31,ivory,3)
 oval(flip ? 158:151,159,10,17,dark);circle(flip ? 154:148,151,4,ivory)
 if flip {path("M 136 118 Q 166 109 183 133 Q 157 119 136 124 Z",dark,3)}
 else {path("M 135 127 Q 160 95 182 119 Q 158 109 135 127 Z",dark,3)}
 path("M 201 147 Q 215 142 213 158 Q 211 173 197 175",0,4)
 // Bill and smile
 path("M 88 188 Q 146 158 190 177 Q 176 213 132 209 Q 111 206 88 188 Z",gold,5)
 path("M 99 187 Q 165 172 192 169 Q 186 192 148 201 Q 126 194 99 187 Z",dark,3)
 path("M 122 193 Q 146 187 156 198 Q 139 205 122 193",0xf5563e)
 path("M 78 190 Q 91 158 120 154 Q 139 152 159 176 L 185 174 Q 179 186 143 186 Q 104 182 78 190 Z",gold,5)
 path("M 99 173 Q 117 159 130 165",0,5,0xffe890)
 oval(129,168,4,2.8,dark)
 path("M 180 165 Q 195 164 196 181",0,5)
 // Woven scarf
 path("M 149 242 Q 187 260 232 223 L 259 258 223 357 201 298 95 286 Z",scarlet,6)
 path("M 142 251 Q 191 269 236 234 L 242 245 Q 181 284 130 262 Z",0x149160,3)
 path("M 116 272 Q 166 291 246 248 L 243 266 Q 168 301 104 281 Z",0x099ece,3)
 path("M 217 292 247 267 236 297 218 314 Z",gold,3)
 path("M 227 314 238 301 228 334 Z",0x00987a,2)
 path("M 113 282 120 296 129 285 135 298 144 288 153 299 161 289 174 298 181 287 191 294 198 283",0,4,dark)
 c.restoreGState()
}
func badge(_ x:F,_ y:F,_ scale:F){
 c.saveGState();c.translateBy(x:x-256*scale,y:y-256*scale);c.scaleBy(x:scale,y:scale)
 circle(256,256,249,dark);circle(256,256,238,0x23b2df)
 c.addEllipse(in:CGRect(x:18,y:18,width:476,height:476));c.clip()
 gradient(18,18,476,476,0x1099d9,0x41cde4)
 rooster(false);rooster(true)
 c.restoreGState()
}
rect(0,0,2048,1024,sun); badge(1024,256,0.924);badge(256,768,1)
// Faceted, hand-cut sign lettering
let glyph:[Character:String]=[
"L":"M 0 1 20 0 18 77 47 74 46 99 2 98 Z",
"O":"M 1 21 13 3 39 0 54 14 56 77 42 97 16 100 2 85 Z M 20 27 26 21 35 25 36 71 30 78 21 75 Z",
"S":"M 0 43 1 19 13 2 39 0 52 15 50 32 33 34 32 23 21 22 19 33 50 55 53 80 40 98 14 100 0 85 2 68 19 66 21 77 32 77 33 66 Z",
"P":"M 1 4 40 0 54 14 53 51 39 65 21 66 21 99 3 100 Z M 20 24 30 21 35 25 35 40 30 46 20 46 Z",
"H":"M 0 3 20 0 20 40 35 39 36 1 55 3 55 98 35 100 36 60 20 61 22 97 2 100 Z",
"E":"M 2 4 49 0 51 22 21 23 21 41 45 38 46 59 21 60 21 79 51 76 50 98 2 100 Z",
"R":"M 0 2 39 0 53 13 52 46 39 55 57 95 35 100 21 62 22 98 2 99 Z M 20 22 31 21 35 26 34 37 29 42 20 43 Z",
"M":"M 2 1 22 0 34 37 47 2 66 4 68 99 49 97 47 50 33 79 19 50 21 100 0 97 Z",
"A":"M 15 2 40 0 59 98 39 100 36 81 22 82 20 99 0 98 Z M 24 62 34 62 28 30 Z",
"N":"M 0 4 20 0 38 49 37 4 55 2 57 96 39 100 19 51 20 98 1 100 Z"]
func word(_ s:String,_ x:F,_ width:F) {
 let count=s.count
 let widths=s.map({k->F in switch k {case "L":return 46;case "M":return 68;case " ":return 23;case "A":return 59;case "E","S":return 52;default:return 56}})
 let sx=width/(widths.reduce(0,+)+F(count-1)*11)
 for (y,d,t) in [(9.0,2.5,0x9b2a18),(0.0,0.0,0xb01326)]{
   var start:F=0
   for (j,k) in s.enumerated(){
    if let p=glyph[k]{
      let h:F=[175,188,174,180,186,169,181,175][j%8]
      c.saveGState()
      c.translateBy(x:x+start*sx+d,y:251-h/2+y)
      c.rotate(by:[-0.024,0.019,-0.018,-0.03,0.015,0.011,-0.013,0.022][j%8])
      c.scaleBy(x:sx,y:h/100)
      path(p,t,1.75,0x85212b)
      c.restoreGState()
    }
    start+=widths[j]+11
   }
 }
}
word("LOS POLLOS",42,708);word("HERMANOS",1298,706)
let bold="AvenirNextCondensed-Heavy"
func cell(_ k:Int,_ bg:Int,_ draw:()->Void){
 c.saveGState();c.translateBy(x:F(k*512),y:512);c.clip(to:CGRect(x:0,y:0,width:512,height:512))
 rect(0,0,512,512,bg)
 draw();c.restoreGState()
}
cell(2,red){
 rect(8,8,496,240,cream,20);rect(16,16,480,224,red,13)
 text("DRIVE",bold,38,38,259,80,cream,4)
 text("THRU",bold,38,138,259,80,cream,4)
 path("M 330 95 385 95 385 44 478 128 385 212 385 161 330 161 Z",sun)
 rect(0,256,512,256,navy)
 rect(9,265,494,238,cream,18);rect(15,271,482,226,navy,14)
 text("OPEN",bold,54,288,404,118,sun,7)
 text("10 AM  —  11 PM",bold,65,429,382,45,cream,4)
}
func sunburst(_ x:F,_ y:F,_ color:Int){
 for i in 0..<22{
   let a=F(i)*F.pi/11
   polygon([(x,y),(x+800*cos(a),y+800*sin(a)),(x+800*cos(a+0.134),y+800*sin(a+0.134))],color)
 }
}
func price(_ x:F,_ y:F,_ dollars:String,_ cents:String){
 c.saveGState();c.translateBy(x:x,y:y);c.rotate(by:-0.13)
 circle(1,7,86,0x752020);circle(0,0,86,cream);circle(0,0,80,red)
 text("$",bold,-62,-34,23,50,sun)
 text(dollars,bold,-32,-45,59,92,ivory)
 text(cents,bold,30,-39,37,41,cream)
 rect(31,9,35,7,sun,2)
 c.restoreGState()
}
func leg(_ x:F,_ y:F,_ r:F,_ s:F){
 c.saveGState();c.translateBy(x:x,y:y);c.rotate(by:r);c.scaleBy(x:s,y:s)
 let border=0x73331a
 path("M -10 81 -10 16 Q -35 -9 -19 -17 Q -9 -26 0 -15 Q 18 -31 24 -12 Q 28 3 9 12 L 10 81 Z",cream,5,border)
 path("M -26 53 Q -15 27 5 37 Q 25 26 29 55 L 54 88 Q 76 97 69 114 Q 83 139 72 159 Q 75 175 52 183 Q 30 207 10 196 Q -7 212 -31 197 Q -60 199 -63 175 Q -86 160 -71 137 Q -88 113 -61 95 L -51 83 Z",0xe8791a,6,border)
 path("M -53 99 -27 59 Q 3 22 23 54 L 58 104 Q 67 117 48 110 Q 24 93 17 123 Q 10 143 -11 143 Q -33 127 -43 152 Q -51 165 -63 157 L -65 126 Z",0xffaa24)
 path("M -57 121 Q -65 106 -47 99 L -35 77 -11 65 -23 92 -38 103 Z",0xffdf65)
 for (u,v) in [(-48,144),(-58,113),(-19,105),(12,81),(21,156),(-21,168),(42,108),(4,125),(42,143),(-6,55)]{
  let x=F(u),y=F(v)
  pathCrumb(x,y)
 }
 c.restoreGState()
}
func pathCrumb(_ x:F,_ y:F){
 line(x,y,x+8,y-6,8,0xbf5218);line(x-9,y-11,x-6,y-14,6,0xffdf68)
}
cell(1,0xffad18){
 sunburst(234,312,sun)
 rect(0,0,512,18,red)
 text("FRIED CHICKEN",bold,27,42,459,76,0xa0181c,3)
 oval(214,412,159,20,amber)
 c.saveGState();c.clip(to:CGRect(x:0,y:134,width:512,height:178))
 leg(104,193,-0.27,0.92);leg(210,162,0.04,0.97);leg(313,186,0.23,0.94)
 c.restoreGState()
 path("M 55 278 Q 215 316 365 278 L 330 408 Q 215 443 89 408 Z",cream,6,0x852124)
 path("M 62 293 Q 228 326 359 292 L 351 320 Q 197 349 69 318 Z M 84 381 Q 212 407 333 381 L 329 403 Q 224 437 91 405 Z",scarlet)
 badge(210,358,0.26)
 price(412,234,"6","99")
 rect(0,446,512,66,red)
 text("3 PIECE COMBO",bold,69,458,374,42,cream,10)
}
cell(3,0x0d8ba9){
 sunburst(245,291,0x0c96b2)
 rect(0,0,512,18,sun)
 text("FRIES + SODA",bold,36,42,440,76,cream,2)
 oval(269,408,184,19,0x0f6882)
 c.saveGState();c.translateBy(x:16,y:-7)
 line(343,220,371,151,15,cream);line(371,151,409,140,15,cream)
 line(341,215,370,152,4,scarlet);line(370,152,409,140,4,scarlet)
 path("M 249 212 422 212 397 399 Q 339 423 273 399 Z",scarlet,5,navy)
 path("M 268 350 411 259 408 293 272 385 Z",sun)
 path("M 259 188 410 188 425 205 425 220 244 220 244 205 Z",cream,5,navy)
 rect(257,201,156,5,0xe2c591)
 badge(338,301,0.214)
 c.restoreGState()
 for i in 0..<11{
   let k=F(i)-5
   c.saveGState();c.translateBy(x:161+10*k,y:337);c.rotate(by:0.057*k+0.14*sin(k*6.94))
   let h=F(119+(i*71)%68)
   rect(-14,-h,29,h,0xb54c13,4);rect(-11,4-h,22,h-7,0xffb721,3);rect(-10,4-h,7,h-7,0xffed90,2)
   c.restoreGState()
 }
 path("M 45 254 Q 69 246 84 261 Q 143 313 226 260 Q 247 246 264 254 L 232 404 Q 166 426 77 404 Z",scarlet,5,0x8c1f20)
 path("M 49 267 Q 163 337 259 266 L 254 282 Q 161 353 54 285 Z M 79 384 Q 155 407 234 384 L 230 399 Q 152 423 80 399 Z",sun)
 text("POLLOS",bold,93,317,126,56,cream,1)
 price(265,217,"2","99")
 rect(0,446,512,66,navy)
 text("ADD A SIDE",bold,84,458,344,42,sun,12)
}
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:"work/PollosArt.png") as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,c.makeImage()!,nil)
precondition(CGImageDestinationFinalize(dest))
