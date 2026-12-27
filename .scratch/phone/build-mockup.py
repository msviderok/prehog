"""Puts mockup.html together from the template, the repo's own CSS and its real assets. Run: python3 -I build-mockup.py"""
import base64, json, pathlib, re, struct

here = pathlib.Path(__file__).resolve().parent
root = here.parent.parent
ui = root / 'src/components/game-ui'
authed = root / 'src/routes/_authed'
MIME = {'.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2'}


def uri(path):
    return f'data:{MIME[path.suffix]};base64,{base64.b64encode(path.read_bytes()).decode()}'


def frames(path):
    """The sprites are one row of 80px squares."""
    return struct.unpack('>I', path.read_bytes()[16:20])[0] // 80


# --- the real tokens and styles ---
index = (root / 'src/styles/index.css').read_text()
tokens = index[index.index(':root {'):index.index('@theme inline {')]
tokens = re.sub(r'\n\s*--bg-image:.*?;', '', tokens)
theme = index[index.index('@theme inline {'):]
tokens += ':root {\n' + '\n'.join(re.findall(r'^\s*--(?:font|radius|shadow)-[\w-]+:.*?;$', theme, re.M)) + '\n}\n'

chrome = (ui / 'chrome.css').read_text()
before = chrome
# The phone is made of the same plastic and rubber.
chrome = chrome.replace(':is(.open-window, .chrome-panel, .console) .ink-button', ':is(.open-window, .chrome-panel, .console, .phone) .ink-button')
chrome = chrome.replace('.console,\n.open-window,\n.chrome-panel {', '.console,\n.open-window,\n.chrome-panel,\n.phone,\n.pill,\n.peek {')
assert chrome.count('.phone') == 2, 'chrome.css changed: the phone no longer gets the shell colors'
real = '\n'.join([
    (authed / '-components/framing/framing.css').read_text(),
    chrome,
    (ui / 'windows.css').read_text(),
    (ui / 'deck-controls.css').read_text(),
])

# --- icons ---
NAMES = '''message-square globe map bell volume-2 volume-x box audio-lines phone phone-off video video-off mic mic-off
maximize-2 minimize-2 picture-in-picture-2 chevron-left x lock send qr-code smartphone rotate-cw user'''.split()


def icon(name):
    source = (root / f'node_modules/lucide-solid/dist/source/icons/{name}.jsx').read_text()
    node = source[source.index('node: [') + 6:source.index('};')]
    out = ''
    for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]', node, re.S):
        pairs = re.findall(r'"?([\w-]+)"?:\s*"(.*?)"', attrs)
        out += f'<{tag} ' + ' '.join(f'{k}="{v}"' for k, v in pairs if k != 'key') + '/>'
    assert out, name
    return out


# --- pictures ---
sprites = {}
for skin, file in {'hog': 'default', 'dyno': 'dyno', 'robohog': 'robohog', 'spidey': 'spidey', 'ghost': 'ghost'}.items():
    walk = authed / f'-assets/skin_{file}_walk.png'
    idle = walk if skin == 'ghost' else authed / f'-assets/skin_{file}_idle.png'
    sprites[skin] = {'idle': [uri(idle), frames(idle)], 'walk': [uri(walk), frames(walk)]}
images = {
    'wall': uri(here / 'assets/wall.webp'), 'floor': uri(here / 'assets/floor.webp'), 'skirting': uri(here / 'assets/skirting.webp'),
    'evolution': uri(authed / 'tour/-assets/evolution.png'),
    **{f'stage{i}': uri(authed / f'tour/-assets/stage{i}.png') for i in range(1, 5)},
}
content = {n: json.loads((authed / f'tour/-stage{n}Content.json').read_text()) for n in ('One', 'Two')}
fonts = '\n'.join(
    f"@font-face {{ font-family: '{name}'; font-weight: {weight}; src: url({uri(here / 'assets' / file)}) format('woff2'); }}"
    for name, weight, file in [('Grandstander', '100 900', 'grandstander.woff2'), ('Space Grotesk', '300 700', 'spacegrotesk.woff2')]
)


def js(value):
    return json.dumps(value, ensure_ascii=False).replace('</', '<\\/')


page = (here / 'mockup.template.html').read_text()
for key, value in {
    '/*__FONTS__*/': fonts, '/*__TOKENS__*/': tokens, '/*__REAL_CSS__*/': real,
    '/*__ICONS__*/{}': js({n: icon(n) for n in NAMES}), '/*__SPRITES__*/{}': js(sprites),
    '/*__IMAGES__*/{}': js(images), '/*__CONTENT__*/{}': js(content),
}.items():
    assert page.count(key) == 1, key
    page = page.replace(key, value)
(here / 'mockup.html').write_text(page)
print('mockup.html', len(page) // 1024, 'KB')
