---
name: feature-5-playtest
description: Take the owner's notes from playing a feature in docs/features/, log them, and iterate - tune, fix and replan until it's fun. Use when the owner has played a slice or the feature and shares how it felt, what broke or what's off, or says to playtest or iterate on a feature.
argument-hint: <feature> [notes]
---

# Playtest and iterate

Read `docs/README.md` for the workflow first, then `docs/features/NNN-<feature>.md`, all of it but its **Brain dump**, which isn't current.

Tests say a feature works; only playing it says it's fun. **The owner plays; Claude listens, sorts, and iterates.** Claude can't judge fun, so it never decides a playtest went well.

## 1. Get the notes

The owner's notes come with the command or in chat: how it felt, what dragged, what broke, what they wanted to do and couldn't. If there are none yet, say what to play (the slices built since the last playtest, and how to reach them: a dev URL, the main menu) and wait.

Ask only what's needed to act: "too hard where?", "which round?". Don't argue with how something felt.

## 2. Log them

Append a dated entry to the doc's **Playtests** section:

- **Played:** what was played (the slices, and the battle version if it's the battle).
- **Notes:** the owner's notes, short and in their words.
- **So:** what's being done about each, from step 3.

## 3. Sort each note

| Kind | What it is | What happens |
|---|---|---|
| **Bug** | Something doesn't work as the doc says. | Reproduce it in the browser, fix it, with a test if it's in a plain module. |
| **Tuning** | The rules are right; a number isn't (too slow, too strong). | Propose the new numbers, change them on the owner's yes, then they play again. |
| **Feel** | Presentation: timing, sound, feedback, wording. | Propose a change; make it on the owner's yes. |
| **Rule** | The rules themselves don't work. | Not changed here. Write what was found, and a new slice in the **Plan** for it, then `/feature-4-slice`. If it changes the Design, it goes back to the owner as a design question first. |
| **Spec** | It's fun in a way the Spec didn't expect, or not fun in a way the Spec can't fix. | Stop. Put it to the owner: what changes in the Spec, its Done when, or Not in it. Their answer goes under **Decisions**. |
| **Later** | A good idea that isn't this feature. | Suggest a raw file for it in `docs/raw/`. Writing one is the owner's call. |

Mixed notes get split. When unsure between tuning and rule, ask.

## 4. Iterate

- Make the bug fixes, and the tuning and feel changes the owner said yes to. Every system's rules apply: a battle change gets its patch and changelog notes (`docs/living/battle.md`, "Working on it"); a new technique is pitched before it's coded.
- Check the changes in the browser, run `npm run typecheck`, `npm test` and `npm run lint`, and update the system's living doc where a change alters how it works.
- Fill in the log's **So** with what was done.

## Finish

Tell the owner what changed, and what to play next to judge it. Then one of:

- **Again:** another playtest after they've played the changes.
- **Next slice:** new or remaining slices in the Plan: `/feature-4-slice <feature>`.
- **Done:** every slice is built and the owner says it's fun: `/feature-6-wrap <feature>`. Only the owner says this.

Don't commit: the owner commits between rounds of iteration.
