"""python3 sheet.py d|m : crops both walls of every variant into one sheet."""
import sys
from PIL import Image, ImageDraw, ImageFont
k=sys.argv[1]; base='/Users/msv/codeforfun/prehog/.scratch/marker-and-wardrobe-signs/verification/'
ids=['blade','arrow','tag','banner','lightbox']
crop={'d':{'w1':(640,215,1040,725),'w2':(590,215,990,725)},'m':{'w1':None,'w2':None}}[k]
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',30)
rows=[]
for side in ('w1','w2'):
  for word in ('Wardrobe','Closet'):
    ims=[Image.open(f'{base}shots/{k}-{i}-{side}-{word}.png').convert('RGB') for i in ids]
    c=crop[side]; ims=[im.crop(c) if c else im.crop((0,0,780,910)).resize((390,455)) for im in ims]; rows.append((side,word,ims))
w,h=rows[0][2][0].size; o=Image.new('RGB',(w*5+40,(h+10)*4+50),'white'); d=ImageDraw.Draw(o)
for i,n in enumerate(ids): d.text((i*(w+10)+12,8),f'{i+1} {n}',fill='black',font=font)
for r,(s,wd,ims) in enumerate(rows):
  for i,im in enumerate(ims): o.paste(im,(i*(w+10),50+r*(h+10)))
o.save(f'{base}sheet-{"desktop" if k=="d" else "phone-390"}.png'); print(o.size)
