from pathlib import Path
from base64 import b64encode
import json
d=Path(__file__).resolve().parent
r=d.parents[1]
def uri(f,t='image/png'):return 'data:'+t+';base64,'+b64encode(f.read_bytes()).decode()
packs=[]
for f in (Path.home()/'Library/Application Support/Prehog/itch').glob('*/credits.json'):
 c=json.loads(f.read_text())
 files=[x['file'] for x in json.loads((f.parent/'catalog.json').read_text())['images'] if x['width']==x['height'] and x['width']%64==0]
 packs.append(dict(**{k:c[k] for k in ['title','creator','source','licenseEvidence']},images=[[Path(x).name,uri(f.parent/'files'/x)] for x in files[:2]]))
packs.sort(key=lambda p:p['title']!='Tiny Texture Pack 2')
(d/'mockup.html').write_text((d/'mockup.template.html').read_text().replace('THEME',(r/'engine/src/styles/theme.css').read_text()).replace('FONTURL',uri(r/'engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2','font/woff2')).replace('SCENE',uri(d.parent/'engine-motion/hall.png')).replace('ASSETS',json.dumps(packs).replace('<',r'\u003c')))
