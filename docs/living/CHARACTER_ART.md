# Making a student

Everything a new student needs, from first idea to a character that blinks and talks in the game, with prompts to paste into ChatGPT.
This doc covers the design. [`RIG_ART.md`](RIG_ART.md) covers the rig pictures: sizes, layers and their prompts.

**Claude can run all of it:** `/student mage` starts a character or carries on where they stopped, one step at a time, and asks before every image. `/student mage silhouettes` goes to a step.

## The steps

| # | Step | You end with | Go on when |
|---|---|---|---|
| 1 | [Brief](#1-brief) | Half a page of words, `brief.md` | You can say the design in one sentence |
| 2 | [Silhouettes](#2-silhouettes) | Ten numbered ink shapes | One is clearly them |
| 3 | [Concept art](#3-concept-art) | One full body in the game's style, `front.png` | You like it. Not: nothing could be better |
| 4 | [Reference sheet](#4-reference-sheet) | The head, and one sheet: three views, expressions, details | Every drawing is the same person |
| 5 | [Rig pose](#5-rig-pose) | `design.png`, the whole body in the pose the game shows | It passes the zoom check |
| 6 | [Base and face](#6-base-and-face) | Bald base, blink, mouth, hurt, and their face when they hit you | Flicking between them, only the face changes |
| 7 | [Hair layers](#7-hair-layers) | Front hair and back hair, drawn once, and a plan of how they sway | Stacked on the base, they look like `design.png` |
| 8 | [Into the game](#8-into-the-game) | A character who moves, with a color, glowing eyes and a sigil | They blink, talk and wince in the FX lab, then in a fight |

**Images, if all goes well:** 2 for silhouettes, 3 for concept art, 2 for the reference sheet, 4 for the rig (base, faces, front hair, back hair). About 11 in all. **When Claude makes them, it asks before each step,** saying how many it would use, and changes only what it was asked to.

**Don't start a step early.** A change to the outfit at step 3 is one picture. From step 6 on it's all of them.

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
- **The whole body is in the game,** and the camera zooms in and out. Close up, only head to ribs shows, above the message box. Zoomed out, it's all of them.
- **Design for both.** They have to be recognizable from the face, hair and collar alone, and from the whole silhouette alone.
- **Small patterns turn to noise,** most of all zoomed out. Mesh, stripes and stitching have to read with the whole figure 480 px tall.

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
| Smug, with holes in it | Cut from the reference sheet, where bangs hid half of it | Draw faces on the bald base, in the one image with the others |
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
WHEN THEY HIT YOU: [mouth: … brows: … lids: …, about a second, in a fight]
POSE:             [what the body does, and what it says about them]
```

## 2. Silhouettes

Loose and fast, to find the shape. Change the **idea** each time, not the details.

Five versions on one sheet, solid black ink, almost no face. A sheet is one image, so ten ideas cost two. At this size only shape, pose and hair show, which is all you're choosing.

**1. Write one line per version.** This is where the variety comes from: left to itself, the tool draws five slim people in long black coats. Each line has the same six parts:

```text
[n]. [NICKNAME]. [The one big thing: which uniform layer changes, and into what]. [The rest of the outfit, plain].
Hair: [a big, clear shape]. Shape: [the outline as a simple object: a bell, a lantern, a comma with a long tail].
[Pose, showing their personality]. [One prop at most].
```

Example, the thief's T2:

```text
2. SLEEVES. A cropped uniform blazer whose sleeves are huge, wide and far longer than her hands, over a high black neck; slim trousers, flat split-toe shoes.
Hair: topknot bun with one very long thin ponytail falling from it. Shape: a small body between two hanging bells.
Standing slack and pigeon-toed, head cocked, smirking, the points of several thin blades just peeking from the sleeve openings.
```

To find ideas, go through these, one per version:

- **Each uniform layer:** cloak, blazer, shirt, tie, skirt or trousers. Make it huge, cropped, lopsided, split, or worn wrong
- **How they fight.** Hidden blades say "many hits" better than two knives do
- **What they're like:** bored, smug, sulking, showing off
- **The balance of black and white.** Make at least one version mostly white
- **The pose:** no two alike. Standing, crouching, mid-air, walking, leaning

**2. Make the sheets.** Attach `silhouette-style.png` (the owner's ink sheet) and `uniform.png`, both in `~/Documents/royale/art/reference/`. Don't attach mood boards: turn what you like in them into words, or their outfits take over.

```text
Make one image. The first attached image is a silhouette sheet: match its drawing style and layout. The second is the school uniform every figure starts from: a stiff black cloak with lapels and pale piping, white collared shirt, striped tie, black pleated skirt or black trousers. Don't add details of your own.

WHO
All five figures are different designs for one character: [name], an adult of [age], at a modern dueling academy. Class: [class]. [How they fight, in one sentence.] Personality: [three words]. Build: [build].

IMAGE
A silhouette ideation sheet. Landscape, 1536x1024. Five full-body figures in one row, evenly spaced, same scale, feet on the same line, a clear gap of white between them, nothing cropped or overlapping. White paper with faint pale blue ruled lines.

STYLE, as in the first image
Quick black ink brush-pen sketch. Clothes are big solid black shapes with rough edges and only a few thin white scratch lines for folds, lapels and edges. Shirts and skin are bare white paper. Faces are tiny and minimal: a few strokes. A fast scribbled black shadow slants from the feet. Loose, confident, unfinished. No grey shading, color, screentone or polish.

DESIGN RULES
- Each outline must be recognizable if filled in solid black, and clearly different from the other four: width, height, hem and stance
- Each figure changes one garment of the uniform radically in shape. The rest stays plain, and something of the uniform stays visible
- Real modern clothes someone could wear, not armor or costume. At most one simple prop each. No jewelry, straps, belts or ornaments
- Always the same kind of person, but outline, hairstyle, black-to-white balance and pose are strongly different, exactly as described. Only the garments described
- Hair is part of the silhouette: draw each hairstyle big and clear
- Mood: [the class's look crossed with a modern fashion, like "JRPG ninja crossed with techwear"]
- Adults, natural shoulders, normal neck length, two arms and two hands each. Fully dressed, no pin-up poses
- No text, letters, numbers or signature

THE FIVE FIGURES, left to right
[your five lines]
```

**For a sheet of different classes** instead of one character, take out WHO and start each line with the class and a build: "KNIGHT, woman, short and sturdy". Vary height, weight and hair on purpose.

**3. Number them** (T1, T2…), after the image is made, because the tool gets numbers wrong. Carry on counting on the next sheet, so "T2's sleeves with T8's hair" always means something.

**4. Choose.**

- [ ] Shrunk to a thumbnail, you can still name the class
- [ ] The big idea shows in the whole silhouette, and something of it shows above the ribs too, for close-ups
- [ ] The mouth isn't covered, or the mask can come down
- [ ] It says how they fight, or what they're like, and not only "cool clothes"

Mixing parts of two or three is normal. If none works, change the ideas, not the wording.

**Or ask Claude:** "silhouettes for the mage, ten versions". It reads their fight and dialogue in the game, writes the lines, makes the sheets through Codex on your ChatGPT plan, and numbers them.

## 3. Concept art

The silhouette you picked, drawn properly: full body, real face, real materials, and in the game's pixel style from the first try, so you judge what you'd really get.

### Three versions

Write the brief's design as **three versions that each change one different piece of the uniform hard**, and leave the rest plain. For the thief: a waistcoat laced with her wire, one giant sleeve, and a uniform half undone. One image each.

Attach, in this order: the silhouette (cropped from the clean sheet, without its number), `uniform.png`, and Rena as the game draws her (`src/assets/images/rigs/rena/base.png`).

```text
Make one image of the character in the first attached image, a rough ink silhouette. Don't add details of your own.
1. The silhouette: keep its idea: [build, the main garments, hair, prop]. Ignore how it is drawn.
2. The school's baseline uniform, which they have altered.
3. ONLY the drawing style to match. Not this woman's face, hair, clothes, blush, expression or framing.

IMAGE
Full-body character concept art, one figure, head to toe, shoes fully visible, empty space around them. Portrait, 1024x1536. Plain light warm-grey background, even neutral light. No text.

STYLE, as in the third image
Detailed modern anime pixel art, clearly visible square pixels, crisp stepped edges, thin dark outlines, soft shading in a few close tones. Large detailed eyes, small simple nose and mouth. Hair in clear locks with a band of shine. Black clothes keep visible mid-tones so folds and materials read.

WHO
[Class], [woman/man] of [age], clearly an adult, at a modern dueling academy. [Class look crossed with a modern fashion.] [How they fight.] [Personality.]
BUILD: about [n] heads tall, [figure], natural sloping shoulders, normal short neck. Exactly two arms, two hands, five fingers each.
HAIR: [color, shape, bangs, locks]
FACE: [eyes, lids, liner, brows]. Mouth [shape]. Head level, looking at the viewer. Mouth uncovered.

DESIGN RULES
- The uniform's own layers are recut into a new shape and texture; that alone says [class]. Wearable today, not a costume, no armor
- Colors: black, white, [accent] only
- No extra straps, belts, pouches, chains or jewelry. [The one or two extras] are the only ones
- Fully dressed, not a pin-up

THEIR OUTFIT AND POSE IN THIS VERSION
[NICKNAME]. The one big change is [garment, cut, material, fastening]. [Every other garment, plain, with lengths.]
POSE: [stance, each hand, attitude]
```

### Choose, then stop

**Pick the one you like and change as little as you can.** Every fix redraws the whole picture, and the first version often stays the best: the thief went through a mix and three edits, and ended on the original.

- Look at it for a minute before asking for anything
- Only fix what bothers *you*. Something that's only a rig question can wait for step 5
- One change per image, from the picture you like, never from an edit of it

```text
Edit the attached image. Change ONLY [the thing]: [what it becomes, its shape, length, material, how it meets what's around it].

Everything else stays exactly the same, as close to pixel for pixel as possible: face, expression, hair, [each garment], hands, pose, proportions, position, size, pixel-art style, colors, lighting and background. Do not improve, clean up or restyle anything.
```

Save the one you settle on as `concept.png`, and a copy as `front.png`.

### If it was drawn in another style

Only for older art, like the knight's. Attach it, and Rena's `base.png`.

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

## 4. Reference sheet

Two images: the head, then one sheet with everything on it. The head comes first, because the sheet copies its face from it.

**1. The head,** saved as `head.png`. Attach the head and shoulders cropped from `front.png` and enlarged 3× with nearest neighbor, and `front.png` itself.

```text
The first image is an enlarged piece of the character in the second, so it looks rough. Redraw it: head and shoulders of this same character, close up, large in the frame, cleanly and with more detail. Same angle, same face, same expression, same hair. Do not redesign, beautify or restyle them.

KEEP EXACTLY
- [Face: shape, eyes, liner, brows, mouth]
- [Hair]. Draw every lock as a clean shape with a root and a tip
- [What shows of the clothes]

Both eyes, mouth and neck uncovered. No hands or props. Same detailed modern anime pixel art with visible square pixels, crisp stepped edges and thin dark outlines. Even, neutral light, plain light warm-grey background, no text. Portrait, 1024x1536.
```

**2. The sheet,** saved as `reference-sheet.png`. Attach `front.png`, `head.png` and `uniform.png`.

```text
Make one image: a character reference sheet.
1. The character. The design is final: copy it exactly.
2. The same character's face and hair, close up. Copy them exactly.
3. ONLY an example of a clean reference sheet layout. Not its characters, clothes or colors.

One character reference sheet of this one adult [woman/man]. Landscape, 1536x1024. Plain light warm-grey background, generous even spacing, nothing overlapping or cropped. No text, labels, letters or lines.

LEFT HALF: three full-body views in a row, same height, feet on the same line, shoes fully visible
1. Front: exactly the pose in the first image
2. Side: strict profile, standing naturally, arms relaxed, no props
3. Back: from directly behind, standing naturally, arms relaxed, no props. [How the hair is tied and hangs. The back of the main garment]

RIGHT HALF, TOP: four head-and-shoulders drawings in one row, same size and angle as the second image: [resting face]; talking, mouth a little open; [their face when they've just hit the player]; wincing in pain with one eye shut, no sweat or tears. Restrained, clearly the same person

RIGHT HALF, BOTTOM: five separate close-ups, evenly spaced
- [the main garment's detail]
- the star-and-laurel shield crest
- [hair ornament or end]
- [a hand with its prop]
- [shoe]

SAME IN EVERY DRAWING
[Every garment again, plainly, with lengths. Say what could be misread: "shorts with two separate legs, never a skirt".] Crest on the same side of the chest. Nothing redesigned or added.

STYLE: same detailed modern anime pixel art as the first image, crisp stepped edges, thin dark outlines, soft shading in a few close tones. Even, neutral light.
```

**When the sheet disagrees with `front.png`, `front.png` is right.** Small mistakes in the side and back views aren't worth another image: the character always faces the player.

**Only if you need them,** as their own images: the hair alone (front locks, back locks, both together), which helps plan [the hair layers](#7-hair-layers), and the outfit's pieces laid out flat.

**Colors:** pick them from `front.png` by hand and keep a short list (skin, hair, eyes, lips, each cloth: base, shadow, light). Tools drift, and this list settles it.

## 5. Rig pose

The one drawing the whole rig is made from: head to feet, because the game zooms in and out on it.

**If `front.png` already works as the pose, use it** and skip the prompt. Check it against this list first, and decide about hands: one held out past the shoulders is out of frame in close-ups, and only shows when the camera pulls back.

- **Three-quarter or tilted is fine.** The same pose has to hold in every later file, so choose one they'd stand in all day, in dialogue and in a fight.
- **Leave the face, neck and upper chest clear.** No hands near the mouth or hair, and nothing crossing the chest, which rises as they breathe.
- **Put the personality in both halves:** head angle, shoulders and gaze for close-ups, the stance for the whole body.
- **Hands, legs and shoes are finished art now,** and the feet carry their weight.

Attach: `front.png` and `head.png`. Add [the rules block](RIG_ART.md#the-rules-block) to the end, without its lines about matching the attached image's framing and about the 316x553 sprite. Use this in place of prompt 1 in `RIG_ART.md`.

```text
Create this character's full-body sprite for a 2D visual novel game. The attached images are the same character: match their face, hair, outfit, colors and pixel-art style exactly.

POSE
- [pose], [facing slightly left / right], shoulders relaxed
- Hands and arms away from the face, neck, hair and upper chest

EXPRESSION
- [mouth: closed…, brows, lids], looking at the viewer. Both eyes open

HAIR (it will be split into separate layers)
- Clear, outlined locks with visible roots and tips. No wispy or see-through strands
- At least one eye and one eyebrow mostly visible

FRAMING
- The whole figure from the top of the hair to the soles of the shoes, centered, as large as fits
- [height in heads] heads tall
- Empty space on every side. Nothing cut off
- Seen straight on at chest height: no low or high camera angle, no foreshortening
- No ground, no shadow under the feet
```

If the head comes out under 162 px tall, redraw it [tile by tile](RIG_ART.md#how-it-works) (prompt 1b), so it holds up close.

**The zoom check:** look at it three ways on a phone. You should know who they are, what class they are and what mood they're in each time.

- The face alone
- Head to ribs, as in dialogue
- The whole figure, small

Save it as `design.png`.

## 6. Base and face

Two images. The prompts and the script that places them are in [`RIG_ART.md`](RIG_ART.md#making-them-from-whole-pictures). In this order:

1. **Measure the head on `front.png`** (or `design.png`, saved as `front.png`): the rows of the hair's top and the chin, and the column of the face's middle. They're what lines everything up.
2. **The base:** the whole body, **bald**, eyes open, mouth closed (prompt A)
3. **All six faces in one image:** blink, mouth, hurt, and how they look when they've hit you, repainted on a grid of the base's own face (prompt B)

Faces are always edited from the **base**, never from another edit. The script says if a head moved: then make that picture again.

## 7. Hair layers

The hair is drawn apart from the character, so it can move without repainting the face behind it.

### Plan the split

On a copy of `design.png`, before making anything:

1. **Color each lock** by where it goes: in front of the face and body, or behind them. A bun is usually back hair, with the hair combed over the skull in front.
2. **Cut a lock that goes from behind to in front** where something hides the cut, like under the jaw or an ear.
3. **Mark each lock's root and tip,** and how far it should swing. Long side locks move most, blunt bangs a little, a bun hardly at all.
4. **Look for what a swing uncovers:** scalp, ear, neck, collar. It has to be finished on the base, or covered by more hair.

### Make the still layers

1. `hair-front.png`: bangs, side locks, the top of the head, anything over the shoulders (prompt C)
2. `hair-back.png`: everything behind the head, neck and shoulders (prompt D). Skip it if none shows
3. `art.py hair-front` and `art.py hair-back` cut them out and match their colors ([`RIG_ART.md`](RIG_ART.md#making-them-from-whole-pictures))

Both keep the full canvas and never move on it.

### Check them

`art.py check` stacks back hair, base and front hair, and draws them next to the design. Then look:

- [ ] It looks like `design.png`, with no scalp or gaps
- [ ] Nudge the front hair 3 pixels left, then right: no bald edge, no hole
- [ ] Hide the base: the back hair is one solid mass, with no body-shaped hole
- [ ] Swap in each eye picture, `face-hurt.png` and `face-landed.png`: they still read under the bangs
- [ ] No skin, face or shadow is left in either hair picture

### Make it move

Do this after the still layers are right. **By default the hair is drawn once and the game sways it,** the way it does breathing: rows of pixels slide sideways, more toward the tips and a little later further down. There are no frames to draw.

- **What you supply is the plan above:** each lock's root, tip and how far it swings. Claude makes the sway map from it with a script, so it costs no image. How it works is in [`RIG_ART.md`](RIG_ART.md#10-hair-moving).
- **Long hair hanging from one point** (a braid, a ponytail, a side lock) can swing far. Bangs move a few pixels.
- **It can't flip, lift or whip across the face.** For a moment that needs that, draw one special picture. Hand-drawn frames are the exception, not a step.

See it move in the FX lab: `?scene=FxLab&art=<name>`, rig tab.

## 8. Into the game

Claude's part, and no images. It needs two things from you: **their color** (one, for their eyes, their light and their sigil), and **a drawing for the sigil** that floats behind them in a fight, dark lines on white. Without a drawing they get the plain light every fight has.

The thief: light purple, and a needle of a cross wound with thorns. The sigil is made from the drawing itself, so its lines are the ones you'll see. Bold shapes and long points read best; it stands beside and behind the head, so the right side shows most.

Hand over the folder, hair plan included, and it will:

- build the zooming camera into the game, the first time (what's missing is in [`RIG_ART.md`](RIG_ART.md#what-the-code-still-needs))
- make the sway map from the hair plan, and set how far and how fast it moves
- cut the parts out and measure where they go
- make the normal maps, the eye glow and the sigil
- set up breathing, blinking and talking (`src/data/rigs/<name>.ts`)
- check them in dialogue, in a fight, and in dark and bright moods

## Files

Keep each student's art together, outside the repo until it's ready for the game:

```text
~/Documents/royale/art/<name>/
  brief.md                                                  step 1
  silhouettes-1.png  silhouettes-2.png                      step 2
  concept.png  front.png                                    step 3
  head.png  reference-sheet.png                             step 4
  design.png                                                step 5
  rig/  base.png  eyes-half.png  …                          step 6
        hair-plan.png  hair-front.png  hair-back.png        step 7
  raw/  every picture as the tool made it, and its prompt   steps 6 to 8
  ask/  check/  what the scripts make: safe to delete
```

## Working with ChatGPT

- **Images use up the plan quickly.** One per message, and explore with [silhouette sheets](#2-silhouettes), which fit five ideas in one image.
- **Start a new chat for each step,** with only the pictures it needs attached. Long chats mix old versions back in.
- **Describe what you see, not what you feel:** "mouth a short, straight, closed line", not "ambivalent".
- **Say how much:** "about 6.5 heads tall", "cord a few millimeters wide".
- **Say what stays** in every edit.
- **Save every version you like straight away,** with a number.

## Example: the knight

At step 3. The outfit is settled; the style and expression aren't.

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
