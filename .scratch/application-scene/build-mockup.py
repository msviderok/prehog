"""Puts mockup.html together: the template, the app's own CSS and maths, and its existing pictures.

Run: python3 -I cuts.py && python3 -I build-mockup.py     (cuts.py only after changing a cut-out)
"""
import base64, io, json, pathlib, re, subprocess
from PIL import Image

here = pathlib.Path(__file__).resolve().parent
root = here.parent.parent
authed = root / 'src/routes/_authed'
ui = root / 'src/components/game-ui'
parts = authed / '-components'
fonts = here.parent / 'phone/assets'


def data(mime, raw):
    return f'data:{mime};base64,{base64.b64encode(raw).decode()}'


def webp(path, **options):
    """Smaller, for this one file only. The app keeps its own pictures."""
    out = io.BytesIO()
    Image.open(path).convert('RGBA').save(out, 'WEBP', method=6, **options)
    return data('image/webp', out.getvalue())


# --- tokens and styles, straight from the app ---
index = (root / 'src/styles/index.css').read_text()
tokens = index[index.index(':root {'):index.index('@theme inline {')]
tokens = re.sub(r'\n\s*--bg-image:.*?;', '', tokens)
theme = index[index.index('@theme inline {'):]
tokens += ':root {\n' + '\n'.join(re.findall(r'^\s*--(?:font|radius|shadow)-[\w-]+:.*?;$', theme, re.M)) + '\n}\n'

APPLY = {
    'absolute': 'position:absolute', 'top-0': 'top:0', 'left-0': 'left:0', 'inset-0': 'inset:0', 'top-1/2': 'top:50%', 'left-1/2': 'left:50%',
    'size-0': 'width:0;height:0', 'origin-center': 'transform-origin:center', 'transform-3d': 'transform-style:preserve-3d', 'pointer-events-none': 'pointer-events:none',
}


def applied(css):
    def expand(match):
        names = match[1].split()
        unknown = [name for name in names if name not in APPLY]
        assert not unknown, f'@apply {unknown}'
        return ';'.join(APPLY[name] for name in names) + ';'
    return re.sub(r'@apply ([^;]+);', expand, css)


def cut(css, start, end):
    """Without a part that is not used in here."""
    a = css.index(start)
    return css[:a] + css[css.index(end, a):]


marker = (root / 'src/styles/marker.component.css').read_text()
marker = cut(marker, '  .marker-floating-action {', '}\n\n/* Compositor-only keyframes')
marker = applied(marker)


def screened(css):
    """The mockup's screen is a box on the page, so the app's questions about the window become questions about that box."""
    css = css.replace("html[data-frame='deck'] &", ".device[data-frame='deck'] &").replace("html[data-frame='deck']", ".device[data-frame='deck']")
    css = css.replace('@media (pointer: coarse) {', '.device[data-touch] & {')
    css = css.replace('@media (max-width: 640px), (max-height: 560px) {', '@container device (max-width: 640px) or (max-height: 560px) {')
    css = re.sub(r'@media ((?:\((?:max|min)-(?:width|height): \d+px\)(?: and )?)+) \{', r'@container device \1 {', css)
    css = css.replace('dvh', 'cqh').replace('100vw', '100cqw')
    return css


encounter = screened((parts / 'encounter-ui/encounter-ui.css').read_text())
assert '.device[data-touch] & {' in encounter
real = '\n'.join([
    marker, encounter, (parts / 'encounter-ui/limelight.css').read_text(),
    screened((parts / 'framing/framing.css').read_text()), screened((ui / 'chrome.css').read_text()), screened((ui / 'deck-controls.css').read_text()),
])
player = (root / 'src/styles/player.css').read_text()
for name in ('hat-idle', 'hat-jump-hog'):
    a = player.index(f'@keyframes {name} {{')
    real += '\n' + player[a:player.index('\n}\n', a) + 3]


# --- maths, straight from the app ---
def without_types(source):
    script = "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>process.stdout.write(require('node:module').stripTypeScriptTypes(s)))"
    out = subprocess.run(['node', '--no-warnings', '-e', script], input=source, capture_output=True, text=True, check=True).stdout
    return re.sub(r'^export ', '', out, flags=re.M)


