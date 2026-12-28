"""Shows every material as a little iso block with a wall, like in the game -> look/tiles.png"""
import json,sys
from PIL import Image
import math
sets=sys.argv[1:] or ["shared","gpu","ram","cpu","motherboard","drive"];blocks=[]
for t in sets:
    im=Image.open(f"../../../assets/sprites/tilesets/tileset_{t}.webp").convert("RGB");names=json.load(open(f"../../../assets/sprites/tilesets/tileset_{t}.json"))["materials"]
    for r,n in enumerate(names):
        T=lambda i:im.crop((i*32,r*32,i*32+32,r*32+32))
        out=Image.new("RGB",(260,250),(30,30,50));px=out.load();Tn=[T(i) for i in range(8)]
        for sy in range(250):
            for sx in range(260):
                X=(sx-130+.5)/64;Y=(sy-6+.5)/32  # top: x-y = X*2.. for 2 cells
                a=(X*2+Y*2)/2;b=(Y*2-X*2)/2
                if 0<=a<4 and 0<=b<4: px[sx,sy]=Tn[(int(a)%2)+(int(b)%2)*2].getpixel((int(a%1*32),int(b%1*32)));continue
                # left wall (b=4), right wall (a=4)
                for right in (0,1):
                    q=(a,b)
                    if right: # plane a=4: b = 4 - X*2
                        c=4-X*2; z=(Y*2-(4+c))/2*32/40*1.0
                    else: c=4+X*2; z=(Y*2-(4+c))/2*32/40
                    if 0<=c<4 and 0<=z<2.0 and (right==(X>0)):
                        cc=(3.999-c) if right else c
                        tile=Tn[6+int(cc)%2] if z<1 else Tn[4+int(cc)%2]
                        p=tile.getpixel((int(cc%1*32),int(z%1*32)));f=.62 if right else .82
                        px[sx,sy]=tuple(int(v*f) for v in p)
        blocks.append((n,out))
c=6;W=Image.new("RGB",(260*c,250*-(-len(blocks)//c)))
for k,(n,o) in enumerate(blocks): W.paste(o,(k%c*260,k//c*250))
W.save("look/tiles.png");print([n for n,_ in blocks])
