---
name: feature-6-wrap
description: Close out a built feature - move what lasts into the living docs, record what was built differently, and freeze its doc in docs/features/. Use when the owner says a feature is done, shipped or ready to wrap up.
argument-hint: <feature>
---

# Wrap a feature

Read `docs/README.md` for the workflow first, then `docs/features/NNN-<feature>.md`. Skip its **Brain dump** section: it isn't current, and nothing in this stage reads or changes it. Every slice in its Plan should be done, and its last **Playtests** entry should have the owner calling it done; if some aren't, list them and ask whether to wrap anyway (they go under Decisions as left out).

## Check it against the code

Compare the doc to what was built. For each real difference not already in **Decisions**, append a dated line. The doc becomes a true record of how the feature came to be, not a description of the code.

## Move what lasts into the living docs

The rules of the code and of the game must be findable without the feature doc:

- **The system's living doc** in `docs/living/` (`school.md`, `royale.md`, `battle.md`, `ink.md`, `fx.md`): how it works and its known gaps. A new system gets a new doc, and a row in CLAUDE.md's "Systems" table. Dense, current, no history.
- **CLAUDE.md, only for what every session needs:** Layout, dev URL params, a convention every system shares. It's loaded into every session, so keep it short.
- **AUTHORING.md**, for new tags or ink functions (and `npm run docs` for moods and FX).
- **`docs/living/design.md`**, if the feature changes what the game is.

Then point to them from the status block's **Lives now in**.

## Freeze

- Set the status to `shipped`.
- If it replaces another feature doc, set that one to `superseded`, naming this one, with a dated Decisions line.
- Tell the owner what moved where, and what was left out. Don't commit.
