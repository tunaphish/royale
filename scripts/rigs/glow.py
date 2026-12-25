"""Paints a ring of light, open on one side, on each iris of a close-up, and a faint glow around it, for its rig (`src/data/rigs/`): see README.md.

  python3 scripts/rigs/glow.py rena                  write the pictures (open eyes, and one for each frame that covers them), print where they go
  python3 scripts/rigs/glow.py rena --preview p.png  draw it over the art, darkened, instead

The config's `glow`: each iris (centre, radii and its first row under the lash), how the ring opens, and its
colors if they aren't amber (`heat`, six from barely lit to hottest; `halo`, three from the iris out).
"""
import argparse, json, math, os
from portrait import ART, HERE, load, save, shrink

# from barely lit to white-hot; the game adds it to the art, so black is nothing
HEAT = [None, (58, 14, 6), (124, 38, 10), (200, 82, 18), (250, 140, 36), (255, 200, 92), (255, 244, 190)]

# the glow around an iris: how far from its edge each tone reaches, in drawn pixels, and the tone
HALO = [(2, (104, 38, 12)), (4.5, (66, 23, 8)), (7.5, (34, 12, 4))]


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('name'); args.add_argument('--preview')
    args = args.parse_args()
    cfg = json.load(open(f'{HERE}/{args.name}/config.json')); s = cfg['pixel']; ox, oy = cfg['origin']; g = cfg['glow']
    heats = [None] + [tuple(c) for c in g['heat']] if 'heat' in g else HEAT
    halos = [(reach, tuple(c)) for (reach, _), c in zip(HALO, g['halo'])] if 'halo' in g else HALO
    art = shrink(load(f'{ART}/{args.name}/base.png')[2], s)
    at = lambda x, y: art[y + oy][x + ox]

    def halo(x, y):
        """The faint glow at a pixel, if any: around the irises, not in them, and not on the lashes."""
        if at(x, y)[3] == 0 or sum(at(x, y)[:3]) < 230: return None
        # how far outside the nearest iris
        off = min((math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry) - 1) * (rx + ry) / 2 for cx, cy, rx, ry, _ in g['irises'])
        return next((tone for reach, tone in halos if 0 < off <= reach), None)

    colour = lambda x, y: lit.get((x, y), (0, 0, 0))

    def heat(x, y):
        """How hot a pixel is, 0 to 6."""
        for cx, cy, rx, ry, top in g['irises']:
            iris = lambda px, py: py >= top and math.hypot((px + .5 - cx) / rx, (py + .5 - cy) / ry) <= 1
            if iris(x, y):
                # a ring open at the top, hottest in its middle, softer just inside it; the rest is the eye's own paint
                sides = ((1, 0), (-1, 0), (0, 1), (0, -1))
                # `lidded`: the lash cuts across the iris, and there's no ring along the cut
                inner = lambda px, py: iris(px, py) or (g.get('lidded') and py < top and iris(px, top))
                rim = lambda px, py: iris(px, py) and not all(inner(px + a, py + b) for a, b in sides)
                off = abs((math.degrees(math.atan2((y + .5 - cy) / ry, (x + .5 - cx) / rx)) - g['rimMiddle'] + 180) % 360 - 180)
                if off > g['rimHalf']: return 0
                if rim(x, y): return 6 if off < g['rimHalf'] * .65 else 5 if off < g['rimHalf'] * .85 else 4
                return 4 if off < g['rimHalf'] * .6 and any(rim(x + a, y + b) for a, b in sides) else 0
        return 0

    lit = {(x, y): tone for y in range(0, 100) for x in range(4, 124) if (tone := heats[heat(x, y)] or halo(x, y))}
    if args.preview:
        rows = []
        for y in range(8, 100):
            row = []
            for x in range(10, 122):
                c = [v * .22 for v in at(x, y)[:3]]; h = colour(x, y)
                row += [tuple(min(255, int(a + b * (1 - a / 255))) for a, b in zip(c, h)) + (255,)] * 8
            rows += [row] * 8
        save(args.preview, rows); print('wrote', args.preview)
        return
    x0, x1 = min(p[0] for p in lit), max(p[0] for p in lit); y0, y1 = min(p[1] for p in lit), max(p[1] for p in lit)
    out = os.path.join(ART, args.name); os.makedirs(out, exist_ok=True)
    cell = lambda x, y: colour(x, y) + (255,)
    write = lambda name, cell: save(f'{out}/{name}.png', [r for y in range(y0, y1 + 1) for r in [[cell(x, y) for x in range(x0, x1 + 1) for _ in range(s)]] * s])
    write('glow', cell)
    # nothing shines through what a frame of the eyes or face paints over
    for name, (part, px, py) in g['covers'].items():
        over = shrink(load(f'{out}/{part}.png')[2], s); hx, hy = px // s - ox, py // s - oy
        on = lambda x, y: over[y - hy][x - hx] if 0 <= y - hy < len(over) and 0 <= x - hx < len(over[0]) and over[y - hy][x - hx][3] else None
        if not g.get('repainted'): covered = lambda x, y: on(x, y) is not None
        else:
            # the frame paints the whole eye again: the ring shows but under its lids and lashes, the glow round it but on
            # its lashes, and neither for an eye that's shut
            dark = lambda p: sum(p[:3]) < 230
            under = lambda x, y: (p := on(x, y)) is not None and (dark(p) or p[0] - p[2] > 30)
            nearest = lambda x, y: min(range(len(g['irises'])), key=lambda i: math.hypot(x - g['irises'][i][0], y - g['irises'][i][1]))
            left = [sum(1 for x, y in lit if heat(x, y) and nearest(x, y) == i and not under(x, y)) for i in range(len(g['irises']))]
            covered = lambda x, y: left[nearest(x, y)] < 6 or (under(x, y) if heat(x, y) else (p := on(x, y)) is not None and dark(p))
        write(f'glow-{name}', lambda x, y: (0, 0, 0, 255) if covered(x, y) else cell(x, y))
    print(f'glow: x {(x0 + ox) * s}, y {(y0 + oy) * s}')


if __name__ == '__main__':
    main()
