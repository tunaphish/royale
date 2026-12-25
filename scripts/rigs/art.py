"""Turns a character's pictures, as an image tool made them, into the layers of a rig: see README.md and docs/living/RIG_ART.md.

  scripts/rigs/.venv/bin/python scripts/rigs/art.py <command> <name> [...]

  draw <name> <step> --prompt p.txt --image a.png ...   ONE image through Codex, on the owner's ChatGPT plan: ask first. Saved as raw/<step>.png
  number <name> --sheet s.png --at 200 500 ... --from 1  writes T1, T2… (their initial) under a silhouette sheet's figures
  place <name>        front.png and raw/base.png onto the canvas: rig/design-placed.png, rig/base.png
  ask <name>          what the next prompts attach: ask/faces.png (six copies of the face), ask/with-hair.png and ask/bald.png (front hair)
  faces <name>        raw/faces.png into the six face pictures (--from-picture faces-2: another picture; --only face-landed: just that one)
  hair-front <name>   raw/hair-front.png into rig/hair-front.png
  hair-back <name>    raw/hair-back.png into rig/hair-back.png
  check <name>        stacks it all, says what's wrong, and draws check/*.png to look at
  eyes <name>         check/eyes.png: the eyes enlarged under a grid, to measure `glow.irises`
  maps <name> [--split normal.png]   check/maps.png, for the normal map tool; then its result cut into normal-start-*.png
  ink <name>          raw/sigil.* (dark lines on white) into scripts/rigs/<name>/sigil.png

Everything is in the character's folder outside the repo (~/Documents/royale/art/<name>/), except what the repo keeps.
`canvas` in <name>/config.json says where the head is on front.png: `hairTop`, `chin` (rows) and `centre` (the column of the face's middle).
Needs requirements.txt.
"""
import argparse, glob, json, os, shutil, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.expanduser('~/Documents/royale/art')
SIZE = (640, 1440)
HAIR_TOP, HEAD, MIDDLE = 120, 162, 320     # where every head goes on the canvas (docs/living/RIG_ART.md)
TILE = (162, 81, 478, 634)                 # the face tile
FACE, CELL = (253, 165), 128               # the box the faces are drawn in, enlarged 4 times
GREY = (210, 198, 196)
# what each cell of the faces' picture may change, in its own pixels; `cells` in the config overrides one
CELLS = {'face-landed': (0, (8, 14, 118, 114)), 'eyes-half': (1, (8, 34, 118, 72)), 'eyes-closed': (2, (8, 34, 118, 72)), 'mouth-half': (3, (38, 88, 88, 113)),
         'mouth-open': (4, (38, 88, 88, 113)), 'face-hurt': (5, (8, 22, 118, 114))}
FRAMES = [None, *CELLS]


class Character:
    def __init__(self, name):
        self.name, self.dir = name, f'{ART}/{name}'
        path = f'{HERE}/{name}/config.json'
        self.config = json.load(open(path)) if os.path.exists(path) else {}

    def path(self, *parts):
        path = os.path.join(self.dir, *parts); os.makedirs(os.path.dirname(path), exist_ok=True); return path

    def rig(self, name): return self.path(RIG, f'{name}.png')
    def layer(self, name): return np.asarray(Image.open(self.rig(name)).convert('RGBA')).copy()
    def raw(self, name): return Image.open(self.path('raw', f'{name}.png')).convert('RGB')

    def placing(self):
        """The size front.png goes to, and where its corner goes, so its head is the canvas's."""
        if 'canvas' not in self.config: sys.exit(f'{self.name}/config.json has no `canvas`: measure front.png first (README.md)')
        c = self.config['canvas']; head = c['chin'] - c['hairTop']; k = HEAD / head
        if k > 1: print(f'WARNING: the head is only {head} px tall, less than {HEAD}: use the tiles in RIG_ART.md, or the face will be rough')
        w, h = Image.open(self.path('front.png')).size
        return (round(w * k), round(h * k)), (round(MIDDLE - c['centre'] * k), round(HAIR_TOP - c['hairTop'] * k))


