import base64, json, pathlib
here = pathlib.Path(__file__).parent
root = here.parent.parent
app = root / 'src/routes/_authed/application/-assets'
shared = root / 'src/routes/_authed/-assets'
names = {
    'bg_town': app, 'c_asset_wide': app, 'hog_donotcross': app, 'hog_drill': app,
    'hog_noting': app, 'hog_truck': app, 'BG': app, 'pilar': app, 'c_asset_normal': app,
    'c_asset_ladder': app, 'boxes': app, 'truck_wheel': app, 'skin_default_idle': shared, 'skin_default_walk': shared,
}
img = {n: 'data:image/png;base64,' + base64.b64encode((d / f'{n}.png').read_bytes()).decode() for n, d in names.items()}
data = json.loads((here / 'script.json').read_text())
t = (here / 'mockup.template.html').read_text()
t = t.replace('/*__DATA__*/null', json.dumps(data, ensure_ascii=False)).replace('/*__IMG__*/null', json.dumps(img))
(here / 'mockup.html').write_text(t)
print('ok', len(t))
