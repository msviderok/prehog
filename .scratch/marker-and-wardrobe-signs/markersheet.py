from PIL import Image, ImageDraw, ImageFont
B='/Users/msv/codeforfun/prehog/.scratch/marker-and-wardrobe-signs/verification/'
f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',22)
o=Image.new('RGB',(1890,1500),'white'); d=ImageDraw.Draw(o)
def put(n,c,x,y,s,t):
  im=Image.open(B+n).convert('RGB').crop(c).resize(s); d.text((x+6,y+4),t,fill='black',font=f); o.paste(im,(x,y+34))
put('before-street.png',(440,560,1440,890),0,0,(940,310),'BEFORE idle: open / locked')
put('shots/marker-pair.png',(240,560,1240,890),950,0,(940,310),'AFTER idle: open / locked')
put('shots/marker-near.png',(600,560,1100,890),0,360,(620,409),'Locked, player near')
put('shots/lit-d-exp.png',(470,560,970,890),635,360,(620,409),'Locked, standing on it')
put('shots/lit-d-w1-arrow.png',(470,560,970,890),1270,360,(620,409),'Open, standing on it')
for i,(n,t) in enumerate([('marker-m-pair','Phone idle: open / locked'),('lit-m-exp','Phone, locked, standing on it'),('lit-m-w1-arrow','Phone, open, standing on it')]): put(f'shots/{n}.png',(0,420,780,900),i*635,815,(620,382),t)
o.crop((0,0,1890,1240)).save(B+'sheet-marker.png')
