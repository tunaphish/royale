"""Makes the sword that floats behind a rigged enemy (`stage/Sigil.ts`) from white ink on nothing (`<name>/sigil.png`).

  python3 scripts/rigs/sigil.py rena [--angle 0] [--size 1014]

`sigil` in `<name>/config.json` says how it differs from Rena's: `flip` (hers is mirrored), `thicken` (thin strokes, in the
drawing's pixels), `solid` (outlines, in the drawing's pixels, of what's metal and not open), `body` and `heat` (its colors).

Needs pillow, numpy and scipy. Writes images/sigils/<name>.png (dark, half see-through, unlit), _n (its normal map), -glow
(the drawing's lines burning, painted on black like the eyes' in glow.py), -halo (the soft bloom around them, to add over
the stage) and -shards (its pieces, at a third of the size).
`--size`: the sword's length in pixels.
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/assets/images/sigils')
PAD = 48
# the metal under the lines: dark glass
BODY, SOLID = (26, 16, 20), 0.86
# light, from none to the most: the eyes' mana, white only where it's hottest
HEAT = [(0, (0, 0, 0)), (.18, (70, 18, 6)), (.42, (196, 70, 20)), (.66, (255, 150, 52)), (.85, (255, 222, 150)), (1, (255, 250, 236))]
BLADE_SHAPE = [(186, 400), (232, 400), (230, 1200), (222, 1419), (214, 1200)]

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument('name'); args.add_argument('--angle', type=float, default=0); args.add_argument('--size', type=int, default=1014)
args = args.parse_args()

path = f'{HERE}/{args.name}/config.json'
look = json.load(open(path)).get('sigil', {}) if os.path.exists(path) else {}
BODY = tuple(look.get('body', BODY)); HEAT = look.get('heat', HEAT)
ink = Image.open(f'{HERE}/{args.name}/sigil.png').getchannel('A')
a = np.asarray(ink) > 90
if 'thicken' in look: a = nd.distance_transform_edt(~a) <= look['thicken']
# under the lines, solid metal: the blade (a long taper, from `sigil.png`) and the hilt; the wing stays open
under = Image.new('L', ink.size)
for outline in look.get('solid', [BLADE_SHAPE]): ImageDraw.Draw(under).polygon([tuple(p) for p in outline], fill=255)
solid = np.asarray(under) > 0
if 'solid' not in look:
    hilt = np.zeros_like(a); hilt[30:410, 125:262] = True
    solid |= nd.binary_closing(a & hilt, iterations=16) & hilt


def drawn(mask):
    """Turned, and down to size, 0 to 1."""
    im = Image.fromarray((mask * 255).astype('uint8'))
    if look.get('flip', True): im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im = im.rotate(-args.angle, expand=True, resample=Image.BICUBIC)
    k = args.size / a.shape[0]
    return np.pad(np.asarray(im.resize((round(im.width * k), round(im.height * k)), Image.BOX)) / 255., PAD)


# specks are noise once it glows
labels, count = nd.label(a, np.ones((3, 3)))
a &= ~np.isin(labels, 1 + np.flatnonzero(nd.sum(np.ones_like(labels), labels, range(1, count + 1)) < 14))
lines = drawn(a)
body = np.maximum(drawn(solid), lines)

# how hot: every stroke burns along its edges, and cools to embers inside the thick ones, so the detail shows
deep = drawn(np.clip(nd.distance_transform_edt(a) - 1, 0, 9) / 9)
heat = lines * (.27 + .73 * np.exp(-(deep * 9 / 1.7) ** 2))
bloom = nd.gaussian_filter(lines, 3) * .4 + nd.gaussian_filter(lines, 9) * .4 + nd.gaussian_filter(lines, 22) * .45


def color(level):
    at, tones = zip(*HEAT)
    return np.dstack([np.interp(level, at, [tone[i] for tone in tones]) for i in range(3)]).astype('uint8')


# a soft shadow round it, so the lines read over anything bright behind
shadow = np.clip(nd.gaussian_filter(body, 12) * 1.5, 0, .72)
base = np.dstack([np.broadcast_to(np.uint8(BODY), body.shape + (3,)), (np.maximum.reduce([body * SOLID, lines, shadow]) * 255).astype('uint8')])
glow = color(np.maximum(heat, bloom))
halo = color(bloom)

# flat, turning away only at its very edge
dome = nd.gaussian_filter(np.minimum(nd.distance_transform_edt(body > .4), 5), 1.4)
gy, gx = np.gradient(dome)
n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
normal = np.dstack([((n * .5 + .5) * 255).astype('uint8'), np.full(body.shape, 255, 'uint8')])

# the pieces it breaks into: a cracked grid, each piece alone in the middle of a slot twice its cell (`SLOTS` in stage/Sigil.ts)
COLUMNS, ROWS = 8, 16
h, w = (side // 3 for side in body.shape)
small = np.minimum(np.asarray(Image.fromarray(color(heat)).resize((w, h), Image.BOX)) * 1.7, 255).astype('uint8')
cw, ch = w / COLUMNS, h / ROWS
rng = np.random.default_rng(7)
seeds = np.array([((c + .5 + rng.uniform(-.38, .38)) * cw, (r + .5 + rng.uniform(-.38, .38)) * ch) for r in range(ROWS) for c in range(COLUMNS)])
yy, xx = np.mgrid[:h, :w]
owner = np.argmin((xx[..., None] - seeds[:, 0]) ** 2 + (yy[..., None] - seeds[:, 1]) ** 2, axis=2)
sw, sh = round(cw * 2), round(ch * 2)
shards = np.zeros((ROWS * sh, COLUMNS * sw, 3), 'uint8')
for i in range(len(seeds)):
    r, c = divmod(i, COLUMNS)
    left, top = round((c + .5) * cw - sw / 2), round((r + .5) * ch - sh / 2)
    for y in range(max(top, 0), min(top + sh, h)):
        for x in range(max(left, 0), min(left + sw, w)):
            if owner[y, x] == i: shards[r * sh + y - top, c * sw + x - left] = small[y, x]

os.makedirs(OUT, exist_ok=True)
for suffix, pixels in [('', base), ('_n', normal), ('-glow', glow), ('-halo', halo)]:
    Image.fromarray(pixels).save(f'{OUT}/{args.name}{suffix}.png', optimize=True)
Image.fromarray(shards).save(f'{OUT}/{args.name}-shards.png', optimize=True)
print('pixels:', body.shape[1], 'x', body.shape[0])
