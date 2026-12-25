"""Makes the sounds that aren't straight from a pack: src/assets/audio/sfx/{wind,crickets-near,blade-fire,sword-draw,lights-out}.wav

  scripts/rigs/.venv/bin/python scripts/sounds/make.py

The wind and `lights-out` are made here from nothing;
crickets-near and blade-fire are the game's own `crickets` and `fire`, louder; the rest are cut from the CC0 pack in ~/Documents/royale/sounds/
(RPG Sound Pack by artisticdude). macOS only: `afconvert` reads them. Needs scripts/rigs/requirements.txt.
"""
import os, subprocess, tempfile, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/assets/audio/sfx')
PACKS = os.path.expanduser('~/Documents/royale/sounds/audition')
HZ = 44100
random = np.random.default_rng(7)


def read(name, folder_=PACKS):
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{HZ}', '-c', '1', f'{folder_}/{name}', f'{folder}/a.wav'], check=True)
        w = wave.open(f'{folder}/a.wav'); a = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    loud = np.flatnonzero(abs(a) > abs(a).max() * .02)
    return a[loud[0]:loud[-1]]


def slowed(a, speed): return np.interp(np.arange(0, len(a) - 1, speed), np.arange(len(a)), a)


def write(name, a, peak):
    a = a / abs(a).max() * peak
    w = wave.open(f'{OUT}/{name}.wav', 'wb'); w.setparams((1, 2, HZ, 0, 'NONE', '')); w.writeframes((a * 32767).astype('<i2').tobytes()); w.close()
    print(f'{name}: {len(a) / HZ:.2f}s, rms {np.sqrt((a ** 2).mean()):.3f}')


def band(seconds, low, high):
    """Noise between two pitches. Made whole from its spectrum, so its end runs into its start: it loops without a seam."""
    n = int(seconds * HZ); hz = np.fft.rfftfreq(n, 1 / HZ)
    shape = 1 / (1 + (low / np.maximum(hz, 1)) ** 4) / (1 + (hz / high) ** 4)
    a = np.fft.irfft(np.fft.rfft(random.standard_normal(n)) * shape, n); return a / a.std()


# wind: a low bed, and a thinner whistle that comes and goes. Every swell is a whole number of turns, so it loops
t = np.arange(12 * HZ) / HZ; turn = 2 * np.pi * t / 12
gust = .55 + .25 * np.sin(turn + 1) + .2 * np.sin(3 * turn)
write('wind', band(12, 180, 520) * gust + band(12, 700, 1100) * .28 * np.clip(gust - .35, 0, None) ** 1.5, .5)

def looped(a, start, seconds, over=1.0):
    """A piece of a recording that loops: its end fades into what comes before its start."""
    i, n, m = int(start * HZ), int(seconds * HZ), int(over * HZ); out = a[i:i + n].copy(); up = np.sqrt(np.linspace(0, 1, m))
    out[-m:] = out[-m:] * up[::-1] + a[i - m:i] * up; return out


# the game's own crickets and fire, which are quiet recordings, close enough to hear under a song (their clicks rounded off)
for name, source, start, push in (('crickets-near', 'crickets.mp3', 3, 2), ('blade-fire', 'fire.wav', 5, 4)):
    a = looped(read(source, OUT), start, 10); write(name, np.tanh(a / abs(a).max() * push), .6)

# the draw, slow and lower, over the ring of the metal
draw, ring = slowed(read('rpg/battle_sword-unsheathe3.wav'), .55), slowed(read('rpg/inventory_metal-ringing.wav'), .8)
a = np.zeros(int(1.6 * HZ)); a[:len(draw)] += draw; at = int(.35 * HZ); a[at:][:len(ring)] += ring * .25
write('sword-draw', a, .9)

# a low hit that falls away, with enough above the bass for a phone's speaker
t = np.arange(int(1.8 * HZ)) / HZ; pitch = 62 + 95 * np.exp(-t * 9); wave_ = np.sin(2 * np.pi * np.cumsum(pitch) / HZ)
a = (np.tanh(wave_ * 2.2) + .25 * band(1.8, 150, 600) * np.exp(-t * 7)) * np.exp(-t * 2.6) * np.minimum(t / .006, 1)
write('lights-out', a, .9)
