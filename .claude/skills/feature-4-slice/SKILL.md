---
name: feature-4-slice
description: Build the next slice of a feature doc's Plan in docs/features/ - make it work with tests, play it, make it habitable, then performance if needed. Use when the owner says to build, continue or do the next slice of a planned feature.
argument-hint: <feature> [slice number]
---

# Build a slice

Read `docs/README.md` for the workflow first, then `docs/features/NNN-<feature>.md`, all of it. Skip its **Brain dump** section: it isn't current, and nothing in this stage reads or changes it. Its status should be `building`.

**Which slice:** the one the owner named, else the first not marked done in the Plan. One slice per run.

## Passes

Do them in order. Each pass ends with the checks passing before the next starts.

1. **Works.** Build the slice as the Design says, with its tests: tests for every plain module it adds or changes, written alongside the code (they're how you know it's done, not a later step). Follow CLAUDE.md and the living doc of each system it touches (CLAUDE.md's "Systems" table).
2. **Played.** Run it in the browser (the preview tools; the pane must be visible) and check the slice's **play** criteria yourself. Don't ask the owner to check.
3. **Habitable.** Reread the diff as its next reader: names, duplication, dead code, comments that say why, things in the wrong layer. Run `/simplify` on it, then `/code-review` and fix what's real.
4. **Fast** (only if the slice is on a hot path: per-frame code, FX, anything on phones that stutters). Measure first; `docs/living/fx.md`'s budgets and "allocate nothing per frame" apply.

Then: `npm run typecheck`, `npm test`, `npm run lint`, all green.

## When the build differs from the doc

It will. **Don't silently diverge, and don't rewrite the Design.**

- A small difference: append a dated line to **Decisions** ("built X instead of Y, because Z").
- A real change of direction (the design doesn't hold, a structural change, removing something): stop and ask the owner before building it.

## Finish

- Mark the slice done in the Plan (`✓` and the date), and update the system's living doc (and AUTHORING.md, or CLAUDE.md for what every session needs) if the slice changed how things work.
- Tell the owner what the slice does, how it was checked (with a screenshot where it shows), and what's next. Don't commit: the owner commits between slices. Once it's playable, the owner plays it and `/feature-5-playtest <feature>` takes their notes; after the last slice, that's what decides whether it's done.
