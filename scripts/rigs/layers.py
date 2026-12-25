"""Puts a layered rig (base, hair in front, hair behind) in the game: see README.md. Plain Python 3, no packages.

  python3 scripts/rigs/layers.py thief --small s   half-size copies to make the starting maps from (s-base.png, ...)
  python3 scripts/rigs/layers.py thief             write the art, normal maps and sway map, and print the rig's numbers
"""
import argparse, json, os
from portrait import ART, HERE, build, full_size, load, save, shrink

LAYERS = ('base', 'hair-front', 'hair-back')
TILE = (162, 81)  # the face tile's corner on the canvas (docs/living/RIG_ART.md)
CLEAR = (0, 0, 0, 0)


def bounds(rows):
    xs = [x for row in rows for x, p in enumerate(row) if p[3]]; ys = [y for y, row in enumerate(rows) if any(p[3] for p in row)]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1


def crop(rows, x0, y0, x1, y1, empty=CLEAR):
    return [[rows[y][x] if 0 <= y < len(rows) and 0 <= x < len(rows[0]) else empty for x in range(x0, x1)] for y in range(y0, y1)]


def hair_normals(cfg, hair, art, start):
    """Hair with nothing of the face in it: only strands and a little of the head's roundness."""
    nowhere = [[-999, -999], [-998, -999], [-999, -998]]
    return build({**cfg, 'faceOutline': nowhere, 'faceInner': nowhere, 'eyes': [], 'strandsTo': hair['strandsTo']}, art, start)


def sway_at(columns, x, y):
    """How far (0 to 1) and how late (0 to 1 of a loop) the hair at a point moves, between the columns either side of it."""
    if x <= columns[0][0]: a = b = columns[0]
    elif x >= columns[-1][0]: a = b = columns[-1]
    else: a, b = next((a, b) for a, b in zip(columns, columns[1:]) if x <= b[0])
    t = 0 if a is b else (x - a[0]) / (b[0] - a[0])
    root, tip, reach, lag = (a[i] + (b[i] - a[i]) * t for i in range(1, 5))
    down = max(0, min(1, (y - root) / (tip - root)))
    # tips trail what they hang from
    return reach * down ** 1.4, lag + .25 * down


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('name'); args.add_argument('--small'); args = args.parse_args()
    cfg = json.load(open(f'{HERE}/{args.name}/config.json')); source = os.path.expanduser(cfg['source']); out = f'{ART}/{args.name}'
    art = {name: load(f'{source}/{name}.png')[2] for name in LAYERS}
    if args.small:
        for name in LAYERS: save(f'{args.small}-{name}.png', shrink(art[name], 2))
        raise SystemExit
    start = {name: load(f'{HERE}/{args.name}/normal-start-{name}.png')[2] for name in LAYERS}
    os.makedirs(out, exist_ok=True)

    # nothing of the base's own is hair, so no strands and no head to round
    save(f'{out}/base.png', art['base'])
    save(f'{out}/base_n.png', full_size(build({**cfg, 'strandsTo': -999, 'headRadius': .01}, art['base'], start['base']), art['base'], 1))

    # each part cut to its art; frames of one part share a corner
    for part in sorted({name.split('-')[0] for name in cfg['parts']}):
        frames = {name: load(f'{source}/{name}.png')[2] for name in cfg['parts'] if name.split('-')[0] == part}
        boxes = [bounds(rows) for rows in frames.values()]
        box = [f(b[i] for b in boxes) for i, f in enumerate((min, min, max, max))]
        for name, rows in frames.items(): save(f'{out}/{name}.png', crop(rows, *box))
        print(f'{part}: {{ x: {box[0] + TILE[0]}, y: {box[1] + TILE[1]} }},')

    # both hair layers side by side in one picture, with room to swing round each
    sheets = {'': [], '_n': [], '-sway': []}; left = 0
    for side in ('front', 'back'):
        hair = cfg['hair'][side]; rows = art[f'hair-{side}']; pad = hair['pad']
        x0, y0, x1, y1 = bounds(rows); box = (x0 - pad, y0 - 2, x1 + pad, y1 + 2)
        normals = full_size(hair_normals(cfg, hair, rows, start[f'hair-{side}']), rows, 1)
        sheets[''].append(crop(rows, *box)); sheets['_n'].append(crop(normals, *box))
        sheets['-sway'].append([[tuple(round(255 * min(1, v)) for v in sway_at(hair['columns'], x, y)) + (0, 255)
                                 for x in range(box[0], box[2])] for y in range(box[1], box[3])])
        print(f'{side}: {{ x: {box[0]}, y: {box[1]}, width: {box[2] - box[0]}, height: {box[3] - box[1]}, left: {left} }},'); left += box[2] - box[0]
    for suffix, (a, b) in sheets.items():
        empty = (0, 0, 0, 255) if suffix == '-sway' else CLEAR; tall = max(len(a), len(b))
        a, b = (s + [[empty] * len(s[0])] * (tall - len(s)) for s in (a, b))
        save(f'{out}/hair{suffix}.png', [p + q for p, q in zip(a, b)])
