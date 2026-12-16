---
name: feature-3-plan
description: Write the Plan section of a designed feature doc in docs/features/ - thin, end-to-end slices, each with how it's checked. Use when the owner says to plan a feature, or after its design is approved.
argument-hint: <feature>
---

# Plan a feature

Read `docs/README.md` for the workflow first.

## Read

`docs/features/NNN-<feature>.md`. Skip its **Brain dump** section: it isn't current, and nothing in this stage reads or changes it. Its status should be `designed`; if it isn't, say so and ask before going on. If the Design still has open questions a slice depends on, ask them first.

## Write the Plan section

**Thin vertical slices, not layers.** Each slice:

- **plays end to end**, however little it does: the first slice is the smallest version the player can see working, even with placeholders;
- **ends green:** `npm run typecheck`, `npm test`, `npm run lint`, and played in the browser where it shows;
- **says how it's checked:** which tests (new ones for plain modules in `model/`, `tst/` mirroring `src/`) and what to play, tied to the Spec's **Done when**;
- **is small enough to review and commit in one go.** The owner commits between slices.

Order them so the riskiest question gets answered first (is it fun? does the rule hold?), and so each builds on the last. Say which slices don't touch each other's files and could run side by side.

Put the living-doc updates (the system's doc, AUTHORING.md, CLAUDE.md where it applies) in the slice that changes the behaviour, not in a docs step at the end.

## Finish

- Set the status to `building` and append a dated line to **Decisions** if planning changed anything.
- Tell the owner the slices in a few lines and that `/feature-4-slice <feature>` builds the first. Don't start building.
