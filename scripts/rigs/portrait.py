"""Builds a close-up's normal map: see README.md. Plain Python 3, no packages.

  python3 scripts/rigs/portrait.py rena                  compare with the map in the game
  python3 scripts/rigs/portrait.py rena --preview p.png  draw it under four lights
  python3 scripts/rigs/portrait.py rena --small s.png    the small copy to make the base map from
  python3 scripts/rigs/portrait.py rena --write          replace the map in the game
"""
import argparse, json, math, os, struct, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, '../../src/assets/images/rigs')


def load(path):
    """An 8-bit RGB or RGBA PNG: width, height, rows of RGBA tuples."""
    data = open(path, 'rb').read(); at = 8; packed = b''
    while at < len(data):
        n, = struct.unpack('>I', data[at:at + 4]); kind = data[at + 4:at + 8]; body = data[at + 8:at + 8 + n]; at += n + 12
        if kind == b'IHDR': w, h, depth, color, _, _, lace = struct.unpack('>IIBBBBB', body)
        if kind == b'IDAT': packed += body
    assert depth == 8 and lace == 0 and color in (2, 6), 'only 8-bit RGB(A) PNGs'
    k = 4 if color == 6 else 3; raw = zlib.decompress(packed); size = w * k; prev = bytearray(size); rows = []; q = 0
    for _ in range(h):
        f = raw[q]; line = bytearray(raw[q + 1:q + 1 + size]); q += size + 1
        for i in range(size):
            a = line[i - k] if i >= k else 0; u = prev[i]; c = prev[i - k] if i >= k else 0
            if f == 1: line[i] = (line[i] + a) & 255
            elif f == 2: line[i] = (line[i] + u) & 255
            elif f == 3: line[i] = (line[i] + (a + u) // 2) & 255
            elif f == 4:
                e = a + u - c; pa, pb, pc = abs(e - a), abs(e - u), abs(e - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else u if pb <= pc else c)) & 255
        rows.append([tuple(line[x * k:x * k + k]) + (() if k == 4 else (255,)) for x in range(w)]); prev = line
    return w, h, rows


