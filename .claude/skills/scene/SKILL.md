---
name: scene
description: Make a cutscene or click-through scene from stills and a character's rig - shot list, stills, motion, sound, timing, notes. Use when the owner says to make, storyboard, cut, or work on a scene, a cutscene, a fight's intro or "stills" ("an intro for the thief", "do the bonfire event like Rena's", "next step for the scene").
argument-hint: <story or character> [step]
---

# Make a scene

Read `docs/living/SCENE_ART.md` first: the rules, the shot list, the prompt. Tags are in `docs/living/AUTHORING.md`; the code side is `docs/living/ink.md`, and `battle.md` ("A cutscene first") for a fight's. The worked example is `src/assets/scripts/stories/rena-alive.ink` with `src/data/stills.ts`.

## Rules

- **Images cost the owner's ChatGPT plan.** Say how many and what each shows, and wait for a clear yes. One try each; never redraw without asking. A call that failed before any image was made can be sent again.
- **The words are the owner's.** Move their lines between shots, split them at a pause, but don't write or cut any without asking.
- **Do what the note says, all of it.** If they say a still goes, it goes. If a note leaves something open (a line with no picture), choose, and say so in one line.
- **You can't hear or feel it.** Measure and look, then say what only they can judge.
- Characters are adults, fully dressed, no pin-ups.

## Steps

Stop after 1 and 2 for a yes. 3 to 6 are one run. Then 7, as many times as it takes.

| # | Step | How |
|---|---|---|
| 1 | **Shot list** | Read the story, who's in it and where it leads. Which kind: a cutscene, or click-through. For a song, `scripts/scenes/beats.py` for its beats and drop. Fill in the guide's table with their lines and check it against every rule. If there's no rig, the character's still picture stands in for it |
| 2 | **Stills** | Fill in the guide's prompt for each. `art.py draw <name> still-<shot> --prompt p.txt --image a.png --image b.png` (`--image` once for each picture; `/student`, "Drawing"). Make one first and look at it, then the rest at the same time, in the background. Look at them side by side: same person, same style, the same moon |
| 3 | **Cut it** | Copy them to `src/assets/images/stills/<who>-<shot>.png`. Write the tags. A cutscene: `#at`, and an entry in `CUTSCENES`, with the knots `cutscenes.test.ts` asks for. Click-through: `#wait` |
| 4 | **Motion** | Grid each still to measure it, then `src/data/stills.ts`. Compare two moments of each: only what should move does, nothing tears |
| 5 | **Sound** | Reuse first, then the packs, then make it. Measure each against the song: heard under it, not over it, and nothing clips |
| 6 | **Check** | `scripts/scenes/play.mjs` with a time just after every change. Read the log for lines that rest too little and for a picture and a line at once; look at `sheet.png` |
| 7 | **Notes** | The owner plays it, pausing for times. Fix, check again with the script, say what changed. When time runs out in a cutscene, say what gave way |

## Finish

- `npm run typecheck`, `npm test`, `npm run lint`; `npm run docs` if `data/fx.ts` or `data/lighting.ts` changed. A fight's scene bumps `BATTLE_VERSION` with its patch notes.
- A note that would apply to the next scene too goes in the guide's rules, in the same change.
- Keep every picture the owner saw, in `~/Documents/royale/art/<name>/raw/`. Ones that were dropped leave the repo, with their entry and their sounds.
- Don't commit unless asked.
