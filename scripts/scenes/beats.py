"""The beats of a song, to cut a scene on: `<seconds> (<how strong, 0 to 1>)`, and how loud each second is, to find the drop.

  scripts/rigs/.venv/bin/python scripts/scenes/beats.py <song> [until, in seconds]

<song> is a file name in src/assets/audio/music, without its ending. macOS only (`afconvert`). Needs scripts/rigs/requirements.txt.
"""
import glob, os, subprocess, sys, tempfile, wave
import numpy as np

HZ, HOP, SIZE = 44100, 441, 2048
MUSIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/audio/music')
found = glob.glob(f'{MUSIC}/{sys.argv[1]}.*')
if not found: sys.exit(f'no song {sys.argv[1]} in {MUSIC}')
until = float(sys.argv[2]) if len(sys.argv) > 2 else 30
with tempfile.TemporaryDirectory() as folder:
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{HZ}', '-c', '1', found[0], f'{folder}/a.wav'], check=True)
    w = wave.open(f'{folder}/a.wav'); a = np.frombuffer(w.readframes(int(HZ * until)), '<i2') / 32768
heard = np.array([np.log1p(50 * abs(np.fft.rfft(a[i:i + SIZE] * np.hanning(SIZE)))) for i in range(0, len(a) - SIZE, HOP)])
rise = np.maximum(np.diff(heard, axis=0), 0).sum(1); rise /= rise.max()
beats = [(i, rise[i]) for i in range(8, len(rise) - 8) if rise[i] == rise[i - 8:i + 9].max() and rise[i] > .4]
print('beats:', '  '.join(f'{(i + 1) * HOP / HZ + SIZE / 2 / HZ:.2f} ({s:.1f})' for i, s in beats))
print('loudness, second by second:', ' '.join(f'{np.sqrt((a[i:i + HZ] ** 2).mean()):.2f}' for i in range(0, len(a) - HZ + 1, HZ)))
