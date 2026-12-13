# Royale Loop — Architecture Plan (vertical slice)

> **Superseded** by [royale-arena.md](royale-arena.md): the royale now runs on the hand-made Old Campus. This doc describes the earlier generated-map slice.

How [royale.md](royale.md) fits into the code. It follows the repo's patterns: rules in pure modules under `src/model/`, content in `src/data/`, scene + store + view, plain data in saves.

## Overview

```mermaid
flowchart LR
    School -- "Friday: startRun() → state.royale" --> Royale
    Royale -- "fight: scene.start('Battle', FightSetup)" --> Battle
    Battle -- "scene.start('Royale', { fight: FightOutcome })" --> Royale
    Royale -- "talk, tent, events, stars" --> StoryPlayer
    Royale -- "end: applyRoyaleResult(), state.royale = null" --> School
```

- **The run is plain data in the save:** `GameStateData.royale: RunState | null`.
	- The Royale scene is only a view on it, so it rebuilds from `state.royale` every time it starts.
	- That makes three things simple: going to Battle and back (`scene.start` both ways, so the overlay never has two UIs), reloading, and saving after every action.
- **Rules are pure** (`src/model/royale/`), seeded from `calendar.seed` and the week, and tested in `tst/model/royale/`.

## Pure modules — `src/model/royale/`

