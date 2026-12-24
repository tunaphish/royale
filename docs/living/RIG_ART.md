# Drawing a character rig

Every picture a rigged close-up needs, how to draw each one, and prompts for making them with an AI image tool instead.
The numbers come from Rena, the first rig (`images/rigs/rena/`), so a new character stands the same way she does in dialogue and in fights.

**What's different from Rena:** she's one picture with her hair painted on. New characters have a **bald base**, with the **hair on its own layers**, so it can move without repainting the face behind it.

> **The game can't show the hair layers yet.** Everything else here works today. See [What the code still needs](#what-the-code-still-needs) before drawing more than one character.

## The list

| # | File to deliver | What it is | Needed? |
|---|---|---|---|
| 1 | `design.png` | The finished character, hair on. A reference: never in the game | Yes |
| 2 | `base.png` | Bald, eyes open, mouth closed, dressed | Yes |
| 3 | `eyes-half.png` | Lids half down | Yes |
| 4 | `eyes-closed.png` | Eyes shut, relaxed | Yes |
| 5 | `mouth-half.png` | Mouth a little open | Yes |
| 6 | `mouth-open.png` | Mouth open, talking | Yes |
| 7 | `face-hurt.png` | A wince: eyes, brows and mouth together | Yes |
| 8 | `hair-back.png` | Hair behind the head, neck and shoulders | If any shows |
| 9 | `hair-front.png` | Bangs, side locks, anything in front of the face or body | Yes |
| 10 | `hair-front-1.png`, `-2`, … (same for `back`) | The hair moving, frame by frame | Later: the still hair works without it |

**You don't need to draw** breathing (the game moves the chest), the eye glow (`glow.py` paints it) or the normal maps (made from the finished art, below).

### How they stack

From back to front:

