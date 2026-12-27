"""python3 -I build.py : template + app pictures + fonts = mockup.html"""
import base64, pathlib, re
h = pathlib.Path(__file__).resolve().parent
d = lambda m, p: f'data:{m};base64,{base64.b64encode(p.read_bytes()).decode()}'
html = (h / 'mockup.template.html').read_text()
for p in (h / 'assets').glob('*.webp'):
    html = html.replace(f'[[{p.stem}]]', d('image/webp', p))
f = h.parent / 'phone/assets'
html = html.replace('[[grandstander]]', d('font/woff2', f / 'grandstander.woff2')).replace('[[grotesk]]', d('font/woff2', f / 'spacegrotesk.woff2'))
left = re.findall(r'\[\[[a-z]+\]\]', html)
assert not left, left
(h / 'mockup.html').write_text(html)
print(len(html))
