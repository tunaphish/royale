# Rig scripts

## Setting up

`art.py`, `sigil.py` and `ring.py` need pillow, numpy and scipy; the rest is plain Python 3. Once:

```bash
python3 -m venv scripts/rigs/.venv && scripts/rigs/.venv/bin/pip install -r scripts/rigs/requirements.txt
```

## The order, for a new character

The whole way from an idea is the `/student` skill (`.claude/skills/student/`). The scripts' part:

| | Script | Makes |
|---|---|---|
| 1 | `art.py` | The rig's layers from the image tool's pictures, in `~/Documents/royale/art/<name>/rig/`, checked |
| 2 | `layers.py` | The game's art, normal maps and sway map, and the numbers for `src/data/rigs/<name>.ts` |
| 3 | `glow.py` | The eyes' glow |
| 4 | `sigil.py` | The sigil behind them |

`art.py`'s own top lists its commands. It reads `canvas` in `<name>/config.json`: where the head is on `front.png` (`hairTop` and `chin`, rows; `centre`, the column of the face's middle, just under the eyes). A few pixels of error there is a head that's a few pixels off everyone else's. `portrait.py` on its own, and `sway.py`, are for Rena's older kind of rig.

Each rig has a folder here with its settings (`config.json`) and the map its normal map starts from (`normal-start.png`). The art is in `src/assets/images/rigs/<name>/`.

How Rena's normal map (`base_n.png`) was made, and how to make the next one. `portrait.py` rebuilds it exactly.

## The look

A face is **three flat tones**: dark, middle, bright, with hard edges.

- **The middle tone is one clean piece** over the nose, mouth and chin.
- **The nose, mouth and eyes have no shape of their own.** They're only what's painted. Planes for the nose were tried: at this size they're a dark square on her face.
- **The shadow's edge curves down the cheek**, leaning out toward the jaw.
- **Hair breaks along the painted strands**, not in straight lines.

Two things make it: the map, and the light. `INDICATOR_LIGHT` has `bands: 2` (with the shadow, three tones). With the mood's three bands there's a fourth tone, and an edge down the middle of the face.

## Making one for a new character

1. **Measure the art's pixel** (`pixel`: how many image pixels one drawn pixel is; Rena's is 3) and write down the face's place (`framing` in `src/data/rigs/<name>.ts`).
2. **Copy `rena/config.json`** to `<name>/config.json` and fill it in. Everything but `pixel`, `face` and `scale` is in drawn pixels, and all but `origin` is measured from `origin`, the top left of a 128 x 128 box around the face:
   - `face`: the same as in `framing`. `scale`: game pixels per image pixel (`CLOSE_UP.head` x 800 / (chin - crown)).
   - `faceOutline`: around the face, bangs included. Only skin and the eyes inside it count as face.
   - `faceInner`: the part with no hair over it, where dark pixels (mouth, nose) are face too.
   - `eyes`: rows of `[y, first x, last x]` over the eyes and lashes, closed ones included, so blinks share the map.
   - `betweenEyes`, `tilt`: the middle of the face, and how far the eye line leans, in degrees.
   - `headCentre`, `headRadius`, `neck`, `strandsTo` (how far down hair follows its strands), `skin` (least red and green that count as skin).
3. **Make the base map**, for hair, clothes and body: `--small small.png` writes the art at half its drawn size. Run that through Sprite Fusion's normal map tool (free; `create_normal_map`, `opengl`, strength 1.5) and save the result as `<name>/normal-start.png`. Full size catches every line and lights in specks.
4. **Preview** with `--preview p.png`: the light from the right, left, lower right and above, with the game's own maths.
5. **`--write`**, then look at it in a fight and in dialogue.

## What to turn

In `face_normal`: `far` is where the dark side starts and `near` where the bright cheek starts, both from the middle of the face; a smaller `near` is a bigger bright patch. `ny` is up and down: its last value (-.3) is how dark the chin goes under a light from above. For hair, `.34` twice in `build`: the head's roundness, and how much strands break the edge.

## Swaying hair

`sway.py <name> <part>` draws a rig part's frames (`src/data/rigs/`) and a normal map for each, from the art and the map above. Rows of a lock slide sideways, more toward the tip; what they uncover is painted with the nearest skin, and lit as face.

