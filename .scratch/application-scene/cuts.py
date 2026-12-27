"""Which part of which existing picture is one piece on the site. No picture is changed: a piece is a window onto it.

Polygons are in px of the picture. `light` is what glows in the limelight, when that is less than the whole piece.
Run: python3 -I cuts.py  ->  cuts.json (boxes, clip polygons and traced outlines)
"""
import json, pathlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

here = pathlib.Path(__file__).resolve().parent
authed = here.parent.parent / 'src/routes/_authed'
APP, MAIN = authed / 'application/-assets', authed / 'main/-assets'


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


WAVER = [(92, 324), (97, 319), (104, 315), (111, 312), (118, 307), (124, 302), (132, 296), (160, 296), (180, 302), (203, 318),
         (206, 324), (222, 328), (231, 340), (231, 355), (226, 361), (237, 371), (240, 376), (233, 380), (231, 386), (235, 402),
         (243, 395), (250, 390), (257, 391), (262, 397), (260, 405), (245, 425), (246, 445), (253, 480), (254, 500), (246, 510),
         (246, 560), (70, 560), (70, 525), (45, 500), (44, 470), (56, 400), (70, 345), (84, 328)]
DRILLER = [(600, -4), (660, -4), (722, 14), (772, 48), (797, 85), (806, 115), (815, 140), (838, 220), (852, 280), (864, 345),
           (862, 385), (856, 420), (842, 442), (830, 458), (814, 472), (792, 484), (772, 494), (702, 492), (702, 524), (660, 524),
           (640, 523), (622, 523), (606, 546), (595, 523), (556, 524), (548, 518), (548, 492), (528, 494), (500, 487), (478, 476),
           (458, 460), (444, 440), (434, 420), (424, 400), (424, 345), (436, 290), (441, 250), (458, 170), (486, 95), (536, 40)]
FOREMAN = [(-4, 511), (310, 511), (352, 560), (388, 640), (405, 705), (408, 725), (405, 734), (408, 764), (421, 767), (426, 790),
           (445, 850), (448, 900), (441, 950), (421, 990), (396, 1012), (396, 1066), (-4, 1066)]
BARROW = [(345, 732), (437, 732), (443, 745), (475, 745), (500, 740), (640, 700), (700, 700), (840, 795), (840, 850), (800, 930),
          (856, 970), (856, 1050), (530, 1050), (505, 1015), (425, 785), (420, 766), (345, 766)]
BACK = [(284, 236), (286, 228), (290, 221), (298, 210), (303, 201), (310, 195), (318, 189), (324, 181), (345, 173), (375, 175), (398, 185),
        (411, 195), (425, 212), (435, 228), (440, 240), (438, 247), (441, 256), (446, 263), (444, 272), (447, 283), (454, 293),
        (457, 305), (461, 330), (467, 345), (467, 370), (461, 386), (452, 398), (440, 403), (428, 402), (400, 406), (391, 407),
        (391, 426), (367, 426), (367, 407), (359, 407), (359, 426), (333, 426), (333, 407), (300, 408), (290, 403), (274, 398),
        (260, 386), (254, 365), (255, 345), (263, 310), (269, 270), (274, 248)]
# Without the pulley: the picture of it was cut off, so on its own it ends in the air. The collar further down closes the top.
MAST = [(870, 120), (882, 84), (890, 85), (900, 90), (912, 94), (925, 95), (940, 95), (940, 500), (942, 570)]
FORK = [(942, 618), (996, 618), (996, 545), (1010, 543), (1030, 550)]
FORK_END = [(1476, 878), (1030, 878), (1030, 888), (994, 888), (994, 762), (942, 762)]
CRATES = [(1046, 668), (1104, 668), (1104, 487), (1300, 487), (1300, 666), (1418, 666)]

