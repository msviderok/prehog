from PIL import Image
B='/Users/msv/codeforfun/prehog/.scratch/marker-and-wardrobe-signs/verification/'
ids=['blade','arrow','tag','banner','lightbox']
o=Image.new('RGB',(5*380+40,2*510+10),'white')
for r,(s,c) in enumerate([('w1',(850,200,1230,710)),('w2',(735,200,1115,710))]):
  for i,n in enumerate(ids): o.paste(Image.open(f'{B}shots/lit-d-{s}-{n}.png').convert('RGB').crop(c),(i*390,r*520))
o.save(B+'sheet-lit.png')
