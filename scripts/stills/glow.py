"""Paints the light that wavers in a still (`glow` in src/data/stills.ts), on black: images/stills/<key>_glow.png.

  scripts/rigs/.venv/bin/python scripts/stills/glow.py fire <key> <left> <top> <right> <bottom>    what burns is in this box: it blooms, and everything lit orange wavers with it
  scripts/rigs/.venv/bin/python scripts/stills/glow.py glint <key> <x> <y> <reach>                 a flash of light on metal

In the still's own pixels. Needs scripts/rigs/requirements.txt.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

STILLS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/images/stills')
PIXEL = 3


def blocky(light):
    """In drawn pixels, like the art."""
    h, w = light.shape[:2]
    y, x = (np.arange(h) // PIXEL * PIXEL + 1).clip(0, h - 1), (np.arange(w) // PIXEL * PIXEL + 1).clip(0, w - 1)
    return light[y][:, x]


kind, key, *at = sys.argv[1:]
art = np.asarray(Image.open(f'{STILLS}/{key}.png').convert('RGB')).astype(float)
light = np.zeros_like(art)
if kind == 'fire':
    left, top, right, bottom = map(int, at)
    r, g, b = art[..., 0], art[..., 1], art[..., 2]
    warm = (r > 170) & (r - b > 110)
    light[warm] = art[warm] * .6
    hot = np.zeros(warm.shape); hot[top:bottom, left:right] = (warm & (g > 120))[top:bottom, left:right]
    for sigma, color in ((10, (255, 170, 70)), (34, (220, 80, 20)), (80, (120, 34, 10))):
        bloom = nd.gaussian_filter(hot, sigma); bloom = np.floor(bloom / bloom.max() * 5) / 5
        light = np.maximum(light, bloom[..., None] * np.array(color) * .9)
else:
    x0, y0, reach = map(int, at)
    y, x = np.mgrid[:art.shape[0], :art.shape[1]]; dx, dy = abs(x - x0), abs(y - y0)
    star = np.maximum(1 - (dx / reach + dy / (reach * .07)), 1 - (dy / reach + dx / (reach * .07))).clip(0)
    halo = (1 - np.hypot(dx, dy) / (reach * .6)).clip(0) ** 2 * .5
    light = np.floor(np.maximum(star, halo) * 6)[..., None] / 6 * np.array((255, 236, 220))
Image.fromarray(blocky(light).clip(0, 255).astype('uint8')).save(f'{STILLS}/{key}_glow.png', optimize=True)
print('wrote', f'{key}_glow.png')
