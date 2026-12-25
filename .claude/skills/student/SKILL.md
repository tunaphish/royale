---
name: student
description: Take a student character from an idea to a moving rig in their fight - brief, silhouettes, concept art, reference sheet, base, faces, hair, normal maps, sway, eye glow, sigil. Use when the owner says to make, design, redesign, draw or continue a character ("silhouettes for the mage", "next step for the knight", "put her in the game").
argument-hint: <name> [step]
---

# Make a student

Read `docs/living/CHARACTER_ART.md` first (design rules, the prompts for steps 1 to 5), then `docs/living/RIG_ART.md` from step 5 on and `scripts/rigs/README.md` from step 9 on. The prompts live there, not here. The thief is the worked example: `~/Documents/royale/art/thief/`, `scripts/rigs/thief/`, `src/data/rigs/thief.ts`.

## Rules

- **One step per run, then stop.** Show the result, say what's next and how many images it takes, and wait for a clear yes. A yes covers that step only.
- **Images cost the owner's ChatGPT plan.** Never make one without that yes, never retry a picture that was made but came out wrong without asking. A call that failed before any image was made can be sent again.
- **Change only what was asked.** No fixes of your own to a design the owner likes: name them, and let them choose. When they pick a version, it's final; the first is often the best.
- **`front.png` is the truth.** Everything later is checked against it, not against the reference sheet.
- **Show pictures, don't describe them:** send the file every time, and look at it yourself first against the step's checks.
- Never overwrite an earlier version of a picture. Keep every one the owner saw.
- Characters are adults, fully dressed, no pin-ups.

## Where they are

Go by the files in `~/Documents/royale/art/<name>/`. The next step is the first whose file is missing, unless the owner named one.

| # | Step | Done when there is | Images | How |
|---|---|---|---|---|
| 1 | Brief | `brief.md` | 0 | Read their fight (`src/data/enemies/<name>.ts`, `techniques.ts`), dialogue and voice. Fill in the guide's template, ask only what those can't answer. Include their face when they hit the player |
| 2 | Silhouettes | the owner's pick, in `brief.md` | 1 per 5 ideas | Write the lines, show them, then draw. `art.py number` puts T1, T2… on |
| 3 | Concept art | `front.png` | 3 | Three versions, each changing one garment hard. The pick is copied to `concept.png` and `front.png` |
| 4 | Reference sheet | `head.png`, `reference-sheet.png` | 2 | The head first, stop, then the sheet |
| 5 | Rig pose | `canvas` in `scripts/rigs/<name>/config.json` | 0, or 1 for a new pose | Check `front.png` against the guide's list. Measure the head, write `canvas`, run `art.py place` |
| 6 | Base | `rig/base.png` | 1 | Prompt A |
| 7 | Faces | `rig/face-hurt.png` and `rig/face-landed.png` | 1 | `art.py ask`, prompt B, `art.py faces` |
| 8 | Hair | `rig/hair-front.png`, then `rig/hair-back.png` | 1 each | Prompt C, stop, prompt D (skip it if no hair shows behind). `art.py check` after each |
| 9 | In the FX lab | `src/data/rigs/<name>.ts`, `draft: true` | 0 | Normal maps, hair plan, breathing: below |
| 10 | In the fight | `SIGILS.<name>`, no `draft` | 0 | Their color, eye glow, sigil: below |

## Drawing

Codex makes the pictures, signed in with the owner's ChatGPT plan (`codex login status`; if it's signed out, the owner signs in).

1. Write the prompt from the guide to a file, with every bracket filled in and nothing about the last character left in it.
2. `art.py draw <name> <step> --prompt p.txt --image a.png --image b.png`. It makes one image, saves it as `raw/<step>.png` with its prompt beside it, and never overwrites. `--dry` shows the prompt without making anything.
3. Independent pictures the owner has said yes to can run at the same time. Run it in the background: each takes a few minutes.
4. For steps 1 to 4, copy the result to the name in the guide's Files list.

Run `art.py` with `scripts/rigs/.venv/bin/python` (README, "Setting up").

## Step 9: in the FX lab

1. Copy `scripts/rigs/thief/config.json`'s layout to `<name>/config.json`, keeping `canvas`. Heads are all the same size and place, so `pixel`, `face`, `scale` and `origin` stay; measure the face outline, neck, skin and tilt again. Leave out `glow` and `sigil` for now.
2. **Normal maps:** `art.py maps <name>`, put `check/maps.png` through Sprite Fusion's `create_normal_map` (`opengl`, 1.5; free, needs no yes), then `art.py maps <name> --split result.png`.
3. **Hair plan:** `hair.front.columns` and `hair.back.columns`. Roots still, tips furthest, neighbors a little apart in time.
4. `layers.py <name>` writes the art and prints the numbers. Put them in `src/data/rigs/<name>.ts` with `draft: true` and `landed: true`, and add it to `RIGS` in `index.ts`.
5. **Play it** at `?scene=FxLab&art=<name>`: blink, talk, breathe, `hurt`, full body and close, a light from each side. No gaps at the hair's widest swing.

## Step 10: in the fight

1. Ask for the two things only the owner has: **their color**, and **a drawing for the sigil** (dark lines on white). No drawing: leave the sigil out, and `RIM_FX` lights them.
2. **Eyes:** `art.py eyes <name>`, measure `glow.irises`, set `heat` and `halo` in their color. Check with `glow.py <name> --preview p.png`, then write.
3. **Sigil:** save the drawing as `raw/sigil.png` (or `.jpg`), `art.py ink <name>`, outline the solid parts in `sigil.solid`, then `sigil.py <name>`. Add a `sigil-light-<color>` to `src/data/fx.ts`, an entry in `SIGILS`, and run `npm run docs`.
4. Place the sigil so its best part shows beside the head, not behind it.
5. Take `draft` off. The rig is now used everywhere they appear: tell the owner.
6. **Play** `?scene=Battle&enemy=<name>`: eyes in the dark, the sigil forming, a cast, `hurt`, their face when a blow of theirs hurts you, a stagger. Look at the thief's and Rena's fights too if shared code or scripts changed.

## Finish

- After code: `npm run typecheck`, `npm test`, `npm run lint`.
- If a step went differently from the guide, or a prompt needed new words to work, fix the guide in the same change. A mistake that could happen again goes in its table.
- Add what was chosen and what was turned down to `brief.md`.
- Don't commit unless asked.
