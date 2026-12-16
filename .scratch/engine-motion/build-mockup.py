from pathlib import Path
from base64 import b64encode
import json
d=Path(__file__).resolve().parent
r=d.parents[1]
def uri(f,t='image/png'):return 'data:'+t+';base64,'+b64encode(f.read_bytes()).decode()
textures=[[f.stem.split('-')[0],uri(f)] for f in sorted((r/'src/routes/_authed/tour/-assets').glob('*-128x128.png'))]
(d/'mockup.html').write_text((d/'mockup.template.html').read_text().replace('THEME',(r/'engine/src/styles/theme.css').read_text()).replace('FONTURL',uri(r/'engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2','font/woff2')).replace('SCENE',uri(d/'hall.png')).replace('ASSETS',json.dumps(textures)))