framing = (parts / 'framing/framing.ts').read_text()
framing = framing[framing.index('/** How much of the street there is to see'):framing.index('const [layout, setLayout]')]
from_app = 'const COMMON_SCENE_HEIGHT = 1080\n' + without_types(framing) + without_types((parts / 'encounter-ui/placeSpeech.ts').read_text())

# --- pictures ---
cuts = json.loads((here / 'cuts.json').read_text())
names = sorted({piece['image'] for piece in cuts.values()} | {'application/BG.png', 'application/bg_town.png'})
images = {name: webp(authed / name.replace('/', '/-assets/'), quality=88) for name in names}
SHEETS = {
    'idle': 'skin_default_idle', 'walk': 'skin_default_walk', 'jump': 'skin_default_jump', 'wave': 'skin_default_wave', 'cheer': 'skin_default_jumps_twice',
    'magnify': 'skin_default_magnifying_glass_mirror', 'fall': 'skin_default_nervous_fall', 'flag': 'default_waving_orange_flag',
}
sheets, css = {}, []
for name, file in SHEETS.items():
    path = authed / f'-assets/{file}.png'
    sheets[name] = {'n': Image.open(path).width // 80}
    css.append(f"[data-sheet='{name}'] {{ background-image: url({webp(path, lossless=True)}); }}")
css.append(f":root {{ --hats: url({webp(authed / '-assets/hats.png', lossless=True)}); }}")
css += [f"[data-img='{name}'] {{ background-image: url({uri}); }}" for name, uri in images.items()]
today = here / 'assets/today.webp'
css.append(f"[data-img='today'] {{ background-image: url({data('image/webp', today.read_bytes())}); }}")


# --- icons ---
def icon(name):
    source = (root / f'node_modules/lucide-solid/dist/source/icons/{name}.jsx').read_text()
    renamed = re.search(r'default as default2 \} from "\./([\w-]+)"', source)
    if renamed:
        return icon(renamed[1])
    node = source[source.index('node: [') + 6:source.index('};')]
    out = ''
    for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]', node, re.S):
        pairs = re.findall(r'"?([\w-]+)"?:\s*"(.*?)"', attrs)
        out += f'<{tag} ' + ' '.join(f'{key}="{value}"' for key, value in pairs if key != 'key') + '/>'
    assert out, name
    return out


icons = {name: icon(name) for name in ('minus', 'plus', 'flip-horizontal-2', 'send-to-back', 'bring-to-front', 'layers-2', 'copy', 'trash-2')}
svg = lambda name: f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">{icon(name)}</svg>'
faces = '\n'.join(
    f"@font-face {{ font-family: '{name}'; font-weight: {weight}; src: url({data('font/woff2', (fonts / file).read_bytes())}) format('woff2'); }}"
    for name, weight, file in [('Grandstander', '100 900', 'grandstander.woff2'), ('Space Grotesk', '300 700', 'spacegrotesk.woff2')]
)


def js(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


# The pictures are in the CSS already. The script needs them too, to know what is painted and what is not.
page = (here / 'mockup.template.html').read_text()
for key, value in {
    '/*__FONTS__*/': faces, '/*__TOKENS__*/': tokens, '/*__REAL_CSS__*/': real, '/*__IMAGES_CSS__*/': '\n'.join(css),
    '/*__DATA__*/{}': js({'cuts': cuts, 'sheets': sheets, 'icons': icons}), '/*__FROM_THE_APP__*/': from_app,
    '/*__ICON_MOVE__*/': svg('move'), '/*__ICON_UNDO__*/': svg('undo-2'), '/*__ICON_COPY__*/': svg('clipboard'), '/*__ICON_RESET__*/': svg('rotate-ccw'),
    '/*__ENGINE__*/': (here / 'engine.js').read_text(), '/*__STORY__*/': (here / 'story.js').read_text(), '/*__ARRANGE__*/': (here / 'arrange.js').read_text(),
}.items():
    assert page.count(key) == 1, key
    page = page.replace(key, value)
(here / 'mockup.html').write_text(page)
print('mockup.html', len(page) // 1024, 'KB')