def save(path, rows):
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    raw = b''.join(b'\0' + b''.join(bytes(p) for p in row) for row in rows)
    head = struct.pack('>IIBBBBB', len(rows[0]), len(rows), 8, 6, 0, 0, 0)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', head) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def shrink(rows, s):
    """The art with every s x s block as one pixel: its average, or clear if it's mostly clear."""
    out = []
    for y in range(len(rows) // s):
        row = []
        for x in range(len(rows[0]) // s):
            solid = [p for yy in range(y * s, y * s + s) for p in rows[yy][x * s:x * s + s] if p[3] > 127]
            row.append(tuple(sum(p[i] for p in solid) // len(solid) for i in range(3)) + (255,) if len(solid) * 2 >= s * s else (0, 0, 0, 0))
        out.append(row)
    return out


def unit(v):
    length = math.sqrt(sum(a * a for a in v))
    return tuple(a / length for a in v)


def ramp(points, x):
    if x <= points[0][0]: return points[0][1]
    for (a, b), (c, d) in zip(points, points[1:]):
        if x <= c: return b + (d - b) * (x - a) / (c - a)
    return points[-1][1]


def inside(polygon, x, y):
    hit = False
    for (a, b), (c, d) in zip(polygon, polygon[1:] + polygon[:1]):
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a: hit = not hit
    return hit


def face_normal(cfg, x, y):
    """
    The face as one smooth mask, tilted with the head: flat in the middle (nose,
    mouth and chin included), turning away at the cheeks. Nothing for the nose.
    u runs along the eyes, v down the face, from between the eyes.
    """
    t = math.radians(cfg['tilt']); c, s = math.cos(t), math.sin(t)
    dx, dy = x - cfg['betweenEyes'][0], y - cfg['betweenEyes'][1]
    u = dx * c + dy * s - 2; v = -dx * s + dy * c; side = 1 if u > 0 else -1; down = max(-10, min(45, v))
    # where the bright cheek starts (near) and the dark side starts (far): they lean opposite ways down the face
    near, far = 24 - .1 * down, 12 + .12 * down
    nx = side * ramp([(far - 3, 0), (far, .1), (near, .3), (42, .75)], abs(u))
    ny = ramp([(-25, .2), (10, 0), (42, -.06), (58, -.3)], v)
    nz = math.sqrt(max(.05, 1 - nx * nx - ny * ny))
    return unit((nx * c + ny * s, -nx * s + ny * c, nz))


def blur(grid, r):
    h, w = len(grid), len(grid[0]); out = [[None] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if grid[y][x] is None: continue
            sx = sy = k = 0
            for j in range(max(0, y - r), min(h, y + r + 1)):
                for i in range(max(0, x - r), min(w, x + r + 1)):
                    q = grid[j][i]
                    if q: sx += q[0]; sy += q[1]; k += 1
            out[y][x] = (sx / k, sy / k)
    return out


def facet(nx, ny):
    """Snaps a direction to one of 8 ways and 3 tilts, so skin falls into flat pieces."""
    t = math.hypot(nx, ny); a = round(math.atan2(ny, nx) / (math.pi / 4)) * (math.pi / 4)
    t = 0 if t < .16 else .42 if t < .5 else .74
    return (t * math.cos(a), t * math.sin(a), math.sqrt(1 - t * t))


def build(cfg, art, base):
    """Normals per art pixel, None where the art is clear."""
    h, w = len(art), len(art[0]); bh, bw = len(base), len(base[0]); ox, oy = cfg['origin']
    # skinWarmth: how much redder than green skin is, to tell it from pale cloth
    skin = lambda p: p[0] > cfg['skin'][0] and p[1] > cfg['skin'][1] and p[0] - p[1] >= cfg.get('skinWarmth', 0)
    eyes = {(x, y) for y, a, b in cfg['eyes'] for x in range(a, b + 1)}
    neck = cfg['neck']; hx, hy = cfg['headCentre']
    raw = [[((p[0] - 128) / 127, (p[1] - 128) / 127) if p[3] > 127 else None for p in row] for row in base]
    fine = blur(raw, 1); broad = blur(blur(raw, 2), 1)

    def strand(x, y):
        """How much lighter this strand is painted than the ones either side of it, -1 to 1."""
        a = b = i = k = 0
        for q in range(max(0, x - 7), min(w, x + 8)):
            p = art[y][q]
            if p[3] < 128 or skin(p): continue
            light = p[0] + p[1] + p[2]; b += light; k += 1
            if abs(q - x) <= 1: a += light; i += 1
        return max(-1, min(1, (a / i - b / k) / 45)) if i else 0

    out = [[None] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            p = art[y][x]
            if p[3] < 128: continue
            cx, cy = x - ox, y - oy
            if inside(cfg['faceOutline'], cx, cy) and (skin(p) or (cx, cy) in eyes or inside(cfg['faceInner'], cx, cy)):
                out[y][x] = face_normal(cfg, cx, cy)
                continue
            # everything else starts from the base map: broad for skin, finer for hair and clothes
            q = (broad if skin(p) else fine)[min(y // 2, bh - 1)][min(x // 2, bw - 1)] or (0, 0)
            k = 1.5 if skin(p) else 1.25; nx, ny = q[0] * k, q[1] * k
            if skin(p):
                if neck['y'][0] < cy < neck['y'][1] and neck['x'][0] < cx < neck['x'][1]:
                    nx = (cx - neck['centre']) / neck['halfWidth'] * .6; ny = -.3 if cy < neck['jawShadowTo'] else -.1
                out[y][x] = facet(nx, ny)
                continue
            # hair: a little of the head's roundness, broken up along the painted strands
            dx, dy = (cx - hx) / cfg['headRadius'], (cy - hy) / cfg['headRadius']; r = math.hypot(dx, dy)
            if r < 1.5:
                k = .34 * min(1, (1.5 - r) * 2); nx += dx * k; ny -= dy * k
            if cy < cfg['strandsTo']:
                ny += sum(strand(x, min(h - 1, max(0, y + j))) for j in (-4, -2, 0, 2, 4)) / 5 * .34
            out[y][x] = unit((nx, ny, .85))
    # stray single facets on skin join their neighbours
    for _ in range(2):
        new = [row[:] for row in out]
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if out[y][x] is None or not skin(art[y][x]): continue
                votes = {}
                for j in (-1, 0, 1):
                    for i in (-1, 0, 1):
                        q = out[y + j][x + i]
                        if q: votes[q] = votes.get(q, 0) + 1
                best = max(votes, key=votes.get)
                if votes.get(out[y][x], 0) <= 3 and votes[best] >= 4: new[y][x] = best
        out = new
    return out


def full_size(normals, art, s):
    """The map at the art's size with the art's own alpha. Edges spread out a little, under wisps the shrink lost."""
    h, w = len(normals), len(normals[0])
    for _ in range(4):
        new = [row[:] for row in normals]
        for y in range(h):
            for x in range(w):
                if normals[y][x] is None:
                    for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        if 0 <= x + i < w and 0 <= y + j < h and normals[y + j][x + i]: new[y][x] = normals[y + j][x + i]; break
        normals = new
    rgb = [[tuple(max(0, min(255, round(128 + 127 * v))) for v in n) if n else (128, 128, 255) for n in row] for row in normals]
    return [[rgb[min(y // s, h - 1)][min(x // s, w - 1)] + (p[3],) for x, p in enumerate(row)] for y, row in enumerate(art)]


def preview(cfg, art, normals):
    """
    The top of the art under the fight's light at 100, 255, 140 and 0 degrees round
    the ring, with the same maths as `src/fx/shaders/front.ts`. The numbers are
    `INDICATOR_LIGHT` (data/battleLook.ts), the `duel` mood and the ring's radius.
    """
    s = cfg['pixel']; zoom = s * cfg['scale']; cell = 4 / zoom; bands, radius, ring = 2, 460, 153
    ambient = (0x2c / 255, 0x28 / 255, 0x33 / 255); color = (1, 0xc8 / 255, 0x96 / 255)
    h, w = min(len(art), 330), len(art[0]); fx, fy = cfg['face'][0] / s, cfg['face'][1] / s; tones = []
    for angle in (100, 255, 140, 0):
        a = math.radians(angle - 90); lx, ly = math.cos(a) * ring, math.sin(a) * ring; tone = {}
        for gy in range(int(h / cell) + 1):
            for gx in range(int(w / cell) + 1):
                cx, cy = (gx + .5) * cell, (gy + .5) * cell; n = [0, 0, 0]
                for j in (-1, 0, 1):
                    for i in (-1, 0, 1):
                        x, y = int(cx + i * cell / 3), int(cy + j * cell / 3)
                        if 0 <= x < w and 0 <= y < len(normals) and normals[y][x]: n = [p + q for p, q in zip(n, normals[y][x])]
                if not any(n): continue
                n = unit(n); v = (lx - (cx - fx) * zoom, -(ly - (cy - fy) * zoom), .25 * radius); d = math.sqrt(sum(q * q for q in v))
                value = max(0, sum(p * q for p, q in zip(n, v)) / d) * max(0, 1 - d * d / radius ** 2) * 1.35
                tone[gx, gy] = math.floor(value * bands) / bands
        tones.append(tone)
    return [[(16, 14, 20, 255) if p[3] < 128 else
             tuple(min(255, int(p[i] * (ambient[i] + color[i] * tone.get((int(x / cell), int(y / cell)), 0)))) for i in range(3)) + (255,)
             for tone in tones for x, p in enumerate(art[y])] for y in range(h)]


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('name'); args.add_argument('--preview'); args.add_argument('--small'); args.add_argument('--write', action='store_true')
    args = args.parse_args()
    cfg = json.load(open(f'{HERE}/{args.name}/config.json')); target = f'{ART}/{args.name}/base_n.png'
    _, _, art = load(f'{ART}/{args.name}/base.png')
    if args.small:
        save(args.small, shrink(art, cfg['pixel'] * 2)); print('wrote', args.small)
    else:
        pixels = shrink(art, cfg['pixel']); normals = build(cfg, pixels, load(f'{HERE}/{args.name}/normal-start.png')[2])
        rows = full_size(normals, art, cfg['pixel'])
        if args.preview: save(args.preview, preview(cfg, pixels, normals)); print('wrote', args.preview)
        if args.write: save(target, rows); print('wrote', os.path.relpath(target))
        elif os.path.exists(target):
            old = load(target)[2]; print('pixels that differ from the map in the game:', sum(a != b for r, q in zip(rows, old) for a, b in zip(r, q)))