def cut(im, size, green=60):
    """The green cut out, and down to size: solid pixels and clear ones, and how solid each was before that."""
    a = np.asarray(im.convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    solid = g - np.maximum(r, b) <= green
    out = np.dstack([r, np.minimum(g, np.maximum(r, b)), b, solid * 255]).astype('uint8')
    small = np.asarray(Image.fromarray(out).convert('RGBa').resize(size, Image.BOX).convert('RGBA')).copy()
    was = small[..., 3].copy(); small[was < 128] = 0; small[was >= 128, 3] = 255
    return small, was


def on_canvas(pixels, at):
    out = Image.new('RGBA', SIZE); out.paste(Image.fromarray(pixels), at); return np.asarray(out).copy()


def match(layer, design, where):
    """The layer in the design's colors: a curve for each channel, learned where both show the same thing."""
    p, q = layer[..., :3].astype(int), design.astype(int)
    same = where & (np.abs(p - q).max(2) < 48); out = layer.copy()
    for c in range(3):
        x, y = p[..., c][same], q[..., c][same]; at, to = [0], [0]
        for b in range(16):
            here = x // 16 == b
            if here.sum() > 80: at.append(x[here].mean()); to.append(max(y[here].mean(), to[-1] + 1))
        at.append(256); to.append(min(255, 256 + to[-1] - at[-2]))
        out[..., c] = np.clip(np.interp(p[..., c], at, to).round(), 0, 255)
    # the curves are apart, so they can bring back a little of the green that was cut out
    out[..., 1] = np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2]))
    out[layer[..., 3] == 0] = 0
    return out


def backdrop(design):
    """Where the design shows only its background: like its corner, and joined to the edge or a gap of its own."""
    return np.abs(design.astype(int) - design[4, 4].astype(int)).max(2) < 26


def specks(layer, least):
    labels, count = nd.label(layer[..., 3] > 0, np.ones((3, 3)))
    small = 1 + np.flatnonzero(nd.sum(np.ones(labels.shape), labels, range(1, count + 1)) < least)
    layer[np.isin(labels, small)] = 0; return len(small)


