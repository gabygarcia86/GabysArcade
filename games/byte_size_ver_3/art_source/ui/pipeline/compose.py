"""
Puts the logo together from render.mjs's pictures and makes the files the game loads:
  python art_source/ui/pipeline/compose.py       (needs Pillow)
Writes assets/ui/logo.webp and splash.webp, and the full-size art_source/ui/logo_full.png and splash_full.png.
"""
from PIL import Image, ImageFilter, ImageChops
import os,re
HERE=os.path.dirname(os.path.abspath(__file__));S=os.path.join(HERE,'work','');os.chdir(os.path.join(HERE,'..','..','..'))
b=Image.open(S+'logoB.png').convert('RGB');w=Image.open(S+'logoW.png').convert('RGB')
a=ImageChops.invert(ImageChops.subtract(w,b).convert('L'));box=a.getbbox();b=b.crop(box);a=a.crop(box)
pb=b.load();pa=a.load();im=Image.new('RGBA',b.size);pi=im.load()
for y in range(b.height):
    for x in range(b.width):
        k=pa[x,y]
        if k:pi[x,y]=tuple(min(255,v*255//k) for v in pb[x,y])+(k,)
M=44;W=im.width+M*2;H=im.height+M*2;al=Image.new('L',(W,H),0);al.paste(a,(M,M))
# Behind the letters: a soft glow, a bright line, and a dark outline that joins them into one shape
grow=lambda n,s:al.filter(ImageFilter.MaxFilter(n)).filter(ImageFilter.GaussianBlur(s)).point(lambda v:min(255,int(max(0,v-70)*2.6))) if n else al
top,low=(70,225,255),(255,150,60);ramp=Image.new('RGBA',(W,H))
for y in range(H):
    k=min(1,max(0,(y/H-.52)/.04));ramp.paste(tuple(int(p+(q-p)*k) for p,q in zip(top,low))+(255,),(0,y,W,y+1))
o=Image.new('RGBA',(W,H),(0,0,0,0));g=ramp.copy();g.putalpha(al.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(13)).point(lambda v:int(v*.5)));o=Image.alpha_composite(o,g)
g=ramp.copy();g.putalpha(grow(25,2));o=Image.alpha_composite(o,g)
g=Image.new('RGBA',(W,H),(7,12,42,255));g.putalpha(grow(17,2));o=Image.alpha_composite(o,g)
o2=Image.new('RGBA',(W,H),(0,0,0,0));o2.paste(im,(M,M));o=Image.alpha_composite(o,o2)
os.makedirs('assets/ui',exist_ok=True);os.makedirs('art_source/ui',exist_ok=True)
r=o.resize((960,round(H*960/W)),Image.LANCZOS);r.save('assets/ui/logo.webp',quality=86,method=6)
o.save('art_source/ui/logo_full.png',optimize=True)
if os.path.exists(S+'art.png'): # not there after "render.mjs logo"
    A=Image.open(S+'art.png').convert('RGB');A.resize((1600,900),Image.LANCZOS).save('assets/ui/splash.webp',quality=78,method=6);A.save('art_source/ui/splash_full.png',optimize=True)
s=open('index.html',encoding='utf8').read();s=re.sub(r'width="960" height="\d*"',f'width="960" height="{r.height}"',s);open('index.html','w',encoding='utf8',newline='\n').write(s)
s=open('src/ui/screens.js',encoding='utf8',newline='').read();s=re.sub(r'(logo\.webp"[^>]*width="960" height=)"\d*"',rf'\1"{r.height}"',s);open('src/ui/screens.js','w',encoding='utf8',newline='').write(s)
print(r.size,os.path.getsize('assets/ui/logo.webp'),os.path.getsize('assets/ui/splash.webp'))