1. In `<name>/config.json`, `sway.<part>` lists the locks: `outline` round each (from `origin`; skin inside it is left alone), `root` and `tip` (the row it's still at, and the row it moves most), `reach` (how far the tip goes, in drawn pixels) and `lag` (how far behind the others, 0 to 1 of a loop).
2. `--preview p.png` draws the eight frames side by side. Then run it without, and put the `x`, `y` it prints in `src/data/rigs/<name>.ts`.

`SWAY_MS` in `src/stage/rig/sway.ts` is the speed. Run it again whenever the art or its normal map changes: the frames are cut from both.

## A rig in layers

`layers.py <name>` puts a full-body character in the game: base, face parts, and hair in front and behind, from the finished layers outside the repo (`source` in `<name>/config.json`; how they're drawn is in `docs/living/RIG_ART.md`). It writes the art, the normal maps and the hair's sway map, and prints the numbers for `src/data/rigs/<name>.ts`. It takes about 20 seconds.

1. Fill in `<name>/config.json` as above, from `thief/`. `origin` is the top left of the 128 x 128 box around the face. `skinWarmth`: how much redder than green skin is, so pale cloth isn't taken for skin.
2. `art.py maps <name>` puts half-size copies of the layers side by side in `check/maps.png`. Run it through Sprite Fusion as in step 3 above, then `art.py maps <name> --split result.png` saves its pieces as `<name>/normal-start-<layer>.png`.
3. `hair.front` and `hair.back` have `columns`, the hair plan: `[x, root, tip, reach, lag]` on the canvas. Between columns it blends. `root` is the row that's still, `tip` the row that moves most, `reach` how far next to the others (0 to 1), `lag` how late (0 to 1 of a loop). `pad` is the room either side: at least 2.2 times the `reach` in `src/data/rigs/<name>.ts`.
4. How far, in pixels, is `hair.reach` in `src/data/rigs/<name>.ts`; how fast is `HAIR_SWAY_MS` in `src/stage/rig/hairSway.ts`; the wave and the swing from a blow are in `slideAt` in `src/fx/shaders/front.ts`.

Until the character is ready, `draft: true` keeps the rig to the FX lab.

## Glowing eyes

`glow.py <name>` paints a ring of light on each iris, open at the top, and a faint glow close around it, on black; the rest is her own eye. The game adds it over the lit art, so it shines in the dark. Keep it to the eyes: nothing further out on the face or hair, and no light is added to the scene. `glow-half.png`, `glow-hurt.png` and `glow-landed.png` are the same with whatever `eyes-half.png`, `face-hurt.png` or `face-landed.png` paints over cut out; closed eyes have no glow. Run it again when either changes.

1. In `<name>/config.json`, `glow` has `irises`: middle, radii and first row under the lash (from `origin`, in drawn pixels); `covers`: each frame that covers part of the eyes, with its `x`, `y` in `src/data/rigs/<name>.ts` (in the art's pixels); `rimMiddle`: the middle of the ring's lit part, in degrees (0 right, 90 down, 180 left), and `rimHalf`: how far it goes either way (135 is three quarters of the way round).
2. `--preview p.png` draws it over the darkened art. Then run it without, and put the `x`, `y` it prints in `src/data/rigs/<name>.ts`.

`HEAT` in the script is the ring's color, `HALO` the glow's tones and how far each reaches: amber, unless the config's `glow` has its own `heat` (six tones) and `halo` (three), like the thief's light purple. `repainted`: the frames paint the whole eye again, as `art.py`'s do, so the glow is cut by what they paint (lid, lash, iris) and not by where. `lidded`: the lash cuts across the iris, so no ring is drawn along the cut. The timing is in `src/data/rigs/eyeGlow.ts`.

## A technique behind them, and the ring's sigil

`sigil.py <name>` makes the sword that floats behind an enemy in a fight from white ink on nothing (`<name>/sigil.png`): dark glass, its normal map, its lines burning in the eyes' colors, and the bloom round them, in `src/assets/images/sigils/`. The blade's outline (`BLADE_SHAPE`) is measured from Rena's drawing; anyone else's `sigil` in `<name>/config.json` has its own: `solid` (outlines of what's metal), `flip`, `thicken` (thin strokes), `body` and `heat` (its colors). The thief's was made with `--size 1090`. Then add it to `SIGILS` in `src/data/sigils.ts`, with a light in its color in `src/data/fx.ts`. `ring.py` makes the sigil round the battle's ring from `ring.jpg`. Both need pillow, numpy and scipy, unlike the rest.