def shifted(layer, design, where, reach=6):
    """How far the layer sits from the design: [difference, x, y], best first."""
    y, x = np.nonzero(where); keep = slice(None, None, max(1, len(y) // 4000)); y, x = y[keep], x[keep]
    have, want = layer[..., :3].sum(2).astype(int), design.sum(2).astype(int)
    return min((round(float(np.abs(want[np.clip(y + dy, 0, SIZE[1] - 1), np.clip(x + dx, 0, SIZE[0] - 1)] - have[y, x]).mean()), 1), abs(dx) + abs(dy), dx, dy)
               for dx in range(-reach, reach + 1) for dy in range(-reach, reach + 1))


def say_shift(name, best):
    print(f'{name}: ' + ('lines up with the design' if best[1] <= 2 else f'WARNING: {best[2:]} px off the design: draw it again, or fix `canvas`'))


def save(pixels, path):
    if os.path.exists(path): shutil.copy(path, path + '.bak')
    Image.fromarray(pixels).save(path, optimize=True); print('wrote', path)


def draw(who, args):
    images = [os.path.abspath(i) for i in args.image]; missing = [i for i in images if not os.path.exists(i)]
    if missing: sys.exit(f'no such image: {missing}')
    out = who.path('raw', f'{args.step}.png'); n = 2
    while os.path.exists(out): out = who.path('raw', f'{args.step}-{n}.png'); n += 1
    prompt = ('Use your built-in image generation tool ($imagegen) to make exactly ONE image, then copy it to ./design.png in the current folder. '
              'Do not make more than one image, do not post-process it. If the tool needs file paths, use the absolute paths given below; '
              'a call rejected before an image is made may be corrected and sent again.\n\nATTACHED, in order\n'
              + '\n'.join(f'{i + 1}. {path}' for i, path in enumerate(images)) + '\n\n' + open(args.prompt).read())
    if args.dry: print(prompt); print('would save', out); return
    with tempfile.TemporaryDirectory() as folder:
        command = ['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'workspace-write'] + [a for i in images for a in ('-i', i)] + ['-']
        run = subprocess.run(command, input=prompt, text=True, cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if not os.path.exists(f'{folder}/design.png'): sys.exit('no image was made:\n' + run.stdout[-1500:])
        shutil.copy(f'{folder}/design.png', out)
    open(out[:-4] + '.txt', 'w').write(prompt); print('wrote', out, 'and its prompt')


def number(who, args):
    im = Image.open(args.sheet).convert('RGB'); pen = ImageDraw.Draw(im); font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 34)
    for i, x in enumerate(args.at): pen.text((x, im.height * .9), f'{who.name[0].upper()}{args.first + i}', font=font, fill=(200, 30, 40), anchor='mm', stroke_width=8, stroke_fill='white')
    out = os.path.splitext(args.sheet)[0] + '-numbered.png'; im.save(out); print('wrote', out)


def place(who, args):
    size, at = who.placing(); front = Image.open(who.path('front.png')).convert('RGB')
    placed = Image.new('RGB', SIZE, front.getpixel((4, 4))); placed.paste(front.resize(size, Image.BOX), at); design = np.asarray(placed)
    save(design, who.rig('design-placed'))
    if not os.path.exists(who.path('raw', 'base.png')): return
    small, was = cut(who.raw('base'), size); base = on_canvas(small, at)
    # thin things (wire, laces) come out broken: put back what the design shows there too
    faint = on_canvas(np.dstack([small[..., :3], was]), at)
    raw = on_canvas(np.dstack([np.asarray(who.raw('base').resize(size, Image.BOX)), np.full(was.shape, 255, 'uint8')]), at)
    thin = (base[..., 3] == 0) & (faint[..., 3] >= 70) & ~backdrop(design)
    base[thin] = raw[thin]; base[thin, :3] = design[thin]
    solid = base[..., 3] > 0
    say_shift('base', shifted(base, design, solid & (np.indices(solid.shape)[0] > 290)))
    base = match(base, design, solid); print('specks removed:', specks(base, 30))
    save(base, who.rig('base'))
    rows = np.flatnonzero((base[..., 3] > 0).any(1)); print(f'bald head from y {rows[0]} (about 128), soles at y {rows[-1]}: {(rows[-1] - HAIR_TOP) / HEAD:.1f} heads tall')


def front_box(who): return who.config.get('canvas', {}).get('frontHair', [192, 96, 256])


def ask(who, args):
    x, y = FACE; bald = Image.new('RGBA', SIZE, (0, 255, 0, 255)); bald.alpha_composite(Image.open(who.rig('base')).convert('RGBA'))
    face = bald.convert('RGB').crop((x, y, x + CELL, y + CELL)).resize((512, 512), Image.NEAREST); grid = Image.new('RGB', (1536, 1024))
    for i in range(6): grid.paste(face, (i % 3 * 512, i // 3 * 512))
    grid.save(who.path('ask', 'faces.png'))
    x, y, side = front_box(who)
    for name, im in (('with-hair', Image.open(who.rig('design-placed'))), ('bald', bald)):
        im.convert('RGB').crop((x, y, x + side, y + side)).resize((side * 4, side * 4), Image.NEAREST).save(who.path('ask', f'{name}.png'))
    print('wrote', who.path('ask', '*.png'))


def faces(who, args):
    grid = who.raw(args.source); w, h = grid.width / 3, grid.height / 2; base = who.layer('base'); x, y = FACE
    cell = lambda i: np.asarray(grid.crop((round(i % 3 * w), round(i // 3 * h), round((i % 3 + 1) * w), round((i // 3 + 1) * h))).resize((CELL, CELL), Image.BOX)).astype(int)
    # the face with nothing changed, as the tool painted it: the eyes from a mouth's cell, the mouth from a blink's
    own = base[y:y + CELL, x:x + CELL]; first = cell(CELLS['mouth-half'][0]); first[80:] = cell(CELLS['eyes-half'][0])[80:]; inside = nd.binary_erosion(own[..., 3] > 0, np.ones((7, 7)))
    # how far the tool moved the colors: the nose, next to the base's
    off = (own[60:85, 50:85, :3].astype(int) - first[60:85, 50:85]).mean((0, 1)); print('colors were off by', (-off).round(1))
    for name, (i, box) in CELLS.items():
        if args.only and name != args.only: continue
        box = who.config.get('cells', {}).get(name, box); c = cell(i); allowed = np.zeros((CELL, CELL), bool); allowed[box[1]:box[3], box[0]:box[2]] = True
        changed = np.abs(c - first).max(2) > 18
        # a head that moved shows as change all round its outline
        rim = inside & ~nd.binary_erosion(inside, np.ones((7, 7))); share = (changed & rim & ~nd.binary_dilation(allowed, np.ones((5, 5)))).sum() / rim.sum()
        mask = nd.binary_erosion(nd.binary_dilation(changed & allowed, np.ones((11, 11))), np.ones((5, 5))) & inside
        out = np.zeros((SIZE[1], SIZE[0], 4), 'uint8'); part = out[y:y + CELL, x:x + CELL]
        part[mask, :3] = np.clip((c + off).round(), 0, 255)[mask]; part[mask, 3] = 255
        print(f'{name}: ' + (f'WARNING: the head moved ({share:.0%} of its outline changed)' if share > .15 else 'the head stayed still') + ('' if mask.any() else ', WARNING: nothing changed'))
        save(out[TILE[1]:TILE[3], TILE[0]:TILE[2]], who.rig(name))


def hair_front(who, args):
    x, y, side = front_box(who); small, _ = cut(who.raw('hair-front'), (side, side), 40); hair = on_canvas(small, (x, y)); design = np.asarray(Image.open(who.rig('design-placed')).convert('RGB'))
    solid = hair[..., 3] > 0; say_shift('front hair', shifted(hair, design, solid))
    hair = match(hair, design, solid); print('specks removed:', specks(hair, 12)); save(hair, who.rig('hair-front'))


def hair_back(who, args):
    size, at = who.placing(); small, _ = cut(who.raw('hair-back'), size, 40); hair = on_canvas(small, at); design = np.asarray(Image.open(who.rig('design-placed')).convert('RGB'))
    covered = (who.layer('base')[..., 3] > 0) | (who.layer('hair-front')[..., 3] > 0); solid = hair[..., 3] > 0; seen = solid & ~covered & ~backdrop(design)
    say_shift('back hair', shifted(hair, design, seen)); hair = match(hair, design, seen)
    # where nothing covers it, the design knows best: its pixels, no hair where it shows none, and hair of its own that the tool lost
    front = who.layer('hair-front'); tones = np.unique(front[front[..., 3] > 0][:, :3] // 12, axis=0)
    has = np.zeros((22, 22, 22), bool); has[tuple(tones.T)] = True; has = nd.binary_dilation(has)
    near = nd.binary_dilation(solid, np.ones((5, 5))) | has[tuple(np.moveaxis(design // 12, 2, 0))]
    shows = ~covered & ~backdrop(design); rows = np.flatnonzero(solid.any(1)); within = np.zeros(shows.shape, bool); within[HAIR_TOP:rows[-1] + 3] = True
    own = shows & near & within
    hair[~covered] = 0; hair[own, :3] = design[own]; hair[own, 3] = 255
    print('lost by the tool, put back from the design:', int((own & ~nd.binary_dilation(solid, np.ones((5, 5)))).sum()), 'px; specks removed:', specks(hair, 120))
    save(hair, who.rig('hair-back'))


def stack(who, face=None, slide=0, back=True):
    out = Image.new('RGBA', SIZE, GREY + (255,)); have = lambda n: os.path.exists(who.rig(n))
    def add(name, at=(0, 0), dx=0):
        if not have(name): return
        t = Image.new('RGBA', SIZE); t.paste(Image.open(who.rig(name)).convert('RGBA'), (at[0] + dx, at[1])); out.alpha_composite(t)
    if back: add('hair-back', dx=slide)
    add('base')
    if face: add(face, TILE[:2])
    add('hair-front', dx=slide)
    return out.convert('RGB')


def check(who, args):
    wrong = []; design = Image.open(who.rig('design-placed')).convert('RGB')
    for name in ('base', 'hair-front', 'hair-back', *CELLS):
        if not os.path.exists(who.rig(name)):
            print('not made yet:' if name != 'hair-back' else 'none (fine if none shows):', name); continue
        a = who.layer(name).astype(int); want = SIZE if name not in CELLS else (TILE[2] - TILE[0], TILE[3] - TILE[1])
        if (a.shape[1], a.shape[0]) != want: wrong.append(f'{name} is {a.shape[1]} x {a.shape[0]}, not {want[0]} x {want[1]}')
        if not np.isin(a[..., 3], (0, 255)).all(): wrong.append(f'{name} has half-see-through pixels')
        green = int(((a[..., 3] > 0) & (a[..., 1] > np.maximum(a[..., 0], a[..., 2]) + 6)).sum())
        if green > 60: wrong.append(f'{name} has {green} greenish pixels (fine if the character wears green)')
    if os.path.exists(who.rig('hair-front')):
        head = who.layer('base')[..., 3] > 0; hair = who.layer('hair-front')[..., 3] > 0; top = slice(HAIR_TOP, 172)
        for dx in (-3, 0, 3):
            bare = int((head & ~np.roll(hair, dx, 1))[top].sum())
            if bare > 40: wrong.append(f'{bare} px of bare scalp with the hair {dx:+} px')
    sheet = Image.new('RGB', (1500, 1230), GREY)
    for i, im in enumerate((design, stack(who))): sheet.paste(im.crop((70, 60, 570, 1290)), (i * 500, 0))
    if os.path.exists(who.rig('hair-back')): back = Image.open(who.rig('hair-back')).convert('RGBA'); sheet.paste(back.crop((70, 60, 570, 1290)), (1000, 0), back.crop((70, 60, 570, 1290)))
    sheet.save(who.path('check', 'whole.png'))
    box = (212, 108, 428, 324); sheet = Image.new('RGB', (3 * 432, 3 * 432))
    cells = [design, *(stack(who, f) for f in FRAMES[1:]), stack(who, None, -3), stack(who, 'face-hurt', 3)]
    for i, im in enumerate(cells): sheet.paste(im.crop(box).resize((432, 432), Image.NEAREST), (i % 3 * 432, i // 3 * 432))
    sheet.save(who.path('check', 'faces.png'))
    print('\n'.join('WRONG: ' + w for w in wrong) or 'nothing wrong that a script can see'); print('look at', who.path('check', 'whole.png'), 'and faces.png')
    if wrong: sys.exit(1)


def eyes(who, args):
    x0, y0, x1, y1, k = 10, 34, 118, 78, 12; ox, oy = who.config.get('origin', FACE)
    im = Image.open(who.rig('base')).convert('RGB').crop((ox + x0, oy + y0, ox + x1, oy + y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST); pen = ImageDraw.Draw(im)
    for x in range(x0, x1, 5): pen.line([((x - x0) * k, 0), ((x - x0) * k, im.height)], fill=(255, 0, 0) if x % 10 == 0 else (0, 160, 0)); pen.text(((x - x0) * k + 2, 1), str(x), fill=(0, 0, 255))
    for y in range(y0 + 1, y1, 5): pen.line([(0, (y - y0) * k), (im.width, (y - y0) * k)], fill=(255, 0, 0) if y % 10 == 0 else (0, 160, 0)); pen.text((1, (y - y0) * k + 1), str(y), fill=(0, 0, 255))
    im.save(who.path('check', 'eyes.png')); print('wrote', who.path('check', 'eyes.png'))


LAYERS = ('base', 'hair-front', 'hair-back')


def maps(who, args):
    if args.split:
        im = Image.open(args.split).convert('RGB'); w = im.width // 3
        if (im.width, im.height) != (SIZE[0] // 2 * 3, SIZE[1] // 2): sys.exit(f'expected {SIZE[0] // 2 * 3} x {SIZE[1] // 2}, got {im.size}')
        for i, name in enumerate(LAYERS): im.crop((i * w, 0, (i + 1) * w, im.height)).save(f'{HERE}/{who.name}/normal-start-{name}.png', optimize=True)
        print('wrote', f'{HERE}/{who.name}/normal-start-*.png'); return
    subprocess.run([sys.executable, f'{HERE}/layers.py', who.name, '--small', who.path('check', 'small')], check=True)
    sheet = Image.new('RGBA', (SIZE[0] // 2 * 3, SIZE[1] // 2))
    for i, name in enumerate(LAYERS): sheet.paste(Image.open(who.path('check', f'small-{name}.png')), (i * SIZE[0] // 2, 0)); os.remove(who.path('check', f'small-{name}.png'))
    sheet.save(who.path('check', 'maps.png'), optimize=True); print('wrote', who.path('check', 'maps.png'))


def ink(who, args):
    found = [f for f in glob.glob(who.path('raw', 'sigil.*')) if not f.endswith('.txt')]
    if len(found) != 1: sys.exit(f'expected one raw/sigil.*, found {found}')
    im = Image.open(found[0]).convert('L'); im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS).point(lambda v: max(0, min(255, round((235 - v) * 1.5))))
    out = Image.new('RGBA', im.size, (255, 255, 255, 0)); out.putalpha(im); os.makedirs(f'{HERE}/{who.name}', exist_ok=True)
    out.save(f'{HERE}/{who.name}/sigil.png', optimize=True); print('wrote', f'{HERE}/{who.name}/sigil.png', im.size, '- outlines in `sigil.solid` are in these pixels')


COMMANDS = {'draw': draw, 'number': number, 'place': place, 'ask': ask, 'faces': faces, 'hair-front': hair_front, 'hair-back': hair_back, 'check': check, 'eyes': eyes, 'maps': maps, 'ink': ink}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('command', choices=COMMANDS); parser.add_argument('name'); parser.add_argument('step', nargs='?')
    parser.add_argument('--prompt'); parser.add_argument('--image', action='append', default=[]); parser.add_argument('--dry', action='store_true', help='draw: print the prompt, make nothing')
    parser.add_argument('--sheet'); parser.add_argument('--at', type=int, nargs='+'); parser.add_argument('--from', dest='first', type=int, default=1)
    parser.add_argument('--split'); parser.add_argument('--from-picture', dest='source', default='faces'); parser.add_argument('--only', choices=CELLS); parser.add_argument('--rig', default='rig', help='the folder the layers go in')
    args = parser.parse_args(); RIG = args.rig
    if args.command == 'draw' and not (args.step and args.prompt): parser.error('draw needs a step and --prompt')
    if args.command == 'number' and not (args.sheet and args.at): parser.error('number needs --sheet and --at')
    COMMANDS[args.command](Character(args.name), args)
