---
name: feature-2-design
description: Write the Design section of a specced feature doc in docs/features/ - how the feature fits the code. Use when the owner says to design a feature, or after a spec is approved.
argument-hint: <feature>
---

# Design a feature

Read `docs/README.md` for the workflow first. The design is the main review point: it's where a change is cheap. No code is written in this stage.

## Read

1. `docs/features/NNN-<feature>.md`. Skip its **Brain dump** section: it isn't current, and nothing in this stage reads or changes it. Its status should be `specced`; if it isn't, say so and ask before going on. If its Spec has open questions that change the design, ask them first.
2. **CLAUDE.md, all of it, and the living doc of every system it touches** (its "Systems" table). The design follows its conventions (scene + store + view, rules in `model/` as plain tested modules, content in `data/` by ID, wording in a text file, plain data in saves, everything a scene does in ink, add a screen rather than a flag).
3. **The code it touches,** enough to name real modules, types and functions. Use the Explore agent for a wide search. Reuse what exists before adding new pieces.

## Write the Design section

Fill in the template's parts; drop a part that doesn't apply rather than writing "n/a".

- **Where it lives:** new and changed modules, data files, the scene, with one line each on what they hold.
- **What changes:** the keep / change / remove table. Removing existing behaviour, defaults or assets needs the owner's say: list it, don't assume it.
- **Save:** does `GameStateData` change shape? Then `SAVE_VERSION` and its migration.
- **Ink:** new tags or functions, and where they're declared, bound and documented (`game.ink`, `inkBindings.ts`, AUTHORING.md).
- **Boot checks:** what the data validation should catch.
- **Data shapes:** a sketch of the key types where it helps (marked as a sketch).
- **Open questions:** what's left for the owner, each answerable in a line.

Keep it as short as the feature allows: a medium feature's design fits on a screen.

## Finish

- Set the status to `designed` and append a dated line to **Decisions** for each choice made.
- Tell the owner the shape of the design in a few lines, especially anything structural, anything removed and every open question, and that `/feature-3-plan <feature>` is next once they approve it. Wait for the go-ahead; don't plan or code.
