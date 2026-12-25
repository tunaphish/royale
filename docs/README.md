# Docs

How a feature goes from an idea to the game, and where its documents live.

## Where things are

Ideas start as **brain dumps** in the owner's own notes, outside the repo. A feature starts when the owner pastes one into `/feature-1-spec`; its text goes into the new doc's **Brain dump** section, unchanged.

| Folder | What's in it | Kept true? |
|---|---|---|
| `features/` | **One doc per feature,** from spec to shipped (`features/_template.md`), named `NNN-<feature>.md`: numbered in the order they were started, so the folder lists them in order. It grows through the stages, then freezes. | Only while the feature is being built. After that it's a dated record. |
| `living/` | **Living docs:** what the game is now. `design.md` (the game); each system's rules: `battle.md`, `ink.md`, `fx.md`; `battle-changelog.md` (the battle's patch notes); `AUTHORING.md` (the writers' guide to ink); `CHARACTER_ART.md` (designing a student, from brief to rig); `RIG_ART.md` (the artist's guide to character rigs). | Yes, always. If one is wrong, fix it. |
| `CLAUDE.md` (repo root) | **What every session needs:** commands, layout, the conventions every system shares, how to work, and which living doc to read for each system. Loaded into every session, so it stays short; a system's rules go in its own doc. | Yes, always. |

**Living docs say what is; feature docs say what was decided and why.** When they disagree, the living doc wins and the feature doc is out of date. A shipped feature doc says where its rules live now.

## The stages

```
brain dump    →  spec  →  design  →  plan  →  build a slice ⇄ playtest  →  wrap
                  └──────────── features/NNN-<feature>.md ───────────┘
```

Each stage is a skill, and each ends with the owner's go-ahead before the next starts. Skills take the feature's name without its number (`/feature-2-design duel-week` finds `004-duel-week.md`).

| Stage | Skill | What it does | Status after |
|---|---|---|---|
| **Spec** | `/feature-1-spec <pasted dump>` | Turns a brain dump into the doc's **Spec**: what it is for the player, why, what it isn't, and what's true when it's done. Asks about the gaps; doesn't invent answers. Puts the pasted text in the doc's **Brain dump** section. | `specced` |
| **Design** | `/feature-2-design <feature>` | Writes the **Design**: how it fits the code (modules, data, save, ink, screens), what changes and what goes, open questions. The main review point. | `designed` |
| **Plan** | `/feature-3-plan <feature>` | Writes the **Plan**: thin slices that each play end to end, each with how it's checked. | `building` |
| **Build** | `/feature-4-slice <feature>` | Builds the next slice: make it work with its tests, play it, make it habitable, then performance if the slice needs it. One slice at a time; the owner commits between them. | `building` |
| **Playtest** | `/feature-5-playtest <feature> [notes]` | The owner plays; it logs their notes under **Playtests** and sorts each: bugs and approved tuning are fixed now, rule changes become new slices, spec changes go back to the owner. Repeats with building until the owner says it's fun. | `building` |
| **Wrap** | `/feature-6-wrap <feature>` | Moves what lasts into the living docs (and CLAUDE.md, only for what every session needs), writes what was built differently from the doc, and freezes it. | `shipped` |

**Characters have their own pipeline:** `/student <name>`, from a brief to a rig in their fight (`living/CHARACTER_ART.md`). No feature doc.

**Scale the stages to the feature:**

- **Small** (a tag, a technique, a tuning pass): no feature doc. A plan in chat, then the changelog if it's the battle.
- **Medium** (a screen, a system): one doc, all stages; spec and design can be one sitting.
- **Large** (the duel week): one doc, and a real review of the design before any code.

## Statuses

Every feature doc starts with a status block:

```
**Status:** specced | designed | building | shipped | superseded | shelved
**Lives now in:** (once shipped) where its rules are kept true
```

- `superseded` names what replaced it. `shelved` says why it was set aside.
- Decisions are dated and appended, never rewritten: the doc is a record of how the feature came to be.
- **Brain dump** is the doc's last section: the brain dump as the owner pasted it, for the owner to look back on. It isn't current: nothing is built from it, and no stage updates it.

## Why it's built this way

- **An agent reads docs as truth.** An out-of-date doc is worse than none, so every doc is either kept true or says it's a record from the past.
- **One doc per feature, growing,** rather than a doc per stage: less to keep in step, and the why stays next to the how.
- **Tests are part of "make it work",** not a later layer: they're how the agent knows a slice is done.
- **Only playing says it's fun.** Tests check that it works; the playtest loop is where the feature gets good, and only the owner calls it done.
- **Thin slices over layers:** each slice works, is tested and is clean before the next, so every slice is a place to stop and commit.
- **The review is at the design,** where a change is cheap, rather than at a large diff.
