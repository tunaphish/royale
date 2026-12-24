# Making a student

Everything a new student needs, from first idea to a character that blinks and talks in the game, with prompts to paste into ChatGPT.
This doc covers the design. [`RIG_ART.md`](RIG_ART.md) covers the rig pictures: sizes, layers and their prompts.

## The steps

| # | Step | You end with | Go on when |
|---|---|---|---|
| 1 | [Brief](#1-brief) | Half a page of words | You can say the design in one sentence |
| 2 | [Explore](#2-explore) | 3 to 6 rough full bodies | One silhouette is clearly them |
| 3 | [Refine](#3-refine) | One full body, `concept.png` | Nothing left to change about the outfit |
| 4 | [Game style](#4-game-style) | The same full body in Rena's style, `front.png` | Next to Rena, they look like the same game |
| 5 | [Reference sheets](#5-reference-sheets) | Back, side, head, details, expressions | You could draw them from any angle without guessing |
| 6 | [Rig pose](#6-rig-pose) | `design.png`, framed for the game | It passes the phone check |
| 7 | [Base and face](#7-base-and-face) | Bald base, blink, mouth, hurt | Flicking between them, only the face changes |
| 8 | [Hair layers](#8-hair-layers) | Front hair, back hair, and later their moving frames | Stacked on the base, they look like `design.png` |
| 9 | [Into the game](#9-into-the-game) | A character who moves | They blink, talk and wince in dialogue and a fight |

**Don't start a step early.** A change to the outfit at step 3 is one picture. From step 7 on it's all of them.

## Design rules

### The world

- **Modern dark academia:** a war academy, where clans send their children to learn magic and duel.
- **JRPG class design, Final Fantasy above all.** Each student is a class (knight, thief, mage, witch), and you should be able to name it from the silhouette.
- **Persona 5 and Jujutsu Kaisen for how far to push the uniform.** Everyone wears the same one, and everyone has made it theirs.
- **Modern fashion, not costume.** Cybersigilism, angelcore, what people wear on TikTok now. Evoke the class with clothes someone could buy today: fishnet for chainmail, a stiff leather jacket for plate.

### The baseline uniform

What everyone starts from:

- Stiff black cloak with notched lapels, thin pale-pink piping and two round buttons
- Star-and-laurel crest on a shield
- White collared shirt, striped tie
- Pleated skirt or trousers

**Keep two or three traces of it** (the piping, the crest, the white shirt), so they still belong to the school.

### The order to design in

Each step has to work before you go on to the next.

1. **Shape.** Replace or recut the uniform's layers until the black silhouette alone says who they are. Look for one contrast: the knight is a soft, fitted figure inside a hard jacket.
2. **Texture.** Give each layer a material that says something: leather, mesh, knit, fur, starched cotton. Two blacks next to each other need two textures.
3. **Color.** Change as little as possible. The school is black, white and pale pink; one accent each is plenty.
4. **Adornment, last.** Jewelry, sigils, belts, pins: one or two, small, on a design that already works without them.

**The test:** take off every accessory. If they stop being the class, go back to shape.

### Body, pose and face

- **Their build is part of the design.** Decide height, shoulders and proportions on purpose. Image tools drift toward tall, long-necked and wide-shouldered.
- **The pose shows personality.** Never a stiff, straight-on stance with the arms hanging, in the rig either.
- **Pick one resting expression, and make it specific.** "Stern, but wants to see you do well" is useful. "Cool" isn't. It's the face players see most, so keep it quiet and save big feelings for the expression sheet.
- **Give them something their own on the head:** hair shape, makeup, a mole. On a phone, the face and shoulders are most of what shows.

### Design for the rig from the start

- **Hair:** a few large, clear locks with a root and a tip. No wisps. They're what sways.
- **Eyes:** at least one eye and one brow mostly clear, so blinks and winces read.
- **Mouth:** nothing over it. Lip color has to match in every mouth picture.
- **What matters goes high.** The message box covers everything from about the bottom of the ribs down. Skirt, legs and boots only show in full-body art.
- **Small patterns turn to noise.** Mesh, stripes and stitching have to be readable at 316 × 553.

### Mistakes already made

| It looked | Because | So |
|---|---|---|
| Overdesigned | Armor, straps and papers were added on top | Change the layers, then stop |
| Like a costume | The class was drawn literally | Find the modern garment that does its job |
| Too formal, no class | It was only well-cut clothes | Bring in a texture with an attitude |
| Like a spiderweb | Thorn sigils were thin and symmetrical | Build a sigil round one bold shape, or leave it out |
| Cardboard shoulders | The prompt said "stiff", "square", "box" | Ask for natural, sloping shoulders, and stiffness in the hem and folds |
| Giraffe neck | The chin was up, and the figure 8+ heads tall | Level head, short neck, height given in heads |
| Shirt clinging under the bust | The tool's default | "One taut plane from the fullest point straight down to the waistband" |
| Too happy, or too angry | "Almost smiling" and "stern" were taken too far | Describe the mouth and brows, not the feeling |

## 1. Brief

Fill this in before drawing anything. It goes into the prompts below.

```text
NAME, AGE:        [adult, 18 or over]
CLASS:            [knight, thief, mage…]
IN ONE SENTENCE:  [who they are to the player]
HOW THEY FIGHT:   [their trick in battle, and what it should look like]
CLAN, FACTION:    [if it shows]

SILHOUETTE:       [one contrast: soft/hard, long/short, tight/huge]
UNIFORM CHANGES
  Cloak:          [kept / recut / replaced with…]   Texture:
  Shirt:                                            Texture:
  Bottom:                                           Texture:
  Shoes:
  Left from the uniform: [piping, crest…]
MODERN GARMENT THAT STANDS FOR THE CLASS:
ACCENT COLOR:     [one]
ADORNMENT:        [two at most]

BUILD:            [height in heads, shoulders, figure]
HAIR:             [color, shape, bangs, locks]
FACE:             [eyes, brows, lips, makeup, marks]
RESTING FACE:     [mouth: … brows: … lids: …]
POSE:             [what the body does, and what it says about them]
```

## 2. Explore

Loose and fast, style ignored. Change the **idea** each time, not the details.

Attach: the uniform sheet. Run it once per idea.

```text
Full-body character concept art, head to toe, for a modern dark academia war academy. JRPG class design in the spirit of Final Fantasy, with a school uniform altered as boldly as in Persona 5 or Jujutsu Kaisen.

The attached image is the school's baseline uniform. Design one student who has made it their own.

WHO: [name], an adult of [age]. Class: [class]. [One sentence]
IDEA: [the silhouette contrast, and the modern garment that stands for the class]

HOW TO DESIGN IT
- Change the uniform's own layers: recut or replace them with a different shape and texture. That alone should say [class]
- Modern clothes someone could wear today. No armor, no fantasy costume
- Keep [piping / crest / white shirt] from the uniform
- Colors: black, white, [accent]
- At most two small accessories. No weapons or props

BUILD: [height in heads], natural shoulders, natural neck length
POSE: [pose]. Not a stiff front-on stance
EXPRESSION: [mouth, brows, lids]

Plain light background. One figure, feet visible, empty space around them. No text.
```

**Choose by shape:** shrink them to thumbnails, or fill them with black. Pick the one you can still name.

## 3. Refine

Attach: the picture you picked. Change **one to three things at a time**, and say what stays.

```text
Edit the attached character. Change only this:
- [change]
- [change]

Keep everything else the same: face, hair, build, pose, the rest of the outfit, drawing style, framing.
```

If three edits in a row don't fix something, start a new picture from the brief with the fix written in. Edits of edits get softer and drift.

**Done when** the accessory test passes and there's nothing left to say about the clothes. Save it as `concept.png`.

## 4. Game style

Attach: `concept.png`, and Rena as the game draws her (`src/assets/images/rigs/rena/base.png`).

```text
Redraw the character in the first image in the drawing style of the second image.

FROM THE FIRST IMAGE: who they are, build, outfit, pose. Ignore how it is drawn.
FROM THE SECOND IMAGE: only the drawing style. Not her face, hair, clothes, blush or expression.

STYLE
- Detailed modern anime pixel art with clearly visible square pixels, all one size on one grid, like a small sprite enlarged with nearest-neighbor
- Crisp stepped edges, thin dark outlines tinted by the color beside them
- Soft shading built from pixel clusters in a few close tones
- Hair as clear locks of fine strands with a band of shine. Large, detailed eyes; a small, simple nose and mouth
- Black clothes need visible mid-tones, so their folds show
- No ink lines, hatching, paper texture, blur or airbrushing

EXPRESSION: [mouth, brows, lids]
Full body, feet visible. Even, neutral light. Plain background. No text.
```

A full body leaves few pixels for the face, so judge the face at step 5. Save it as `front.png`.

## 5. Reference sheets

Attach `front.png` to every one. Make them **one at a time**: a sheet with everything on it gets every part a little wrong.

End each prompt with:

```text
Exactly the same character, outfit, colors, proportions and pixel-art style as the attached image. Even, neutral light, plain background, no text or labels.
```

| File | Ask for |
|---|---|
| `back.png` | "The same character from directly behind, full body, same height. Show the back of the hair, how it's tied, and the back of the [jacket], [bottom] and shoes." |
| `side.png` | "The same character in side profile, full body, standing naturally. Show the outline of the hair, the jacket's depth and the shoes." |
| `head.png` | "Head and shoulders, close up, in the same three-quarter angle, with the resting expression: [mouth, brows, lids]. Show the eyes, makeup, hairline and every lock of hair clearly." |
| `head-back.png` | "Head only, from behind and from the side, showing how the hair is tied." |
| `expressions.png` | "Six head-and-shoulders drawings in two rows of three, same angle and size: resting, talking, amused, angry, surprised, wincing in pain. Keep each one restrained and in character." |
| `hair.png` | "The hair on its own in three drawings: only the hair in front of the face and body, only the hair behind the head and body, and both together. Every lock a separate, clearly outlined shape with a root and a tip." |
| `details.png` | "Close-ups, evenly spaced: [the crest], [a fastening], [the main texture], [jewelry], [shoe]. Each large and clear." |
| `layers.png` | "The outfit's pieces laid out flat and separate, front view: [each piece]." |

**Check them against each other:** the same crest on the same side, the same number of buttons, the same shoe height. The back view is invented, so decide whether you like it. It isn't automatically right.

**Colors:** pick them from `front.png` by hand and keep a short list (skin, hair, eyes, lips, each cloth: base, shadow, light). Tools drift, and this list settles it.

## 6. Rig pose

The one drawing the whole rig is made from: closer, and framed for a phone.

- **Three-quarter or tilted is fine.** The same pose has to hold in every later file, so choose one they'd stand in all day.
- **Leave the face, neck and upper chest clear.** No hands near the mouth or hair, and nothing crossing the chest, which rises as they breathe.
- **Put the personality high:** head angle, shoulders, gaze. Anything below the ribs is behind the message box.

Attach: `front.png` and `head.png`. Add [the rules block](RIG_ART.md#the-rules-block) to the end, without its line about matching the attached image's framing. Use this in place of prompt 1 in `RIG_ART.md`.

```text
Create this character's sprite for a 2D visual novel game. The attached images are the same character: match their face, hair, outfit, colors and pixel-art style exactly.

POSE
- [pose], [facing slightly left / right], shoulders relaxed
- Hands and arms away from the face, neck, hair and upper chest

EXPRESSION
- [mouth: closed…, brows, lids], looking at the viewer. Both eyes open

HAIR (it will be split into separate layers)
- Clear, outlined locks with visible roots and tips. No wispy or see-through strands
- At least one eye and one eyebrow mostly visible

FRAMING
- Top of the hair 7% down from the top edge. Only a bun or ornament goes higher
- Eyes 26% down, chin 36% down
- Face centered horizontally, about 24% of the canvas width
- Body and clothes continue solidly to the bottom edge, ending at mid-thigh
- Nothing important within 7% of the left or right edge
```

**The phone check:** cover everything below 57% of the height and shrink it to a phone's width. You should still know who they are, what class they are and what mood they're in.

Save it as `design.png`.

## 7. Base and face

The prompts are in [`RIG_ART.md`](RIG_ART.md). In this order:

1. **Put `design.png` on the grid:** 316 × 553, then enlarged 3× to 948 × 1659, both with nearest neighbor. Do this first, or nothing after it lines up.
2. `base.png`: **bald**, eyes open, mouth closed (prompt 2)
3. `eyes-half.png`, `eyes-closed.png` (prompts 3 and 4)
4. `mouth-half.png`, `mouth-open.png` (prompts 5 and 6)
5. `face-hurt.png` (prompt 7)

Always edit from the **base**, never from another edit. Lay each one over the base at half opacity: if the head moved, throw it away.

## 8. Hair layers

The hair is drawn apart from the character, so it can move without repainting the face behind it.

### Plan the split

On a copy of `design.png`, before making anything:

1. **Color each lock** by where it goes: in front of the face and body, or behind them. A bun is usually back hair, with the hair combed over the skull in front.
2. **Cut a lock that goes from behind to in front** where something hides the cut, like under the jaw or an ear.
3. **Mark each lock's root and tip,** and how far it should swing. Long side locks move most, blunt bangs a little, a bun hardly at all.
4. **Look for what a swing uncovers:** scalp, ear, neck, collar. It has to be finished on the base, or covered by more hair.

### Make the still layers

1. `hair-front.png`: bangs, side locks, the top of the head, anything over the shoulders (prompt 8)
2. `hair-back.png`: everything behind the head, neck and shoulders (prompt 9). Skip it if none shows
3. Put both on the grid and cut out the green, as in [`RIG_ART.md`](RIG_ART.md#how-it-works)

Both keep the full canvas and never move on it.

### Check them

Stack back hair, base, front hair.

- [ ] It looks like `design.png`, with no scalp or gaps
- [ ] Nudge the front hair 3 drawn pixels left, then right: no bald edge, no hole
- [ ] Hide the base: the back hair is one solid mass, with no body-shaped hole
- [ ] Swap in each eye picture and `face-hurt.png`: they still read under the bangs
- [ ] No skin, face or shadow is left in either hair picture

### Make it move

Do this after the still layers are right.

- **A small sway needs no drawing.** A script can slide each lock, using the roots, tips and swings from your plan.
- **Big movement is drawn by hand:** 8 to 12 frames, front and back together, named `hair-front-1.png`, `hair-back-1.png` and so on. The rules are in [`RIG_ART.md`](RIG_ART.md#10-hair-moving). Image tools redraw the strands every time, so their frames flicker: use them as motion reference at most.

**The game can't show hair layers yet.** Keep making them this way. The code gets built when the first student's still layers are ready, so there's real art to test it with.

## 9. Into the game

Claude's part. Hand over the folder, hair plan included, and it will:

- build the hair layers into the game, the first time (what's missing is in [`RIG_ART.md`](RIG_ART.md#what-the-code-still-needs))
- make the small sway from the still hair
- cut the parts out and measure where they go
- make the normal maps and the eye glow
- set up breathing, blinking and talking (`src/data/rigs/<name>.ts`)
- check them in dialogue, in a fight, and in dark and bright moods

## Files

Keep each student's art together, outside the repo until it's ready for the game:

```text
~/Documents/royale/art/<name>/
  brief.md
  concept.png  front.png                                    steps 3–4
  back.png  side.png  head.png  head-back.png
  expressions.png  hair.png  details.png  layers.png        step 5
  design.png                                                step 6
  rig/  base.png  eyes-half.png  …                          step 7
        hair-plan.png  hair-front.png  hair-back.png        step 8
```

## Working with ChatGPT

- **Images use up the plan quickly.** One per message, and only make several while exploring.
- **Start a new chat for each step,** with only the pictures it needs attached. Long chats mix old versions back in.
- **Describe what you see, not what you feel:** "mouth a short, straight, closed line", not "ambivalent".
- **Say how much:** "about 6.5 heads tall", "cord a few millimeters wide".
- **Say what stays** in every edit.
- **Save every version you like straight away,** with a number.

## Example: the knight

At step 4. The outfit is settled; the style and expression aren't.

```text
NAME, AGE:        The knight, 25
CLASS:            Knight
IN ONE SENTENCE:  Stern, but she wants to see you do well
HOW THEY FIGHT:   Plates of armor you break and she puts back

SILHOUETTE:       A fitted, hourglass figure under a stiff jacket that falls straight
UNIFORM CHANGES
  Cloak:          Now a leather biker jacket, resting on her shoulders, sleeves empty,
                  nothing fastening it. It hangs like a cape. Texture: stiff leather
  Shirt:          White, fitted, top button undone, one taut plane from bust to waistband
  Bottom:         Smooth black A-line skirt. Texture: leather
                  Fishnet tights, and a sliver of fishnet at the collar: her chainmail
  Shoes:          Chunky lace-up boots to just below the knee, thick soles
  Left from the uniform: pink line on the lapels, crest pressed into one sleeve, white shirt
MODERN GARMENT THAT STANDS FOR THE CLASS: biker jacket worn as a cape, fishnet as mail
ACCENT COLOR:     Pale pink
ADORNMENT:        Very thin black cord choker with a tiny plain cross

BUILD:            Short, about 6.5 heads. Sturdy, busty, natural shoulders, short neck
HAIR:             Platinum bun, blunt bangs above the eyes, two long side locks
FACE:             Grey eyes, sharp winged liner, plum lips, small mole, defined jaw. No blush
RESTING FACE:     Mouth a short, straight, closed line. Brows level and relaxed.
                  Lids slightly lowered. You can't tell whether she approves
POSE:             Boots apart, arms folded low, head level, eyes on you
```

Her latest picture is `~/Documents/royale/art/knight/13-2-almost-smile.png`: right outfit, but wrong drawing style, and she's smiling too much.
