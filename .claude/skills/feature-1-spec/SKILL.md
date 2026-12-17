---
name: feature-1-spec
description: Turn a brain dump the owner pastes in into a feature doc's Spec in docs/features/. Use when the owner says to spec, shape up or start a feature from an idea, or pastes a brain dump to start one.
argument-hint: <pasted brain dump>
---

# Spec a feature from a brain dump

Read `docs/README.md` for the workflow first.

## Read

1. **The brain dump:** the text the owner pasted, with the command or in the conversation. If there's none, ask them to paste it. Brain dumps live in the owner's own notes, outside the repo; don't look for them in it.
2. **What it touches:** `docs/living/design.md` (does it fit the game, or change it?), the living docs and feature docs it overlaps, and the living docs of the systems it would change (CLAUDE.md's "Systems" table). Glance at the code only to know what exists, not to design.

## Write

Copy `docs/features/_template.md` to `docs/features/NNN-<feature>.md`: `<feature>` a short kebab-case name, `NNN` the next number (one more than the highest in `docs/features/`, three digits). The number is fixed once given: never renumber. Fill in only:

- **The status block:** `specced`.
- **The one-line summary.**
- **Spec:** Why, What it is, Not in it, Done when.
  - In the owner's voice and the project's writing style (short, plain, concrete; tables for numbers). Keep the dump's ideas and wording where they work; shape, don't replace.
  - **Done when** is a short list of checkable criteria, each marked **play** or **test**. For a large feature, criteria for its first playable version.
  - Numbers are starting points for tuning; say so.
- Leave Design and Plan as the template's placeholders.
- **Brain dump:** the pasted text, whole, under the template's note, exactly as written: no fixes, no rewording. The one change: its headings are pushed down to start at `###`, so they don't read as the doc's own sections.

## Gaps are questions, not guesses

A brain dump has holes and contradictions. **Don't fill them by inventing.**

- List them under Design's **Open questions** in the doc, phrased so each can be answered in a line.
- Ask the owner the ones that block the spec (with AskUserQuestion when they have clear options), and write the answers in.
- Where the idea clashes with the game as it is (`design.md`, a shipped feature, a rule in CLAUDE.md or a living doc), say so plainly in the doc and in chat. UX and design decisions are the owner's.

## Finish

- Append a dated line to **Decisions** for anything the owner decided while speccing.
- Tell the owner in a few lines what the spec says and what's still open, and that `/feature-2-design <feature>` is next once they're happy with it. Don't start the design.
