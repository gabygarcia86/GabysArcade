"""Shows animations at game size x3: python strip.py <sheet json> <model> anim:dir anim:dir ... -> look/strip.png"""
import json,sys,os
from PIL import Image
j=json.load(open(sys.argv[1]));im=Image.open(os.path.join(os.path.dirname(sys.argv[1]),j["sheet"])).convert("RGBA")
rows=[a.split(":") for a in sys.argv[3:]];m=j["models"][sys.argv[2]]["anims"];rows=rows or [(a,str(d)) for a in m for d in range(len(m[a]["dirs"]))]
S=int(os.environ.get("S","3"));cw=int(os.environ.get("W","76"));ch=int(os.environ.get("H","72"));n=max(len(m[a]["dirs"][0]) for a,_ in rows)
out=Image.new("RGBA",(cw*n,ch*len(rows)),(52,58,92,255))
for r,(a,d) in enumerate(rows):
  for c,f in enumerate(m[a]["dirs"][int(d)]):
    x,y,w,h,ox,oy=j["frames"][f];out.alpha_composite(im.crop((x,y,x+w,y+h)),(max(0,int(c*cw+cw/2+ox)),max(0,int(r*ch+ch-14+oy))))
os.makedirs("look",exist_ok=True);out.resize((out.width*S,out.height*S),0).save("look/strip.png")
