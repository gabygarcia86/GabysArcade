"""All models of some sheets at game size, on one picture: python sheet_view.py folder/id ... -> look/sheets.png"""
import json,sys
from PIL import Image
B="../../../assets/sprites/";cells=[]
for a in sys.argv[1:]:
    j=json.load(open(B+a+".json"));im=Image.open(B+a.split("/")[0]+"/"+j["sheet"]).convert("RGBA")
    for n,m in j["models"].items():
        an=list(m["anims"].values())[0];f=an["dirs"][0][len(an["dirs"][0])//2 if a.endswith("effects") else 0];x,y,w,h=j["frames"][f][:4];cells.append(im.crop((x,y,x+w,y+h)))
W=780;x=y=4;rh=0;out=Image.new("RGBA",(W,2000),(60,66,100,255))
for c in cells:
    if x+c.width+4>W: x=4;y+=rh+4;rh=0
    out.alpha_composite(c,(x,y));x+=c.width+4;rh=max(rh,c.height)
out.crop((0,0,W,y+rh+4)).resize((W*2,(y+rh+4)*2),0).save("look/sheets.png")
