from pathlib import Path
from base64 import b64encode
import json
d=Path(__file__).resolve().parent
r=d.parents[1]
def uri(f,t='image/png'):return 'data:'+t+';base64,'+b64encode(f.read_bytes()).decode()
(d/'mockup.html').write_text((d/'mockup.template.html').read_text().replace('THEME',(r/'engine/src/styles/theme.css').read_text()).replace('FONTURL',uri(r/'engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2','font/woff2')).replace('SCENE',uri(d.parent/'engine-motion/hall.png')).replace('ASSETS',json.dumps([]).replace('<',r'\u003c')))
