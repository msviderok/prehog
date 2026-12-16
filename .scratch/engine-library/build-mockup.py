from pathlib import Path
from base64 import b64encode
import json
d=Path(__file__).resolve().parent
r=d.parents[1]
def uri(f,t='image/png'):return 'data:'+t+';base64,'+b64encode(f.read_bytes()).decode()
import xml.etree.ElementTree as ET
textures=[]
for f in (Path.home()/'Library/Application Support/Prehog/itch').glob('*/catalog.json'):
 c=json.loads(f.read_text())
 if c['title']=='Tiny Texture Pack 2':
  for x in c['images']:
   a=f.parent/'files'/x['file']
   textures.append([a.stem.split('-')[0],uri(a)])
packs=[[i.findtext('plainTitle'),i.findtext('link')] for i in ET.parse(d/'feed.xml').findall('./channel/item') if i.findtext('price')=='$0.00']
print(len(textures),len(packs))
(d/'mockup.html').write_text((d/'mockup.template.html').read_text().replace('THEME',(r/'engine/src/styles/theme.css').read_text()).replace('FONTURL',uri(r/'engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2','font/woff2')).replace('SCENE',uri(d.parent/'engine-motion/hall.png')).replace('ASSETS',json.dumps([textures,packs]).replace('<',r'\u003c')))
