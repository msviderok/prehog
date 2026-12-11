import base64, pathlib
here = pathlib.Path(__file__).parent
root = here.parent.parent
main = root / 'src/routes/_authed/main/-assets'
shared = root / 'src/routes/_authed/-assets'
names = {'main_v2': main, 'skin_default_idle': shared, 'skin_default_walk': shared, 'skin_default_jump': shared, 'fire_effect': shared}
img = {n: 'data:image/png;base64,' + base64.b64encode((d / f'{n}.png').read_bytes()).decode() for n, d in names.items()}
t = (here / 'mockup.template.html').read_text()
import json
t = t.replace('/*__IMG__*/null', json.dumps(img))
(here / 'mockup.html').write_text(t)
print('ok', len(t))
