import base64, json, pathlib, sys
here = pathlib.Path(__file__).parent
root = here.parent.parent
data = json.loads((root/'src/routes/_authed/tour/-stageOneContent.json').read_text())
img = base64.b64encode((root/'src/routes/_authed/tour/-assets/stage1.png').read_bytes()).decode()
t = (here/'mockup.template.html').read_text()
t = t.replace('/*__DATA__*/null', json.dumps(data, ensure_ascii=False)).replace('/*__IMG__*/', 'data:image/png;base64,'+img)
(here/'mockup.html').write_text(t)
print('ok', len(t))