CUTS = {
    'waver': dict(file=APP / 'hog_donotcross.png', clip=WAVER, head=182),
    'plank_hog': dict(file=APP / 'hog_donotcross.png', clip=[(318, 0), (600, 0), (600, 236), (472, 236), (472, 242), (392, 242), (392, 236), (318, 236)], head=405),
    'platform_l': dict(file=APP / 'hog_donotcross.png', clip=[(0, 188), (232, 188), (243, 226), (243, 240), (632, 240), (632, 278), (614, 278),
                                                               (614, 492), (474, 492), (474, 278), (30, 278), (30, 492), (0, 492)]),
    'barrier': dict(file=APP / 'hog_donotcross.png', clip=rect(16, 570, 855, 944)),
    'drill': dict(file=APP / 'hog_drill.png', clip=[(250, 0), (1168, 0), (1168, 617), (0, 617), (0, 245), (250, 245)], light=DRILLER, head=636),
    'cone': dict(file=APP / 'hog_drill.png', clip=rect(0, 29, 132, 171)),
    'mound': dict(file=APP / 'hog_drill.png', clip=rect(950, 470, 1168, 543)),
    'forklift': dict(file=APP / 'hog_truck.png', clip=[(0, 120), *MAST[:-3], (940, 480), (1476, 480), (1476, 949), (0, 949)], head=470),
    'mast_cap': dict(file=APP / 'hog_truck.png', clip=rect(871, 509, 940, 577)),
    'truck_body': dict(file=APP / 'hog_truck.png', head=470, also=rect(874, 78, 943, 146), clip=[(0, 120), *MAST, (942, 762), (975, 762), (975, 880), (990, 880), (990, 892), (1034, 892),
                                                                   (1034, 880), (1476, 880), (1476, 949), (0, 949)]),
    'truck_fork': dict(file=APP / 'hog_truck.png', clip=[*FORK, (1046, 550), *CRATES, (1418, 848), (1476, 848), *FORK_END]),
    'fork_bare': dict(file=APP / 'hog_truck.png', clip=[*FORK, (1030, 850), (1476, 850), *FORK_END]),
    'crates3': dict(file=APP / 'hog_truck.png', clip=[*CRATES, (1418, 855), (1046, 855)]),
    'crate': dict(file=APP / 'hog_truck.png', clip=rect(1107, 490, 1297, 679)),
    'foreman': dict(file=APP / 'hog_noting.png', clip=rect(0, 515, 909, 1066), light=FOREMAN, head=145),
    'barrow': dict(file=APP / 'hog_noting.png', clip=BARROW),
    'platform_r': dict(file=APP / 'hog_noting.png', clip=rect(250, 0, 909, 500), light=BACK, head=360),
    'back_hog': dict(file=APP / 'hog_noting.png', clip=BACK, head=360),
    'hoist': dict(file=APP / 'boxes.png', clip=rect(0, 0, 1463, 810)),
    'pile': dict(file=APP / 'boxes.png', clip=rect(846, 1168, 1438, 1563)),
    'ladder': dict(file=APP / 'c_asset_ladder.png'),
    'scaffold': dict(file=APP / 'c_asset_normal.png'),
    # The same picture in floors, to stack as high as it takes.
    'legs': dict(file=APP / 'c_asset_normal.png', clip=rect(0, 209, 221, 336)),
    'storey': dict(file=APP / 'c_asset_normal.png', clip=rect(0, 125, 221, 209)),
    'cap': dict(file=APP / 'c_asset_normal.png', clip=rect(0, 0, 221, 37)),
    'scaffold_slim': dict(file=APP / 'c_asset_slim.png'),
    'scaffold_wide': dict(file=APP / 'c_asset_wide.png'),
    'wheel': dict(file=APP / 'truck_wheel.png'),
    'pillar': dict(file=APP / 'pilar.png'),
    'placard': dict(file=MAIN / 'street_placard.png', head=145),
    'table': dict(file=MAIN / 'table.png'),
}

BRIDGE, AWAY = 7, 1
PAD = BRIDGE + AWAY + 4


