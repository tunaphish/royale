"""Draws swaying hair for a rig (`src/data/rigs.ts`), with a normal map for each frame: see README.md.

  python3 scripts/normal-maps/sway.py rena-test-2 bangs                 write the frames, print where they go
  python3 scripts/normal-maps/sway.py rena-test-2 bangs --preview p.png  draw them side by side instead

The locks to move are the config's `sway.<part>`: an outline round each (measured from
`origin`), the row its roots end at and the row of its tip, how far the tip goes and how far
behind the others it is (0 to 1 of a loop). Rows slide sideways, more toward the tip.
"""
import argparse, json, math, os
from portrait import ART, HERE, build, face_normal, inside, load, save, shrink

FRAMES = 8


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('name'); args.add_argument('part'); args.add_argument('--preview')
    args = args.parse_args()
    cfg = json.load(open(f'{HERE}/{args.name}.json')); s = cfg['pixel']; ox, oy = cfg['origin']
    art = shrink(load(f'{ART}/{args.name}.png')[2], s)
    normals = build(cfg, art, load(f'{HERE}/{args.name}.base.png')[2])
    skin = lambda p: p[0] > cfg['skin'][0] and p[1] > cfg['skin'][1]

    def behind(x, y):
        """The skin a lock uncovers: the nearest that's painted."""
        for r in range(1, 40):
            ring = [(x + i, y + j) for j in range(-r, r + 1) for i in range(-r, r + 1) if max(abs(i), abs(j)) == r]
            near = [art[b][a][:3] for a, b in ring if inside(cfg['faceOutline'], a - ox, b - oy) and art[b][a][1] > 175]
            if near: return tuple(sum(p[i] for p in near) // len(near) for i in range(3))

    locks = []
    for lock in cfg['sway'][args.part]:
        xs = [p[0] for p in lock['outline']]; ys = [p[1] for p in lock['outline']]
        hair = {(x, y) for y in range(min(ys), max(ys) + 1) for x in range(min(xs), max(xs) + 1)
                if inside(lock['outline'], x + .01, y + .01) and not skin(art[y + oy][x + ox])}
        locks.append((lock, hair, {(x, y): behind(x + ox, y + oy) for x, y in hair}))

    frames = []
    for f in range(FRAMES):
        changed = {}
        for lock, hair, under in locks:
            def slide(y):
                t = max(0, min(1, (y - lock['root']) / (lock['tip'] - lock['root'])))
                # the tip trails the rest of the lock a little
                return round(lock['reach'] * t ** 1.4 * math.sin(2 * math.pi * (f / FRAMES - lock['lag'] - .1 * t)))
            for x, y in hair:
                if slide(y) and (x - slide(y), y) not in hair: changed[x, y] = (under[x, y], face_normal(cfg, x, y))
            for x, y in hair:
                if slide(y): changed[x + slide(y), y] = (art[y + oy][x + ox][:3], normals[y + oy][x + ox])
        frames.append(changed)

    every = {at for frame in frames for at in frame}
    x0, x1 = min(p[0] for p in every), max(p[0] for p in every); y0, y1 = min(p[1] for p in every), max(p[1] for p in every)
    if args.preview:
        z = 5; box = range(x0 - 25, x1 + 26); rows = []
        for half in (frames[:4], frames[4:]):
            for y in range(y0 - 8, y1 + 30):
                row = [(frame[x, y][0] if (x, y) in frame else art[y + oy][x + ox][:3]) + (255,) for frame in half for x in box for _ in range(z)]
                rows += [row] * z
        save(args.preview, rows); print('wrote', args.preview)
        return
    out = os.path.join(HERE, '../../src/assets/images/parts', args.name); os.makedirs(out, exist_ok=True)
    grow = lambda rows: [[p for p in row for _ in range(s)] for row in rows for _ in range(s)]
    code = lambda n: tuple(max(0, min(255, round(128 + 127 * v))) for v in n) + (255,)
    for i, frame in enumerate(frames, 1):
        cells = [[frame.get((x, y)) for x in range(x0, x1 + 1)] for y in range(y0, y1 + 1)]
        save(f'{out}/{args.part}-{i}.png', grow([[c[0] + (255,) if c else (0, 0, 0, 0) for c in row] for row in cells]))
        save(f'{out}/{args.part}-{i}_n.png', grow([[code(c[1]) if c else (0, 0, 0, 0) for c in row] for row in cells]))
    print(f"{args.part}: {{ x: {(x0 + ox) * s}, y: {(y0 + oy) * s} }}", 'pixels changed per frame', [len(f) for f in frames])


if __name__ == '__main__':
    main()