| Module | What's in it |
|---|---|
| `map.ts` | `generateMap(seed, tuning)`, which returns a `RoyaleMap`. Also `neighbours`, `distances` (BFS) and `stepToward(map, from, targets)`. |
| `zones.ts` | The rest sites' schedule from the seed: marked at, out at, and the hidden final site. Also `safeNodes(map, run)`, `zoneDamage(tick)` and `isOut(site, tick)`. |
| `sim.ts` | The off-screen students: where each moves this tick, and fights between two of them (a roll weighted by HP). |
| `run.ts` | `newRun(...)`, the `RunState` type, `act(run, action, ctx)` (validates, applies, ticks) and `tick(run, ctx)`. Both return `RunEvent[]` for the scene to show, like School's `Change[]`. |
| `start.ts` | `startRun(state)`: the week's run, seeded by the game's seed and the week. School starts it on Friday. |
| *(in `run.ts`)* | Encounters: who you meet after a move, ambushes, the options drawn for a student, the flee penalty, looting a student, investigate odds and loot rolls. |
| `results.ts` | Placement (simulating the rest of the match instantly once you're out), ELO by place, bets, injury, the `RoyaleResult`, and `applyRoyaleResult(state, result)`. |
| `royaleValidate.ts` | `checkRoyaleData` (stories exist, fauna enemies exist in `ENEMIES`, tuning is sane). Boot runs it and fails loudly; a test runs it too. |

**How the modules work:**

- **Mutation:** functions mutate a plain `RunState` in place and return events, the same style as `applyEffects`. The scene calls them inside a MobX action, and the observable `state.royale` updates the views.
- **Randomness:** every roll is `seededRoll(seed, 'royale', week, tick, …)`, so a reload replays the same tick the same way.
- **Placeholder rewards:** relics and the new reward are IDs with a name in `data/royale/loot.ts`. They have no effect fields yet.

## The run's data

```ts
type RunState = {
  week: number;
  tick: number;
  map: RoyaleMap;                                 // generated once, stored, so a data change can't reshuffle a run in progress
  you: { node: string; hp: number; hidden: boolean };
  students: Record<string, { node: string; hp: number; hidden: boolean; outAt?: number }>;
  known: Record<string, true>;                    // nodes scouted or visited
  seen: string[];                                 // nodes scouted this tick (students show there)
  emptied: Record<string, true>;                  // fauna beaten, caches looted
  investigated: Record<string, number>;           // tries per node
  loot: { potions: number; relics: string[]; rewards: string[] };
  bets: string[];                                 // students bet against
  fled: number;
  fallen: string[];                               // out since the last notice
  pending: Pending | null;                        // an encounter or fight waiting on the player
};
```

- **`map`:** nodes are `{ id, row, col, kind, x, y }`, and links are pairs of node IDs. `x` and `y` are layout fractions for drawing.
- **`Pending`:**
	- a meeting with its drawn options;
	- or a fight: its enemy and ambush. While a fight is pending it's saved, so a reload goes straight back into it, restarted.

**Kept in `GameState`, not in the run:**

- **Gold:** one pool, so the run spends `state.gold` directly.
- **History and disposition:** written as they happen, so talk and tent ink (`add_disposition`) work mid-run with no extra plumbing.

**Applied only at the end:** ELO, bets, flee penalties, injury, and clearing intel.

**Saves:** `SAVE_VERSION` goes to 8, with a migration that adds `royale: null`.

## Data — `src/data/royale/`

| File | What's in it |
|---|---|
| `tuning.ts` | Every number in the doc's tuning table: map size, node shares, zone timing and damage, flee, rest, investigate, ELO by place, the injury threshold. |
| `fauna.ts` | The fauna on the map: an `ENEMIES` key, the gold range, the new-reward chance. |
| `loot.ts` | The healing potion, placeholder relics, the placeholder new reward, and what caches and fauna drop. |
| `encounters.ts` | Per student: the talk and tent story keys. A student without one gets a stock line. |
| `events.ts` | Event nodes: the story key and data effects (HP, gold, loot). |
| `text.ts` | `ROYALE_TEXT`, all the wording, like `SCHOOL_TEXT`. |

**Stars and intel:**

- **No royale stars** in the slice: its scenes (talk, tent, events) are casual, like hangouts.
- **Intel** reuses what the week already teaches: `match-biome` reveals about half the nodes, `match-rules` where the final zone is, `deck:<student>` where that student spawned. `newRun` reads `state.intel`.

## Scenes

### `scenes/royale/` (new): `Royale.tsx`, `royaleStore.ts`, `RoyaleView.tsx`, `mapViews.tsx`, `royale.module.css`

**Screens:** one `Screen` value, as in School (`map`, `meeting`, `scene`, `notice`, `results`). Add a screen for a new step, not a flag.

| Screen | The box | The stage |
|---|---|---|
| `map` | Actions as a `ChoiceList`. Moves come from tapping a linked node or from the list; the tick cost goes in the `aside`. | The map: an SVG over the stage, like `ConstellationSky`. Nodes, links, safe zones, marked and out sites, you, students you can see. Your HP, gold and the tick show in the corner. |
| `meeting` | Their greeting, then the drawn options (fight, talk, tent, bet, leave). | The student, lit by the node's mood. |
| `scene` | StoryPlayer: talk, tent, events. Cuts to black like School's `play`. | Owned by the story. |
| `notice` | The zone notice: who fell. Tap on. | The map. |
| `results` | Placement, ELO, gold left, history, stars, injury. Continue goes to School. | Blank or the map. |

**Lifecycle:**

- **`create(data)`:** reads `state.royale`, then:
	- `data.fight` set: apply the outcome (`resolveFight`), then save;
	- else `pending` is a fight: start Battle again;
	- else show the map.
- **Each action:** `act()`, then save, then show the returned events. A pending story plays; a pending fight shows who, and Fight goes to Battle and back.
- **The end:** `results.ts` builds the result. Continue runs `applyRoyaleResult`, clears `state.royale`, moves the calendar to Saturday, saves, and starts School.

### Battle (changed)

- **`BattleData`** becomes:
	`{ enemy?: string; dressAs?: string; hp?: number; ambush?: 'you' | 'them'; fleeable?: boolean; returnTo?: 'Royale' }`
	- With nothing set, it plays as it does now, so `?scene=Battle` and the main menu's button still work.
- **`dressAs`:** a student's name and art on the prototype enemy (`ENEMIES.thief` for now).
- **`ambush`:**
	- `'you'`: the fight starts with an unlock ready (a technique can be enabled at once);
	- `'them'`: the opening wait is 0.
- **`fleeable`:** adds a Flee button.
- **`returnTo`:** when the fight ends (won, lost or fled), Continue does `scene.start('Royale', { fight: { outcome, hp, lastBlow } })` instead of Restart/Leave. Battle already tracks the size of each blow.

### School (changed)

- **Friday:** the briefing's Continue runs `startRun` (writes `state.royale`, saves) and starts Royale, in place of `runRoyale` and the stub.
	- School's `friday.results` stage goes, since Royale shows the results.
	- The weekend starts with `arrive('all')` as now.
- **Starting School while a run is in progress:** School's `create` hands off to Royale, which covers MainMenu's Continue, reloads and `?scene=School`.
- **Injury:** `applyRoyaleResult` loses the first 4 slots of the new week. `lostSlots`, `advance`'s skipping and the calendar's crossed-out slots already exist, so this only adds slots to the list.

### Dev hooks

- `?scene=Royale` starts a run in the `dev-test` slot if there isn't one. `&newgame` starts over.
- `royale.scene('Royale')` drives a run from the console (`do`, `meet`, `fight`, `finish`).

## What goes away

- `model/royaleStub.ts`: `stubRoyale` and `applyRoyale`. `RoyaleResult`, `PLACEMENT_ELO` (now 6 places) and `ordinal` move to `model/royale/results.ts`.
- School's Friday results screen.

## Build order

Each step ends green: typecheck, lint, tests, and played in the browser where it shows.

1. **Model:** map, zones, sim, run, encounters and results, with tests. No UI. The biggest step, and where the tuning is checked: a test plays a whole run with a scripted player and checks the length and that it ends.
2. **State and save:** `RunState` in `GameStateData`, save v8 and its migration, School handing off to a run in progress, and `?scene=Royale`.
3. **Battle inputs and outputs:** `BattleData`'s new fields, Flee, Continue back. Testable with `?scene=Battle&returnTo=…`.
4. **The Royale scene:** the map view and actions, screens, notices and results. Fights go to Battle and come back.
5. **Encounters with stories:** talk, tent and event nodes. Ink content (placeholders), checked by `tst/stories.test.ts`.
6. **School hookup:** Friday goes to Royale and back to Saturday, injury, the stub removed.
7. **Docs:** CLAUDE.md (Royale section, layout), AUTHORING.md if royale stories need anything new, `docs/royale.md` updated to what was built.

Steps 1 and 3 don't touch each other's files and could run side by side. Step 4 needs both.

## Assets the slice needs from you

- **Fauna art:** at least 1–2 creatures in `images/characters/` (normal maps optional). Until then, fauna borrow existing art.
- **Background(s)** for meetings and fights on the map. `forest` works as a stand-in.
- **Sounds** for moving, scouting, notices and zone damage. Existing menu sounds work as stand-ins.
