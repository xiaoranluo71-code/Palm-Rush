import glob,os
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
path="outputs/PalmRush-Unity/Assets/"
text="".join(open(p).read() for p in glob.glob(path+"Scripts/*.cs"))
font=TTFont('work/fonts/noto.ttf')
sub=subset.Subsetter()
sub.populate(text=text+"".join(chr(i) for i in range(32,128)))
sub.subset(font)
font=instantiateVariableFont(font,{"wght":670},inplace=True)
font.save(path+'Resources/Chinese.ttf')
print("glyphs",len(font.getBestCmap()))