1. `hair-back`
2. `base`
3. eyes, mouth
4. `face-hurt` (while it's up, blinking and talking stop)
5. the eye glow, during a cast
6. `hair-front`, so bangs over an eye cover its glow too

Hair ornaments go on the hair layer they're tied to. Earrings go on the base.

## Rules for every picture

### Canvas

- **948 × 1659 px**, the same for every file, even one that's only a mouth. Never crop or move anything: files line up because they share a canvas.
- **One drawn pixel is a solid 3 × 3 block**, on a grid that starts at the top left. So you're really drawing at **316 × 553** and enlarging 3× with nearest neighbor. Drawing at 316 × 553 and handing that in is fine too.
- **PNG, 8-bit RGBA.** Every pixel is fully solid or fully see-through: no soft edges, no halo.

### Where things go

| | Enlarged (948 × 1659) | Drawn (316 × 553) | Down the canvas |
|---|---|---|---|
| Top of the hair (buns, ornaments and stray strands may go higher) | y 117 | y 39 | 7% |
| Top of the bald head | y 140 | y 47 | 8.5% |
| Eye line | y 433 | y 144 | 26% |
| Middle of the face, just under the eyes | x 474, y 468 | x 158, y 156 | 28% |
| Chin | y 602 | y 201 | 36% |
| Art has to reach | y 1659 | y 553 | 100% |

- **Hair top to chin is what sets her size in the game.** Keep it at 485 px (162 drawn).
- **A phone shows about x 61 to 887.** Hair and sleeves can go past that, but nothing important.
- **The message box and the fight's buttons cover everything below about y 950.** It still has to be drawn, right down to the bottom edge, but don't spend your time there.
- **A slight head tilt is fine.** It has to be exactly the same in every file.

### Light and color

The game lights the art as it plays, so the art must be **evenly lit**.

- Natural colors at normal brightness, with soft, low-contrast shading for form.
- No sunlight, rim light, glow, strong shine or color cast. Left and right equally bright.
- **No shadow from the hair on the base.** The hair moves; its shadow wouldn't.
- Keep the small white highlights in the eyes.

### Face

- Nose and mouth are a few painted pixels. The light won't shape them: they're only what you draw.
- Both irises whole on the base, with their lower edge showing, **even if the bangs will cover them.** The hair moves, and the glow is drawn round the iris.

## Each picture

### 1. Design

The finished character, hair on, in the final pose. Settle it before anything else, because every later file copies it.

### 2. Base

- Same pose, clothes and face as the design, with **no hair at all**: a smooth scalp in the skin's color, no hairline, stubble or shadow.
- Draw what the hair was hiding: forehead, both ears, the sides of the face, neck, shoulders and clothes.
- Eyes open, brows relaxed, mouth closed. Eyelashes and brows stay on the base.
- The base is only seen bald if the hair leaves a gap, but every gap shows it, so finish it properly.

### 3–4. Blink

Start from a copy of the base and change only the eyes.

- **Half:** the upper lash line comes down to the middle of the eye. What's left of the iris below it doesn't change.
- **Closed:** one dark lash line, curving gently down, low in the eye. Skin above it.
- Rena's fit in a 282 × 105 box round both eyes. Half is up for about 50 ms, closed for 90.

### 5–6. Mouth

From a copy of the base, change only the mouth.

- **Half:** a small dark opening. **Open:** taller, with a row of teeth at the top and a bit of tongue.
- Keep the corners where they are, so it doesn't slide as they talk. Rena's fit in 36 × 33.

### 7. Hurt

From a copy of the base, change the brows, eyes and mouth.

- Near eye squeezed shut, far eye narrowed, brows pulled down to the nose, teeth clenched.
- **Leave part of one iris showing,** so it can go on glowing if they're hit in the middle of a cast. If the bangs cover one eye, that's the one to shut.
- It's up for as little as 0.45 s, so make it bold. Don't move the head or change its outline.

More expressions work the same way: `face-<name>.png`, one picture each.

### 8–9. Hair, still

- Only hair and its ornaments. The rest of the canvas is see-through.
- **Front:** bangs, side locks, and locks lying over the shoulders. **Back:** everything behind the head and neck. If a lock goes from behind to in front, split it where it's hidden.
- **Overlap generously.** Carry the back hair on behind the head and shoulders, and the front hair up over the scalp to the crown. When it moves, there must be hair there, not a gap.
- **Bangs can cover part of the eyes.** Keep enough showing to read a blink and a wince: at least one eye mostly clear, or the lower half of both. The eyes under them are still drawn in full, on the base and in every eye frame.
- **Leave at least one brow mostly showing.** They're on the base, under the bangs, and they carry the expression.
- Draw locks as separate, clear shapes with a root and a tip. That's what sways.

### 10. Hair, moving

Get the still hair into the game first. It's frame 1's starting point, and the character is playable without the rest.

**By hand, for big movement:**

- **Draw at 316 × 553,** full canvas, one file per frame. Don't draw on the enlarged version.
- **Rough it first.** Block the hair in as flat shapes, play the loop, and only then draw the strands. Changing the movement after that means redrawing everything.
- **8 to 12 frames** for a loop, the last leading back into the first. Rena's are up for 280 ms each; big movement wants about 80 to 120 ms.
- **Keep a calm loop and a gust apart.** The calm one is what's up nearly all the time, behind reading and fighting. A gust plays once, and starts and ends on the calm loop's first frame.
- Roots stay on the scalp. The movement travels down each lock, so tips arrive a frame or two after the middle, and swing past before settling.
- Keep each lock's length, volume and color. Move by whole drawn pixels.
- **Keep the frame's important shapes inside the canvas,** tips included: the edge cuts off anything past it.
- **Front and back hair move together,** with the same number of frames, the back one a little less and a little later.
- **Watch the eyes.** Bangs that swing across them shouldn't hide both at once for more than a frame or two.
- Check every frame over the base **and** over `face-hurt`: big swings show parts of the scalp, ears and neck that the still hair never does.

**From the still drawing, for a small sway:** a script slides each lock sideways, more toward the tip, and makes the frames and their normal maps. This is how Rena's bangs move. It's good for a couple of drawn pixels each way, not for big movement, but it can fill in until the hand-drawn frames are ready.

## Normal maps

They tell the light which way each part faces. Make them last: any change to the art means making them again.

| For | How |
|---|---|
| Base | `scripts/rigs/portrait.py` with Sprite Fusion, as in [its README](../../scripts/rigs/README.md). The face is one smooth shape, with nothing for the nose, eyes or mouth |
| Hair, still | Sprite Fusion's normal map tool, from a copy at half the drawn size (158 × 276), then enlarged |
| Hair, moving | One for each frame, so the light moves with it. Don't make them by hand: this needs a script (see [What the code still needs](#what-the-code-still-needs)) |
| Eyes, mouth, hurt | None: they use the base's |

## Making them with an AI tool

### How it works

1. **Output 1024 × 1792 PNG** (or the tool's nearest 4:7 size). It's the same shape as our canvas.
2. **Make them in order:** design, base, then everything else. Attach the picture each prompt says to.
3. **Edit, don't generate.** After the design, use the tool's edit mode, with a mask if it has one. A new picture never lines up.
4. **Ask for a flat green background,** not transparency. Tools often fake transparency or leave soft edges, and green can be cut out cleanly. If the character has green on them, use magenta (`#FF00FF`) in every prompt.
5. **Shrink it to 316 × 553** with nearest neighbor and enlarge it 3×. AI "pixels" are rarely on a true grid; this puts them on one.
6. **Cut out the green,** and check that no edge pixel is tinted.
7. **Lay it over the base** at half opacity. If the head moved or changed size, throw it away and run it again: nudging it never quite works.

**For the eyes, mouth and hurt face, small changes elsewhere don't matter:** only that area is cut out and used.

**Moving hair is the hard one.** Image tools redraw the strands every time, so frames made one by one flicker. If you try a generator that makes animation, give it the still hair on green and check that:

- the roots and canvas don't drift, and the last frame leads back into the first
- locks keep their number, shape and color from frame to frame
- frames survive being shrunk to 316 × 553 without crawling edges

Even one that fails can be good **motion reference** to draw over.

### The rules block

Paste this at the end of **every** prompt below.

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

### Prompt 1: design

**For a student, use the one in [`CHARACTER_ART.md`](CHARACTER_ART.md#6-rig-pose) instead:** it works from finished concept art and has a pose with personality. This one is for starting from words alone.

Attach: a style reference, if you have one (`rigs/rena/base.png` works). Fill in the brackets.

```text
Create a character sprite for a 2D visual novel game. If an image is attached, match only its drawing style, not its character.

CHARACTER
- [name], an adult [woman/man], [two or three words on their manner]
- Hair: [color, length, bangs, side locks, ornaments and which side they're on]
- Eyes: [color]. Brows: [color, shape]
- Clothes: [each piece and its colors]

EXPRESSION
- Calm, neutral, looking at the viewer. Both eyes fully open, mouth closed

HAIR (it will be split into separate layers)
- Bangs and locks are distinct, clearly outlined shapes with visible roots and tips
- [Bangs clear of both eyes / Bangs partly cover the eye on the left of the image]. At least one eye and one eyebrow stay mostly visible
- No wispy or semi-transparent strands

FRAMING
- One character facing the viewer, head upright or tilted very slightly
- Top of the hair 7% down from the top edge. Only ornaments or buns go higher
- Eyes 26% down, chin 36% down
- Face centered horizontally, about 24% of the canvas width
- Shoulders about 75% of the canvas width
- Arms relaxed at the sides, hands out of frame or hidden
- Body and clothes continue solidly to the bottom edge, ending at mid-thigh, with no fade or gap
- Nothing cut off at the top, left or right
```

The rules block says to match the attached image's framing. For this prompt only, delete that line.

### Prompt 2: base

Attach: the design.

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

Attach: the **base**. Mask: both eyes.

```text
Edit the attached image. Change only the eyes: the character is halfway through a blink.

- The upper eyelids are lowered halfway. The upper lash line moves down to the middle of each eye, keeping its shape and thickness
- Only the lower half of each iris and eye white shows below it, unchanged
- Smooth skin-colored eyelid above the lash line
- If the head is tilted, the eyes keep the same tilt

Everything else stays exactly the same, pixel for pixel: eyebrows, nose, mouth, blush, bald head, face outline, clothes. The character stays bald: hair is a separate layer.
```

### Prompt 4: eyes closed

Attach: the **base**, not the half-closed one. Mask: both eyes.

```text
Edit the attached image. Change only the eyes: both are closed, in the middle of a relaxed blink.

- Each eye is one dark lash line, curving gently downward, resting where the lower half of the open eye was
- Smooth skin-colored eyelid above it
- No iris, pupil, eye white or highlight visible
- If the head is tilted, the eyes keep the same tilt

Everything else stays exactly the same, pixel for pixel: eyebrows, nose, mouth, blush, bald head, face outline, clothes. The character stays bald: hair is a separate layer.
```

### Prompt 5: mouth half open

Attach: the **base**. Mask: the mouth.

```text
Edit the attached image. Change only the mouth: it is slightly open, partway through a word.

- A small, dark opening, about a third as tall as it is wide
- The corners of the mouth stay exactly where they are
- The jaw and chin do not move

Everything else stays exactly the same, pixel for pixel: eyes, eyebrows, nose, blush, bald head, face outline, clothes. The character stays bald: hair is a separate layer.
```

### Prompt 6: mouth open

Attach: the **base**. Mask: the mouth. Use prompt 5 with these lines instead of the first two bullets:

```text
- Open in mid-speech, about half as tall as it is wide: dark inside, a thin row of upper teeth, a little tongue at the bottom
- The corners of the mouth stay where they are, and the opening grows downward
```

Change its first line to "it is open, in the middle of a word."

### Prompt 7: hurt

Attach: the **base**. Mask: the face from above the brows to under the mouth.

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

Attach: the **design**, and the **base** as a second image if the tool takes two.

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

Attach: the **design**.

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
| The base has hair, stubble or a hairline | "Completely bald. Remove all remaining hair and any darker area on the scalp. Change nothing else." |
| Bald scalp shows around the front hair | "Extend the hair over the entire top of the head. Change nothing else." |
| A face or mannequin under the hair | "Replace everything that is not hair with flat #00FF00." |
| Sunlight, shine or shadows | "Remove all directional light, bright patches and cast shadows. Even, neutral light only. Change nothing else." |
| Soft or green edges | Cut in one more drawn pixel, or fix the edge by hand |
| It won't draw the face alone | Send a crop of the face from the base, enlarged by a whole number, and put the result back at the same spot |

## Before you hand it in

- [ ] Every file is 948 × 1659 (or 316 × 553), and nothing is cropped
- [ ] Zoomed in, every drawn pixel is one solid 3 × 3 block
- [ ] No half-see-through pixels, and no green left on the edges
- [ ] Hair top at y 117, chin at y 602, art down to the bottom edge
- [ ] Flicking between the base and each face file, only the eyes, mouth or brows change
- [ ] All layers stacked look like the design, with no scalp or gaps showing
- [ ] The base has both eyes and brows finished, under the bangs too
- [ ] With the hair on, half-closed, closed and hurt each still read at phone size
- [ ] Moving hair: no gaps on any frame, roots still, and the loop has no jump
- [ ] No light, shine or shadow from any one side

Put them together in one folder named after the character. Cutting the parts out, measuring where they go and making the glow is the code side's job.

## Where they end up

For whoever puts them in the game. Each rig has a folder, `src/assets/images/rigs/<name>/`, named after the character's key.

| Picture | In the game |
|---|---|
| Base | `base.png`, `base_n.png` |
| Eyes, mouth, hurt | `<part>-<frame>.png`, cut to where they differ from the base |
| Glow | `glow.png`, `glow-half.png`, `glow-hurt.png` |
| Hair | Not settled: see below |

Where the parts and the face are goes in `src/data/rigs/<name>.ts`, listed in `index.ts` there. From then on the character uses the rig everywhere. Keep their picture in `characters/`: it's what shows if a rig image is missing.

## What the code still needs

- **Hair layers.** A rig draws its parts over the base, and the only hair part is `bangs`. It needs hair in front and hair behind, each with its own frames, normal maps and timing, and a gust that plays once.
- **The glow under the hair.** It's added on top of everything now, so it would shine through bangs over an eye. The hair in front has to cover it, on every frame.
- **Hair frames at drawn size.** Enlarged, a full-canvas frame and its normal map take about 12.6 MB of memory: 150 MB for twelve, too much for a phone. At 316 × 553 it's about 1.4 MB, or 17 MB for twelve.
- **Normal maps for hand-drawn hair.** A script that makes one from each frame's strands, the same way every time, or the light will flicker.
- **The normal map scripts.** `portrait.py` expects the hair to be painted on the base, and `sway.py` cuts its locks out of the base too. Both need to work from separate layers.
- **A tool to cut the parts out.** Rena's were cut with a one-off script that isn't in the repo.
