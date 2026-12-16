# <Feature name>

**Status:** specced <!-- raw | specced | designed | building | shipped | superseded | shelved -->
**Lives now in:** <!-- once shipped: the living docs that hold its rules -->

One or two sentences: what this is.

## Spec

What it is for the player and why. Written so the owner can say yes or no to it without reading code.

### Why

- The problem, or what the game is missing.

### What it is

- How it plays, from the player's side. Numbers are starting points for tuning.

### Not in it

- What's deliberately left out, so it isn't built by accident.

### Done when

Acceptance criteria. Each is checkable: by a test (**test**) or by playing it (**play**).

- **play:** …
- **test:** …

## Design

How it fits the code. The main review point: written and approved before any code.

### Where it lives

- Modules, data, scene, following CLAUDE.md (scene + store + view, rules in `model/`, content in `data/`, wording in a text file).

### What changes

| Keep | Change | Remove |
|---|---|---|
| | | |

- **Save:** does `GameStateData` change shape? (`SAVE_VERSION` and a migration.)
- **Ink:** new tags or functions? (`game.ink`, `inkBindings.ts`, AUTHORING.md.)
- **Boot checks:** what's validated at startup.

### Open questions

- Decisions the owner still has to make. None of these is answered by guessing.

## Plan

Thin slices. Each one plays end to end, ends green (`npm run typecheck`, `npm test`, `npm run lint`) and is played in the browser where it shows. The owner commits between slices.

1. **<Slice>:** what it adds. **Checked by:** tests, and what to play.
2. …

Each slice is built in passes: **works** (with its tests), **habitable** (cleaned up, reviewed), **fast** (only if the slice needs it). Once a slice is playable, the owner plays it (Playtests) before the next.

## Playtests

Dated, newest last. The owner plays; `/feature-5-playtest` logs it and iterates.

- **YYYY-MM-DD.** **Played:** … **Notes:** … **So:** …

## Decisions

Dated, newest last, never rewritten. What was decided, and why; what was built differently from the doc above.

- **YYYY-MM-DD:** …

## Brain dump

> **Not current.** The raw idea this feature started from, as the owner wrote it, kept for the owner to look back on. The sections above replace it: don't build from it or keep it in step.

<the raw file's text, unchanged>
