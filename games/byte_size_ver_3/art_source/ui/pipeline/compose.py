"""
Puts the logo together from render.mjs's pictures and makes the files the game loads:
  python art_source/ui/pipeline/compose.py path/to/Fredoka.ttf       (needs Pillow; the font is on Google Fonts)
Writes assets/ui/logo.webp and splash.webp, and the full-size art_source/ui/logo_full.png and splash_full.png.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import os,re,sys
HERE=os.path.dirname(os.path.abspath(__file__));S=os.path.join(HERE,'work','');F=sys.argv[1];os.chdir(os.path.join(HERE,'..','..','..'))
b=Image.open(S+'logoB.png').convert('RGB');w=Image.open(S+'logoW.png').convert('RGB')
a=ImageChops.invert(ImageChops.subtract(w,b).convert('L'));box=a.getbbox();b=b.crop(box);a=a.crop(box)
pb=b.load();pa=a.load();im=Image.new('RGBA',b.size);pi=im.load()
for y in range(b.height):
    for x in range(b.width):
        k=pa[x,y]
        if k:pi[x,y]=tuple(min(255,v*255//k) for v in pb[x,y])+(k,)
W=im.width+60;H=im.height+240;al=Image.new('L',(W,H),0);al.paste(a,(30,30))
f=ImageFont.truetype(F,112);f.set_variation_by_axes([700 if x['name'] in (b'Weight','Weight') else 100 for x in f.get_variation_axes()])
t='THE GRAND FINALE';sp=14;d=ImageDraw.Draw(al);wd=sum(f.getlength(c)+sp for c in t)-sp;x=(W-wd)/2;y=im.height+56;xs=[]
for c in t:xs.append(x);d.text((x,y),c,font=f,fill=255);x+=f.getlength(c)+sp
o=Image.new('RGBA',(W,H),(0,0,0,0));o.paste((8,16,46,255),(0,0),al.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(2)))
o2=Image.new('RGBA',(W,H),(0,0,0,0));o2.paste(im,(30,30));o=Image.alpha_composite(o,o2)
tm=Image.new('L',(W,H),0);d=ImageDraw.Draw(tm)
for c,x in zip(t,xs):d.text((x,y),c,font=f,fill=255)
g=Image.new('RGBA',(W,H));d=ImageDraw.Draw(g)
for yy in range(H):
    k=min(1,max(0,(yy-y-25)/90));d.line([(0,yy),(W,yy)],fill=(255,int(240-90*k),int(170-120*k),255))
g.putalpha(tm);o=Image.alpha_composite(o,g)
os.makedirs('assets/ui',exist_ok=True);os.makedirs('art_source/ui',exist_ok=True)
r=o.resize((960,round(H*960/W)),Image.LANCZOS);r.save('assets/ui/logo.webp',quality=86,method=6)
A=Image.open(S+'art.png').convert('RGB');A.resize((1600,900),Image.LANCZOS).save('assets/ui/splash.webp',quality=78,method=6)
o.save('art_source/ui/logo_full.png',optimize=True);A.save('art_source/ui/splash_full.png',optimize=True)
s=open('index.html',encoding='utf8').read();s=re.sub(r'width="960" height="\d*"',f'width="960" height="{r.height}"',s);open('index.html','w',encoding='utf8',newline='\n').write(s)
print(r.size,os.path.getsize('assets/ui/logo.webp'),os.path.getsize('assets/ui/splash.webp'))
