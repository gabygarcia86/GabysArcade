"""One picture of many previews: python contact.py out.png name name ... (from look/)"""
import sys
from PIL import Image
ims=[Image.open(f"look/{n}.png").convert("RGB") for n in sys.argv[2:]]
w=max(i.width for i in ims);h=max(i.height for i in ims);c=int(__import__("os").environ.get("C","2"));out=Image.new("RGB",(w*c,h*-(-len(ims)//c)))
for k,i in enumerate(ims): out.paste(i,((k%c)*w,(k//c)*h))
out.save(f"look/{sys.argv[1]}")
