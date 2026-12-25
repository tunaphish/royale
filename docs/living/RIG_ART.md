# Drawing a character rig

Every picture a rigged character needs, how to draw each one, and prompts for making them with an AI image tool instead.

**Characters are drawn whole, head to feet, once.** The game's camera zooms: in on the face to talk, out to the whole body when the moment wants it. So the face needs close-up detail, and the legs and shoes are really seen.

**Rena is out of date.** She was the first rig, cut off at mid-thigh with her hair painted on. She stays in the game as she is until she's redrawn to these rules. Copy her drawing style and how detailed her face is, not her canvas or her layers.

> **The game shows full-body rigs with hair layers in the FX lab** (`?scene=FxLab&art=thief`, the rig tab's `full body`). The thief is the first; her fight shows her as a close-up. Zooming in stories and fights isn't built: see [What the code still needs](#what-the-code-still-needs).

## The list

| # | File to deliver | What it is | Needed? |
|---|---|---|---|
| 1 | `design.png` | The finished character, head to feet, hair on. A reference: never in the game | Yes |
| 2 | `base.png` | The whole body, dressed, bald, eyes open, mouth closed | Yes |
| 3 | `eyes-half.png` | Lids half down | Yes |
| 4 | `eyes-closed.png` | Eyes shut, relaxed | Yes |
| 5 | `mouth-half.png` | Mouth a little open | Yes |
| 6 | `mouth-open.png` | Mouth open, talking | Yes |
| 7 | `face-hurt.png` | A wince: eyes, brows and mouth together | Yes |
| 7b | `face-landed.png` | How they look when their blow has just hurt the player | Yes, for every new character. Rena has none yet |
| 8 | `hair-back.png` | Hair behind the head, neck and shoulders | If any shows |
| 9 | `hair-front.png` | Bangs, side locks, anything in front of the face or body | Yes |
| 10 | `hair-sway.png` | How far and how late each part of the hair moves. A script makes it from the [hair plan](CHARACTER_ART.md#plan-the-split) | Yes, but you don't draw it |

Files 1, 2, 8, 9 and 10 use the full canvas. Files 3 to 7b use the [face tile](#the-face-tile).

**You don't need to draw** breathing (the game moves the chest), the eye glow (`glow.py` paints it) or the normal maps (made from the finished art, below).

### How they stack

From back to front:

1. `hair-back`
2. `base`
3. eyes, mouth
4. `face-hurt` or `face-landed` (while one is up, blinking and talking stop)
5. the eye glow, during a cast
6. `hair-front`, so bangs over an eye cover its glow too

Hair ornaments go on the hair layer they're tied to. Earrings go on the base.

## Rules for every picture

### Canvas

- **640 × 1440 px**, the whole figure. Never crop or move anything: files line up because they share a canvas.
- **One drawn pixel is one pixel.** Hand files in at that size, not enlarged. To look at them, enlarge by a whole number with nearest neighbor.
- **PNG, 8-bit RGBA.** Every pixel is fully solid or fully see-through: no soft edges, no halo.

### Where things go

| | On the canvas (640 × 1440) | On the face tile (316 × 553) |
|---|---|---|
| Top of the hair (buns, hats, ornaments and stray strands may go higher) | y 120 | y 39 (7%) |
| Top of the bald head | y 128 | y 47 (8.5%) |
| Eye line | y 225 | y 144 (26%) |
| Middle of the face, just under the eyes | x 320, y 237 | x 158, y 156 (28%) |
| Chin | y 282 | y 201 (36%) |
| Soles of the feet | y 120 + 162 × their height in heads | not on it |

- **The head is the same size for everyone:** hair top to chin is 162 px. That keeps every close-up alike.
- **Height comes from the feet.** 6.5 heads tall puts the soles at y 1173, 7 at y 1254, 7.5 at y 1335 and 8, the tallest that fits, at y 1416. Zoomed out with their feet on the same ground, a tall character stands taller.
- **Everything is finished, down to the shoes,** with see-through space under and around them. No ground and no shadow.
- **Keep the outline inside the canvas,** hair, sleeves and props too. At 640 wide, arms can't stretch straight out to the sides.
- **A slight head tilt is fine.** It has to be exactly the same in every file.

### The face tile

A window onto the canvas, 316 × 553, with its top left corner at **x 162, y 81**. It runs from above the hair to about mid-thigh, the same framing Rena has.

The eyes, mouth and hurt face are drawn on it, because an image tool can't draw a good face on a whole body. A picture made on the tile goes back onto the canvas at that corner, and never anywhere else.

### What each zoom shows

| Shot | What's in view | So |
|---|---|---|
| **Close** (talking, as now) | Head to about the ribs (canvas y 400). The message box covers the rest | The face, hair, collar and shoulders carry the character |
| **Fight** (as now) | A little further back | The same, with room for effects |
| **Full** | All of them, only if the message box is out of the way | The silhouette and pose have to read. Drawn pixels are shrunk to a bit over half size, so fine patterns shimmer |

When the game uses each shot, and whether there are others, isn't decided.

### Light and color

The game lights the art as it plays, so the art must be **evenly lit**.

- Natural colors at normal brightness, with soft, low-contrast shading for form.
- No sunlight, rim light, glow, strong shine or color cast. Left and right equally bright.
- **No shadow from the hair on the base,** and none on the ground. The hair moves; its shadow wouldn't.
- Keep the small white highlights in the eyes.

### Face

- Nose and mouth are a few painted pixels. The light won't shape them: they're only what you draw.
- Both irises whole on the base, with their lower edge showing, **even if the bangs will cover them.** The hair moves, and the glow is drawn round the iris.

## Each picture

### 1. Design

The finished character, head to feet, hair on, in the final pose. Settle it before anything else, because every later file copies it.

- **One pose for every zoom.** Close up, the head angle, gaze and shoulders do the work. Zoomed out, the stance does.
- **Hands, legs and feet are really seen.** Draw them as carefully as the clothes.
- **Weight on the feet,** both or one, so they look planted when the background is behind them.
- **Keep the face, neck and upper chest clear.** The chest rises as they breathe.

### 2. Base

- Same pose, clothes and face as the design, down to the shoes, with **no hair at all**: a smooth scalp in the skin's color, no hairline, stubble or shadow.
- Draw what the hair was hiding: forehead, both ears, the sides of the face, neck, shoulders and clothes. Long hair hides a lot: draw the back, arms and legs behind it too.
- Eyes open, brows relaxed, mouth closed. Eyelashes and brows stay on the base.
- The base is only seen bald if the hair leaves a gap, but every gap shows it, so finish it properly.

### 3–4. Blink

Start from a copy of the base's face tile and change only the eyes.

- **Half:** the upper lash line comes down to the middle of the eye. What's left of the iris below it doesn't change.
- **Closed:** one dark lash line, curving gently down, low in the eye. Skin above it.
- Rena's fit in a 94 × 35 box round both eyes. Half is up for about 50 ms, closed for 90.

### 5–6. Mouth

From a copy of the base's face tile, change only the mouth.

- **Half:** a small dark opening. **Open:** taller, with a row of teeth at the top and a bit of tongue.
- Keep the corners where they are, so it doesn't slide as they talk. Rena's fit in 12 × 11.

### 7. Hurt

From a copy of the base's face tile, change the brows, eyes and mouth.

- Near eye squeezed shut, far eye narrowed, brows pulled down to the nose, teeth clenched.
- **Leave part of one iris showing,** so it can go on glowing if they're hit in the middle of a cast. If the bangs cover one eye, that's the one to shut.
- It's up for as little as 0.45 s, so make it bold. Don't move the head or change its outline.

### 7b. Their blow landed

From the same copy, change the brows, eyes and mouth. It's up for about a second each time they hurt the player, so players see it as often as the wince.

- **It's the character's own, not always a grin.** The thief is smug: a brow up and a lopsided smirk. Someone stern might let one corner of the mouth give; someone kind might wince for you. Decide it in the [brief](CHARACTER_ART.md#1-brief).
- Change at least two of brows, eyes and mouth, or it won't be noticed in a fight.
- Leave part of both irises showing, for the glow.

More expressions work the same way: `face-<name>.png`, one picture each.

### 8–9. Hair, still

- Only hair and its ornaments. The rest of the canvas is see-through.
- **Front:** bangs, side locks, and locks lying over the shoulders. **Back:** everything behind the head and neck. If a lock goes from behind to in front, split it where it's hidden.
- **Overlap generously.** Carry the back hair on behind the head and shoulders, and the front hair up over the scalp to the crown. When it moves, there must be hair there, not a gap.
- **Bangs can cover part of the eyes.** Keep enough showing to read a blink and a wince: at least one eye mostly clear, or the lower half of both. The eyes under them are still drawn in full, on the base and in every eye frame.
- **Leave at least one brow mostly showing.** They're on the base, under the bangs, and they carry the expression.
- Draw locks as separate, clear shapes with a root and a tip. That's what sways.

### 10. Hair, moving

**By default the game moves the still hair,** as it does breathing: while lighting it, it slides each row of hair pixels sideways. One drawing per layer, no frames.

- **The sway map** is an image over the hair layers, made by `scripts/rigs/layers.py` from the hair plan (`columns` in the character's `config.json`). It says how far each pixel moves (nothing at the root, most at the tip) and how late (tips trail the middle). It changes across the head, so the hair doesn't slide as one solid wig.
- **Whole drawn pixels only,** so it stays crisp. The normal map slides with it, so the light does too.
- **Front and back hair move together,** the back a little less and a little later.
- **Being hit pushes harder:** the same map, one big swing that dies down.
- **Start small:** a few pixels for bangs, more for a braid or ponytail. Far enough sideways and a lock looks stretched, because it slides and doesn't turn.
- Check the widest swing each way over the base **and** over `face-hurt`: no gaps, and never both eyes hidden.

It can't flip, lift, or cross the face. Draw those as one special picture for the moment.

#### Frames by hand, only if the sway can't do it

The exception, for one character or one moment that's worth 8 to 12 drawings.

- **Draw on the full canvas, 640 × 1440,** one file per frame. Only the part where the hair is goes in the game, so hair to the knees costs more memory than a bob.
- **Rough it first.** Block the hair in as flat shapes, play the loop, and only then draw the strands. Changing the movement after that means redrawing everything.
- **8 to 12 frames** for a loop, the last leading back into the first. Rena's are up for 280 ms each; big movement wants about 80 to 120 ms.
- **Keep a calm loop and a gust apart.** The calm one is what's up nearly all the time, behind reading and fighting. A gust plays once, and starts and ends on the calm loop's first frame.
- Roots stay on the scalp. The movement travels down each lock, so tips arrive a frame or two after the middle, and swing past before settling.
- Keep each lock's length, volume and color. Move by whole drawn pixels.
- **Keep the frame's important shapes inside the canvas,** tips included: the edge cuts off anything past it.
- **Front and back hair move together,** with the same number of frames, the back one a little less and a little later.
- **Watch the eyes.** Bangs that swing across them shouldn't hide both at once for more than a frame or two.
- Check every frame over the base **and** over `face-hurt`: big swings show parts of the scalp, ears and neck that the still hair never does.

Rena's bangs are frames too, made by a script (`sway.py`) from her painted hair. New characters use the sway map instead.

## Normal maps

They tell the light which way each part faces. Make them last: any change to the art means making them again.

| For | How |
|---|---|
| Base, hair | `scripts/rigs/layers.py` with Sprite Fusion, as in [its README](../../scripts/rigs/README.md#a-rig-in-layers). The face is one smooth shape, with nothing for the nose, eyes or mouth |
| Hair, moving | None of its own: the still hair's map slides with it |
| Eyes, mouth, hurt | None: they use the base's |

## Making them from whole pictures

**The way to do it:** four images, as the thief's rig was made. Each picture is the whole figure (or the whole head), edited from finished concept art, and `scripts/rigs/art.py` does the rest: it cuts out the green, puts everything on the canvas, matches the colors to the design and says if something moved.

It needs a head at least 162 px tall (hair top to chin) in `front.png`, which a 1024 × 1536 full body has. If it's smaller, use [the tiles](#making-them-from-tiles).

| | Picture | Attach, in this order | Save as | Then run |
|---|---|---|---|---|
| | The head measured: `canvas` in `scripts/rigs/<name>/config.json` | | | `art.py place` |
| A | Bald base | `front.png`, `head.png` | `raw/base.png` | `art.py place`, `art.py ask` |
| B | All six faces | `ask/faces.png`, `reference-sheet.png` | `raw/faces.png` | `art.py faces` |
| C | Front hair | `ask/with-hair.png`, `ask/bald.png` | `raw/hair-front.png` | `art.py hair-front`, `art.py check` |
| D | Back hair | `front.png`, `raw/base.png` | `raw/hair-back.png` | `art.py hair-back`, `art.py check` |

Everything is in `~/Documents/royale/art/<name>/`. `check` draws `check/whole.png` (design, rig, back hair) and `check/faces.png` (each face with the hair on, and the hair nudged 3 px each way).

**`front.png` settles every argument.** Where the back hair is in plain view, the script uses the design's own pixels, so a braid the tool half forgot comes back by itself. What it can't put back is hair that was hidden, so look at that part.

**If the script says a head moved or a layer is off,** make that picture again. Nudging it never quite works. If hair in front reaches below the chin's level by more than a little, make its square bigger: `frontHair: [x, y, side]` in `canvas` (the thief's is 192, 96, 256).

### Prompt A: bald base

```text
Edit the FIRST attached image. Remove all of the character's hair: [bangs, side locks, back hair, the braid, and every ornament tied to it]. This is the bottom layer of a layered game sprite: the hair is a separate layer placed on top later, so the character must be completely bald here. The second image shows the same face larger, for detail only: do not use its framing.

DRAW WHAT THE HAIR WAS HIDING
- Both eyes and both eyebrows complete and fully visible, matching the visible ones in style, color and size
- A smooth, bald scalp in the same skin color with a natural skull shape, its top slightly lower than the top of the hair was
- No hairline, stubble, scalp shadow, cap or wig
- The whole forehead, both ears, sides of the face, neck, collar, [the shoulder, sleeve and clothes the hair was covering], finished in full detail

KEEP EXACTLY THE SAME
- Canvas 1024x1536 portrait, framing, scale, pose, head angle and the position of every part. Do not re-center, crop, zoom or rotate
- The face: eyes, lashes, brows, nose, [the mouth as it is], skin color
- [Every garment, the hands, props, shoes], all colors
- The detailed modern anime pixel-art style with crisp stepped edges and thin dark outlines
- Even, neutral lighting. No new shadows or glow

BACKGROUND
- One flat, solid #00FF00 green, including every gap [between arm, body and legs]. Hard edges, no halo, no green on the character, no ground, no shadow

No text, no extra figures.
```

### Prompt B: all six faces

```text
Edit the FIRST attached image. It is a 1536x1024 grid, 3 columns by 2 rows, of six IDENTICAL 512x512 close-ups of the same bald character's face. They are animation frames for a game sprite. Repaint ONLY the eyes, brows or mouth in each cell, as listed. The second image shows the same character's expressions, for how their [smug] and pain faces look: do not copy its layout, hair or framing.

CELLS
1. Top left, THEIR BLOW LANDED: [how they look when they've just hurt the player, by what brows, eyes and mouth do. The thief: smug, the brow on the right of the picture raised high in an arch, the other flat and low, upper lids lowered so the lower half of each iris shows, a wide lopsided smirk rising to the right with a sliver of teeth]. Clear at a small size
2. Top middle, HALF BLINK: only the eyes change. Both upper lash lines come down to the middle of each eye; the lower half of each iris still shows, unchanged; smooth skin-colored lid above. Brows and mouth unchanged
3. Top right, EYES CLOSED: only the eyes change. Each eye is one dark lash line curving gently downward, low in the eye, smooth skin-colored lid above, no iris or white. Relaxed. Brows and mouth unchanged
4. Bottom left, MOUTH HALF OPEN: only the mouth changes. A small dark opening at the same place, corners where they are. Eyes and brows unchanged
5. Bottom middle, MOUTH OPEN: only the mouth changes. Open and talking, taller than the half-open one, a row of upper teeth and a bit of tongue, corners where they are, chin does not move. Eyes and brows unchanged
6. Bottom right, HURT: a bold wince. The eye on the [left] of the picture squeezed tightly shut, the eye on the [right] narrowed with part of its iris still showing, brows pulled hard down toward the nose, mouth wider with clenched teeth bared. Clearly pain, bigger than on the sheet. No tears, sweat or blood

IN EVERY CELL, KEEP EXACTLY THE SAME
- The head: its outline, size, position, angle, ears, chin, neck and collar. Nothing moves, not even by a pixel
- The bald head: no hair, no hairline
- Skin color, nose, line weight, the crisp stepped-edge pixel-art style with visible square pixels, the flat even lighting
- The flat green background, the grid, and the exact 1536x1024 canvas. No borders, gutters, labels or text
```

The eye that shuts when they're hurt is the one the bangs cover more.

### Prompt C: front hair

```text
Edit the FIRST attached image (square). Keep ONLY the character's FRONT HAIR and erase everything else to flat solid #00FF00 green. The result is one layer of a layered game sprite: it will be laid over the SECOND image, which is the same character bald in exactly the same position, so alignment matters more than anything.

KEEP: FRONT HAIR, exactly as in the first image, same place, size, shape, color and strands
- The whole top of the head from the crown down, covering the entire bald scalp of the second image down to the ears on both sides
- [The bangs, and where they fall]
- [The side locks and outer locks, down to their tips]

ERASE TO GREEN
- The face, forehead skin, eyes, eyebrows, ears, neck, clothes and the background
- [Every bit of hair behind the neck]: that is a separate layer
- Every gap between locks where skin or background showed: green shows through

DRAWING
- Close any gap over the scalp with more hair of the same kind: no bald skin may show above the forehead when it is laid over the second image
- Each lock is a clean, solid shape with a dark outline, a root and a tip. No wispy, blurred or see-through strands
- Both eyes stay as visible as they are in the first image. Do not add bangs
- Same detailed modern anime pixel-art style: crisp stepped edges, visible square pixels, [hair color] with the same soft band of shine, flat even lighting
- No shadow of the hair, no skin, no eyes, no face, no head shape drawn

Same square canvas, framing and scale as the first image: do not re-center, crop or zoom. Hard edges against the green, no halo, no green tint on the hair. No text.
```

### Prompt D: back hair

```text
Edit the FIRST attached image. Keep ONLY the character's BACK HAIR and erase everything else to flat solid #00FF00 green. The result is the rearmost layer of a layered game sprite: it goes BEHIND the SECOND image, which is the same character bald in exactly the same position, so alignment matters more than anything.

KEEP: BACK HAIR, exactly as in the first image, same place, size, shape, color and strands
- [The braid, ponytail or loose hair: where it starts, where it runs, where it ends, and what's tied to it]
- A solid mass of hair behind the neck and the lower back of the head, which it grows out of

COMPLETE WHAT THE BODY WAS HIDING
- [It is ONE continuous, unbroken shape. Where the shoulder and sleeve covered it, draw the missing part, with an even width]
- Behind the head, fill the space solidly from ear to ear, from the middle of the head down to the nape, about as wide as the bald head in the second image but never wider. No head, face or neck shape cut out of it

ERASE TO GREEN
- The face, skin, ears, bangs, side locks, loose locks at both sides of the head, neck, every piece of clothing, arms, legs, shoes and the background

DRAWING
- Same detailed modern anime pixel-art style: crisp stepped edges, visible square pixels, thin dark outlines, [hair color], muted shine, flat even lighting
- Clean solid edges, no wispy loose strands, no shadows on or from anything

Same 1024x1536 portrait canvas, framing and scale as the first image: do not re-center, crop or zoom. Hard edges against the green, no halo, no green tint. No text.
```

## Making them from tiles

**Only if the whole-picture way can't work:** the head in the full body is too small, or the face came out rough.

### How it works

A tool can't draw a whole body and a close-up face in one picture: the face gets too few pixels. So the figure is made once for the pose, then redrawn in **tiles**, each an enlarged piece of it.

| Tile | Where on the canvas | Size | Ask the tool for |
|---|---|---|---|
| Face | x 162, y 81 | 316 × 553 | 1024 × 1792 (or its nearest 4:7) |
| Top | x 0, y 0 | 640 × 640 | its largest square |
| Middle | x 0, y 400 | 640 × 640 | its largest square |
| Bottom | x 0, y 800 | 640 × 640 | its largest square |

1. **Make the whole figure** (prompt 1). Shrink it with nearest neighbor until hair top to chin is 162 px, and place it on the canvas by the table above.
2. **Redraw it tile by tile** (prompt 1b): the face first, then top, middle and bottom. Cut each tile from the canvas **after** the last one is pasted in, so it continues from finished art.
3. **Shrink each result to the tile's size** with nearest neighbor and paste it at its corner. The face tile always goes on top. AI "pixels" are rarely on a true grid; this puts them on one.
4. **Fix the joins by hand,** or ask Claude. The tiles overlap by 240 px, so put the join along a fold or a hem.
5. **That's `design.png`.** Make the base from it (prompt 2) on the face tile, and on any other tile with hair in it.
6. **Eyes, mouth and hurt face:** the face tile only.
7. **Hair:** the face tile, and any other tile the hair reaches.

For every tile:

- **Edit, don't generate.** Use the tool's edit mode, with a mask if it has one. A new picture never lines up.
- **Ask for a flat green background,** not transparency. Tools often fake transparency or leave soft edges, and green can be cut out cleanly. If the character has green on them, use magenta (`#FF00FF`) in every prompt.
- **Cut out the green,** and check that no edge pixel is tinted.
- **Lay it over the picture it came from** at half opacity. If the body moved or changed size, throw it away and run it again: nudging it never quite works.

**For the eyes, mouth and hurt face, small changes elsewhere don't matter:** only that area is cut out and used.

**All six faces fit in one image** here too: [prompt B](#prompt-b-all-six-faces) in place of prompts 3 to 7.

**Don't make moving hair with an image tool.** It redraws the strands every time, so the frames flicker. The game [sways the still hair](#10-hair-moving) instead.

### The rules block

Paste this at the end of **every** prompt below. It's written for the face tile. For the square tiles, change `Portrait, 1024x1792` to `Square` and `316x553` to `640x640`.

```text
THIS IS A LAYERED GAME ASSET
- This picture is one layer of a character. Other layers are stacked on it at exactly the same position, so alignment matters more than anything else
- Keep the canvas, framing, scale, pose and head angle identical to the attached image. Do not re-center, crop, zoom or rotate

CANVAS
- Portrait, 1024x1792, one character, no border

PIXEL ART
- Detailed modern anime pixel art with clearly visible pixels
- Looks like a 316x553 sprite enlarged with nearest-neighbor: every art pixel is a solid, single-color square, the same size everywhere, on one grid
- Crisp stepped edges. Thin dark outlines. Color changes built from pixel clusters
- No blur, airbrushing, anti-aliasing, gradients or smooth vector look

NEUTRAL LIGHTING (the game adds all the light later)
- Lit evenly from every direction, like a soft overcast day. Left and right equally bright
- Natural colors at normal brightness, with only gentle, low-contrast shading for form
- No sunlight, rim light, backlight, glow, bloom, strong shine or color cast
- No shadows cast by one part onto another

BACKGROUND
- One flat, solid #00FF00 green everywhere the layer is empty, including every gap
- Hard edges against the green: no soft edge, halo, green tint or drop shadow
- No green on the character

DO NOT INCLUDE
Scenery, particles, text, interface, watermark, checkerboard, extra characters or multiple views.
```

### Prompt 1: the whole figure

**For a student, use the one in [`CHARACTER_ART.md`](CHARACTER_ART.md#5-rig-pose) instead:** it works from finished concept art and has a pose with personality. This one is for starting from words alone.

Attach: a style reference, if you have one (`rigs/rena/base.png` works). Fill in the brackets.

```text
Create a full-body character sprite for a 2D visual novel game. If an image is attached, match only its drawing style, not its character or framing.

CHARACTER
- [name], an adult [woman/man], [two or three words on their manner]
- Build: [height in heads] heads tall, [figure], natural shoulders, natural neck length
- Hair: [color, length, bangs, side locks, ornaments and which side they're on]
- Eyes: [color]. Brows: [color, shape]
- Clothes: [each piece and its colors, shoes included]

EXPRESSION
- Calm, neutral, looking at the viewer. Both eyes fully open, mouth closed

HAIR (it will be split into separate layers)
- Bangs and locks are distinct, clearly outlined shapes with visible roots and tips
- [Bangs clear of both eyes / Bangs partly cover the eye on the left of the image]. At least one eye and one eyebrow stay mostly visible
- No wispy or semi-transparent strands

POSE
- [stance], weight clearly on the feet, head upright or tilted very slightly
- Hands away from the face, neck, hair and upper chest. Exactly two arms and two hands

FRAMING
- The whole figure from the top of the hair to the soles of the shoes, centered, as large as fits
- Empty space on every side. Nothing cut off
- Seen straight on at chest height: no low or high camera angle, no foreshortening
- No ground, no shadow under the feet
```

In the rules block, delete the line about matching the attached image's framing and the line about the 316x553 sprite.

### Prompt 1b: a tile

Attach: the tile, cut from the canvas and enlarged with nearest neighbor to the size you ask for. For the face, attach `head.png` too, if there is one.

```text
The attached image is an enlarged piece of a larger game sprite, so it looks rough. Redraw it cleanly with more detail, as one piece of the same sprite. [The second image shows the same character's face: match it exactly.]

KEEP EXACTLY THE SAME
- The position, size, angle and outline of every shape. Everything that touches an edge of the image still touches it at the same place
- The pose, clothes, colors and expression

IMPROVE
- [Face: eyes, lashes, brows, mouth and locks of hair, clear and finely drawn]
- [Top / middle / bottom: folds, seams, hands, fastenings, shoes, each material's texture]

Do not complete the figure, add anything outside this piece, or center it.
```

### Prompt 2: base

Attach: the design's face tile. If the hair reaches another tile, do that one too, with only the lines that apply to it.

```text
Edit the attached image. Remove all of the character's hair and hair ornaments. This is the bottom layer of a layered sprite: the hair is a separate layer that will be placed on top, so the character must be completely bald here.

REMOVE
- All hair: bangs, side locks, back hair, loose strands, and every ornament tied to the hair

DRAW WHAT THE HAIR WAS HIDING
- Both eyes and both eyebrows complete and fully visible, including any part the bangs were covering. Match the visible eye's style, color and size
- A smooth, bald scalp in the same skin color, with a natural skull shape. The top of the bald head is 8.5% down from the top edge, slightly lower than the hair was
- No hairline, stubble, scalp shadow, cap or wig
- The whole forehead, both ears, the sides of the face, the neck, the shoulders and all the clothing, finished in full detail

KEEP EXACTLY THE SAME
- Every visible part of the face: eyes, eyelashes, eyebrows, nose, mouth, blush and skin color
- Pose, body, clothes, position and size
```

### Prompt 3: eyes half closed

Attach: the **base**'s face tile. Mask: both eyes.

```text
Edit the attached image. Change only the eyes: the character is halfway through a blink.

- The upper eyelids are lowered halfway. The upper lash line moves down to the middle of each eye, keeping its shape and thickness
- Only the lower half of each iris and eye white shows below it, unchanged
- Smooth skin-colored eyelid above the lash line
- If the head is tilted, the eyes keep the same tilt

Everything else stays exactly the same, pixel for pixel: eyebrows, nose, mouth, blush, bald head, face outline, clothes. The character stays bald: hair is a separate layer.
```

### Prompt 4: eyes closed

Attach: the **base**'s face tile, not the half-closed one. Mask: both eyes.

```text
Edit the attached image. Change only the eyes: both are closed, in the middle of a relaxed blink.

- Each eye is one dark lash line, curving gently downward, resting where the lower half of the open eye was
- Smooth skin-colored eyelid above it
- No iris, pupil, eye white or highlight visible
- If the head is tilted, the eyes keep the same tilt

Everything else stays exactly the same, pixel for pixel: eyebrows, nose, mouth, blush, bald head, face outline, clothes. The character stays bald: hair is a separate layer.
```

### Prompt 5: mouth half open

Attach: the **base**'s face tile. Mask: the mouth.

```text
Edit the attached image. Change only the mouth: it is slightly open, partway through a word.

- A small, dark opening, about a third as tall as it is wide
- The corners of the mouth stay exactly where they are
- The jaw and chin do not move

Everything else stays exactly the same, pixel for pixel: eyes, eyebrows, nose, blush, bald head, face outline, clothes. The character stays bald: hair is a separate layer.
```

### Prompt 6: mouth open

Attach: the **base**'s face tile. Mask: the mouth. Use prompt 5 with these lines instead of the first two bullets:

```text
- Open in mid-speech, about half as tall as it is wide: dark inside, a thin row of upper teeth, a little tongue at the bottom
- The corners of the mouth stay where they are, and the opening grows downward
```

Change its first line to "it is open, in the middle of a word."

### Prompt 7: hurt

Attach: the **base**'s face tile. Mask: the face from above the brows to under the mouth.

```text
Edit the attached image. Change only the eyebrows, eyes and mouth: the character has just been hit and winces in pain.

- The eye on the left of the image is squeezed tightly shut: one thick, dark, slanted lash line, with one or two short creases
- The eye on the right of the image is narrowed, with the lower part of its iris still clearly visible
- Both eyebrows are pulled down toward the nose. Remove the old eyebrows completely
- The mouth is a small grimace with clenched teeth, its corners pulled down
- Bold and readable at a small size

Everything else stays exactly the same, pixel for pixel: nose, blush, bald head, face outline, head angle, clothes. No blood, bruises, tears or sweat. The character stays bald: hair is a separate layer.
```

If their head faces the other way, or bangs cover the eye on the right, swap left and right: the eye that's nearer, or covered, is the one that shuts.

### Prompt 8: front hair

Attach: the **design**'s face tile, and the **base**'s as a second image if the tool takes two. If this hair reaches another tile, do that one too.

```text
Edit the attached image of the finished character. Keep only the hair that is in FRONT of the face and body, and replace everything else with flat #00FF00 green. This is the top layer of a layered sprite: it will be placed over a bald version of the same character.

KEEP, in exactly the same position, size, shape and color
- Bangs, including any over the eyes, side locks, and any locks lying over the shoulders or chest
- The hair covering the top and front of the head, up to the crown
- Ornaments tied to this hair

REPLACE WITH GREEN
- Face, eyes, eyebrows, ears, skin, neck, body and clothes
- All hair behind the head, neck and shoulders
- Every gap between locks where skin or clothes were showing

COMPLETE IT
- Each lock is a whole shape from root to tip
- The hair covers the whole top of the head with no holes, so no bald scalp can show
- No face, head, mannequin or skin drawn under the hair
```

### Prompt 9: back hair

Attach: the **design**'s face tile. If this hair reaches another tile, do that one too.

```text
Edit the attached image of the finished character. Keep only the hair that is BEHIND the head, neck and body, and replace everything else with flat #00FF00 green. This is the bottom layer of a layered sprite: the character's head and body will be placed on top of it.

KEEP, in exactly the same position, size, shape and color
- All hair visible behind the head, neck, shoulders and arms
- Ornaments tied to this hair

COMPLETE IT
- Continue the hair behind where the head, neck and shoulders were, as one solid mass with no hole in the shape of the body
- Slightly darker and simpler in the middle, where it will be covered

REPLACE WITH GREEN
- Face, skin, body and clothes
- Bangs, side locks and any hair in front of the face or body
```

### If it goes wrong

| What you see | Say or do |
|---|---|
| The head moved or changed size | Run it again from the base. Use a mask |
| It drew a whole figure instead of the tile | "This is a crop. Keep everything cut off at the edges exactly where it is." |
| A tile doesn't meet the one above | Cut it again from the canvas with the finished tile pasted in, so more of the join is already right |
| Head too big or legs too short, zoomed out | Fix it in the whole figure and start the tiles again. Tiles can't change proportions |
| The base has hair, stubble or a hairline | "Completely bald. Remove all remaining hair and any darker area on the scalp. Change nothing else." |
| Bald scalp shows around the front hair | "Extend the hair over the entire top of the head. Change nothing else." |
| A face or mannequin under the hair | "Replace everything that is not hair with flat #00FF00." |
| Sunlight, shine or shadows | "Remove all directional light, bright patches and cast shadows. Even, neutral light only. Change nothing else." |
| Soft or green edges | Cut in one more drawn pixel, or fix the edge by hand |
| It won't draw the face alone | Send a crop of the face from the base, enlarged by a whole number, and put the result back at the same spot |

## Before you hand it in

- [ ] The design, base and hair are 640 × 1440, the face pictures 316 × 553, and nothing is cropped
- [ ] Every drawn pixel is one pixel, with none bigger or smaller than the rest
- [ ] No half-see-through pixels, and no green left on the edges
- [ ] Hair top at y 120, chin at y 282, soles where their height puts them
- [ ] Hands, legs and shoes are finished, with no ground or shadow
- [ ] No joins between tiles show, close up or zoomed out
- [ ] It looks right at three sizes: the face alone, head to ribs, and the whole figure 480 px tall
- [ ] Flicking between the base and each face file, only the eyes, mouth or brows change
- [ ] All layers stacked look like the design, with no scalp or gaps showing
- [ ] The base has both eyes and brows finished, under the bangs too
- [ ] With the hair on, half-closed, closed and hurt each still read at phone size
- [ ] Moving hair, at its widest swing each way: no gaps, and the roots stay still
- [ ] No light, shine or shadow from any one side

Put them together in one folder named after the character. `art.py check` finds most of what's on this list that a script can see. Cutting the parts out, measuring where they go and making the glow is the code side's job.

## Where they end up

For whoever puts them in the game. Each rig has a folder, `src/assets/images/rigs/<name>/`, named after the character's key.

| Picture | In the game |
|---|---|
| Base | `base.png`, `base_n.png` |
| Eyes, mouth, hurt | `<part>-<frame>.png`, cut to where they differ from the base |
| Glow | `glow.png`, `glow-half.png`, `glow-hurt.png`, `glow-landed.png` |
| Hair, front and back | `hair.png` (side by side), `hair_n.png`, `hair-sway.png` |

Where the parts and the face are goes in `src/data/rigs/<name>.ts`, listed in `index.ts` there. From then on the character uses the rig everywhere. Keep their picture in `characters/`: it's what shows if a rig image is missing.

## What the code still needs

- **A camera for the stage.** The stage has one fixed close-up for stories (`CLOSE_UP`) and one for fights (`FIGHT_CLOSE_UP`). It needs shots it can move between smoothly, a way for stories to ask for one (a tag), and somewhere for the message box to go in a full shot. Effects aimed at the character have to follow.
- **Clean shrinking.** A full shot draws the art smaller than it was made, which can make fine lines shimmer as they breathe or zoom.
- **Rena, redrawn** to the full canvas with hair layers. Until then the game has to show both kinds.
- **A tool to join the tiles.** Not needed when the head in the full-body picture is already 162 px or more, as the thief's was.
