"""Build the self-contained /personal mockup.

Run:  python3 -I .scratch/personal/build-mockup.py
Reads  mockup.template.html, inlines every image/font as a data: URL, writes mockup.html.
Every asset is optional-checked up front so a missing file fails loudly with its path.
"""
from pathlib import Path
import base64, json, subprocess, sys

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
HH = Path('/Users/msv/Downloads/hhhh')
PF = Path('/Users/msv/Desktop/stuff/prehog files')
AUTHED = REPO / 'src/routes/_authed'
FONTS = Path('/tmp/personal-check/node_modules/@fontsource-variable')

def hoglito(n):
    """Hoglitos ZIPs hold one PNG each; extract on demand (no shell, no cwd tricks)."""
    import zipfile
    name = 'Hoglitos.zip' if n == 1 else f'Hoglitos {n}.zip'
    z = zipfile.ZipFile(HH / name)
    png = [m for m in z.namelist() if m.endswith('.png')][0]
    return z.read(png)

# key: (source, magick args).  source = Path | bytes-callable
IMG = {
    # repo textures + sprites (same files /tour and the player use)
    'wall':   (AUTHED / 'tour/-assets/Plaster_08-256x256.png', None),
    'wood':   (AUTHED / 'tour/-assets/Wood_13-256x256.png', None),
    'dirt':   (AUTHED / 'tour/-assets/Dirt_05-128x128.png', None),
    'plank':  (AUTHED / 'tour/-assets/Wood_07-256x256.png', None),
    'beam':   (AUTHED / 'application/-assets/pilar.png', None),
    'shadow': (AUTHED / 'tour/-assets/shadow.png', ['-resize', '360x']),
    'evo':    (AUTHED / 'tour/-assets/evolution.png', ['-resize', '1800x']),
    'walk':   (AUTHED / '-assets/skin_default_walk.png', None),
    'idle':   (AUTHED / '-assets/skin_default_idle.png', None),
    'jump':   (AUTHED / '-assets/skin_default_jump.png', None),
    'dwalk':  (AUTHED / '-assets/skin_dyno_walk.png', None),
    'didle':  (AUTHED / '-assets/skin_dyno_idle.png', None),
    'djump':  (AUTHED / '-assets/skin_dyno_jump.png', None),
    # user-supplied PostHog art
    'tv':     (HH / 'Group 144795.png', ['-resize', '900x']),
    **{f'tape{i}': (HH / f'Group {n}.png', ['-trim', '-resize', '420x'])
       for i, n in enumerate([144802, 144804, 144805, 144806, 144807])},
    'swing':  (HH / 'Group 144809.png', ['-resize', '620x']),
    'holds':  (HH / 'Group 8956.png', ['-crop', '640x1055+0+0', '+repage', '-resize', '320x']),
    'belayer':(HH / 'on-belay.png', ['-resize', '300x']),
    'roper':  (HH / 'belay-on.png', ['-resize', '160x']),
    'car':    (HH / 'Layer_group.png', ['-resize', '620x']),
    'reader': (HH / 'Layer_group 2.png', ['-resize', '300x']),
    'bookhead': (HH / 'Layer_group 3.png', ['-resize', '240x']),
    'conspiracy': (HH / 'Group.png', ['-resize', '440x']),
    'teacher':  (lambda: hoglito(8), ['-trim', '-resize', '560x']),
    'scientist':(lambda: hoglito(3), ['-trim', '-resize', '460x']),
    'popcorn':  (lambda: hoglito(2), ['-trim', '-resize', '440x']),
    'hoops':    (lambda: hoglito(7), ['-trim', '-resize', '460x']),
    'rocket':   (lambda: hoglito(6), ['-trim', '-resize', '420x']),
    'cactus':   (lambda: hoglito(1), ['-trim', '-resize', '420x']),
}

missing = [str(s) for s, _ in IMG.values() if isinstance(s, Path) and not s.exists()]
if missing:
    sys.exit('missing assets:\n  ' + '\n  '.join(missing))

assets = {}
for key, (src, args) in IMG.items():
    data = src() if callable(src) else src.read_bytes()
    if args is None and isinstance(src, Path) and src.stat().st_size < 160_000:
        assets[key] = 'data:image/png;base64,' + base64.b64encode(data).decode()
        continue
    out = subprocess.check_output(['magick', '-', *(args or []), '-quality', '86', 'webp:-'], input=data)
    assets[key] = 'data:image/webp;base64,' + base64.b64encode(out).decode()

fonts = ''
for fam, file in [('Grandstander', 'grandstander/files/grandstander-latin-wght-normal.woff2'),
                  ('Space Grotesk', 'space-grotesk/files/space-grotesk-latin-ext-wght-normal.woff2')]:
    p = FONTS / file
    if p.exists():
        b = base64.b64encode(p.read_bytes()).decode()
        fonts += f"@font-face{{font-family:'{fam}';src:url(data:font/woff2;base64,{b}) format('woff2');font-weight:300 900;font-display:block}}\n"
    else:
        print('warn: font missing, falls back to system:', p)

tpl = (ROOT / 'mockup.template.html').read_text()
for marker in ('/*FONTS*/', '"__ASSETS__"'):
    if tpl.count(marker) != 1:
        sys.exit(f'template must contain {marker} exactly once')
html = tpl.replace('/*FONTS*/', fonts).replace('"__ASSETS__"', json.dumps(assets))
(ROOT / 'mockup.html').write_text(html)
print(f'mockup.html {len(html)/1e6:.2f} MB, {len(assets)} images')