def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def polygon_mask(size, polygon):
    image = Image.new('L', size, 0)
    ImageDraw.Draw(image).polygon([tuple(p) for p in polygon], fill=1, outline=1)
    return np.array(image, dtype=bool)


def loops(mask):
    """Follows the outer edges, with the filled side on the right."""
    h, w = mask.shape
    m = np.pad(mask, 1)
    inner = m[1:-1, 1:-1]
    start = {}
    def add(a, b):
        start.setdefault(a, []).append(b)
    for y, x in zip(*np.nonzero(inner & ~m[:-2, 1:-1])): add((x, y), (x + 1, y))
    for y, x in zip(*np.nonzero(inner & ~m[1:-1, 2:])): add((x + 1, y), (x + 1, y + 1))
    for y, x in zip(*np.nonzero(inner & ~m[2:, 1:-1])): add((x + 1, y + 1), (x, y + 1))
    for y, x in zip(*np.nonzero(inner & ~m[1:-1, :-2])): add((x, y + 1), (x, y))
    found = []
    while start:
        first = key = next(iter(start))
        loop = []
        while True:
            following = start[key]
            point = following.pop()
            if not following: del start[key]
            loop.append(point)
            key = point
            if key == first: break
        found.append(np.array(loop, dtype=float))
    return found


def area(loop):
    x, y = loop[:, 0], loop[:, 1]
    return float((x * np.roll(y, -1) - np.roll(x, -1) * y).sum() / 2)


def simplify(points, tolerance):
    if len(points) < 3: return points
    a, b = points[0], points[-1]
    d = b - a
    length = np.hypot(*d)
    gap = points - a
    distance = np.abs(d[0] * gap[:, 1] - d[1] * gap[:, 0]) / length if length else np.hypot(gap[:, 0], gap[:, 1])
    i = int(distance.argmax())
    if distance[i] <= tolerance: return np.array([a, b])
    return np.concatenate([simplify(points[:i + 1], tolerance)[:-1], simplify(points[i:], tolerance)])


def trace(alpha, polygon, also=None):
    mask = alpha > 150
    if polygon: mask &= polygon_mask((alpha.shape[1], alpha.shape[0]), polygon)
    if also: mask |= polygon_mask((alpha.shape[1], alpha.shape[0]), also)
    mask = np.pad(mask, PAD)
    mask = ndimage.binary_dilation(mask, disk(BRIDGE + AWAY))
    mask = ~ndimage.binary_dilation(~mask, disk(BRIDGE))
    out = []
    for loop in loops(mask):
        if area(loop) < 400: continue
        kernel = 11
        ring = np.concatenate([loop[-5:], loop, loop[:5]])
        smooth = np.stack([np.convolve(ring[:, i], np.ones(kernel) / kernel, 'valid') for i in (0, 1)], 1)
        points = simplify(np.concatenate([smooth, smooth[:1]]), 0.6)[:-1] - PAD
        out.append('M' + 'L'.join(f'{x:.1f} {y:.1f}'.replace('.0', '') for x, y in points) + 'Z')
    return ''.join(out)


if __name__ == '__main__':
    result = {}
    for name, cut in CUTS.items():
        image = Image.open(cut['file']).convert('RGBA')
        alpha = np.array(image)[:, :, 3]
        clip = cut.get('clip')
        if clip:
            xs, ys = [p[0] for p in clip], [p[1] for p in clip]
            box = [max(0, min(xs)), max(0, min(ys)), min(image.width, max(xs)), min(image.height, max(ys))]
        else:
            box = [0, 0, image.width, image.height]
        result[name] = {
            'image': f"{cut['file'].parent.parent.name}/{cut['file'].name}", 'size': list(image.size), 'box': box, 'clip': clip,
            'outline': trace(alpha, cut.get('light') or clip, cut.get('also')), 'head': cut.get('head'),
        }
    (here / 'cuts.json').write_text(json.dumps(result, separators=(',', ':')))
    print('cuts.json', (here / 'cuts.json').stat().st_size // 1024, 'KB,', len(result), 'pieces')
