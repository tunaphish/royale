"""Makes the sigil round the battle's ring (`scenes/battle/RingSigil.ts`) from the drawing in ring.jpg (black ink on white).

  python3 scripts/rigs/ring.py

Needs pillow, numpy and scipy. Writes images/sigils/ring.png: how much ink (red), how much glow around it (green), and how
hot the ink is (blue). Its middle is the ring's, and its half width is REACH times the ring's radius.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/assets/images/sigils/ring.png')
# in the drawing: its middle, and the inner and outer circles' radii across and down
MIDDLE, INNER, OUTER = (369, 501), (175, 171), (239, 229)
# the ring runs through the middle of the band; past the band, spikes are this much shorter, to stay on a phone
BAND = (0.86, 1.15)
SPIKES = 0.42
REACH = 1.75
# drawn pixels across, and texture pixels to each
SIZE, BLOCK, FINE = 392, 2, 4

art = np.asarray(Image.open(f'{HERE}/ring.jpg').convert('L')).astype(float)
art[:, 725:] = 255  # the scan's edge
ink = nd.gaussian_filter(np.clip((200 - art) / 150, 0, 1), .8)

n = SIZE * FINE
at = (np.arange(n) + .5) / n * 2 * REACH - REACH
x, y = np.meshgrid(at, at)
r = np.hypot(x, y); ux, uy = x / r, y / r
# from the ring's radii to the drawing's: in the band, stretched between the two circles; outside it, spikes shortened
t = (r - BAND[0]) / (BAND[1] - BAND[0])
slope = (OUTER[0] - INNER[0])
def radius(i):
    inside, outside = INNER[i], OUTER[i]
    return np.where(t < 0, inside + t * slope, np.where(t <= 1, inside + t * (outside - inside), outside + (t - 1) * slope / SPIKES))
drawn = nd.map_coordinates(ink, [MIDDLE[1] + uy * radius(1), MIDDLE[0] + ux * radius(0)], order=1, cval=0)
drawn = drawn.reshape(SIZE, FINE, SIZE, FINE).mean((1, 3))
mask = drawn > .3
labels, count = nd.label(mask, np.ones((3, 3)))
mask &= ~np.isin(labels, [i + 1 for i in range(count) if (labels == i + 1).sum() < 5])

inside, outside = nd.distance_transform_edt(mask), nd.distance_transform_edt(~mask)
halo = np.zeros(mask.shape)
for reach, level in [(5, .3), (3, .6), (1.5, 1)]: halo[(outside > 0) & (outside <= reach)] = level
hot = np.where(mask, np.clip(nd.maximum_filter(inside, 5) / 3, .35, 1), 0)
out = (np.dstack([mask * 1., halo, hot]) * 255).astype('uint8')
Image.fromarray(out).resize((SIZE * BLOCK,) * 2, Image.NEAREST).save(OUT, optimize=True)
