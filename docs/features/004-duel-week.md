# The Duel Week

**Status:** building (the proof of concept is built; the rest is the design)
**Lives now in:** not yet. While it's building, CLAUDE.md (Layout, `?scene=Week`) and [battle.md](../living/battle.md) (Battle's inputs) hold what the code does.

It replaces Friday's royale with a duel and turns the school week into a Slay the Spire–style run that builds toward it. Numbers are starting points for tuning, not decisions. Whether it replaces the royale ([003-royale-arena.md](003-royale-arena.md)) is still open.

## Spec

**Scope for now: the core loop only.** One week and one duel is the whole run, and everything resets after it. Meta-progression (social stats, the constellation, bond and relationships, anything week over week) is set aside until the loop itself is fun.

### Why

- **The week should build toward one fight.** Slay the Spire works because every choice on the map is weighed against the boss: get stronger, but arrive with enough HP to win. The duel is that boss.
- **A calendar alone doesn't make choices.** A Persona-style calendar says what's on each day, and you pick the best thing each time: fight when HP is high, rest when it's low. Nothing is committed, so nothing builds tension.
- **Pathing doesn't need space.** What StS's map gives is commitment (a route closes other routes), lookahead (you plan several nodes out) and known risk (an elite costs HP, a campfire restores it). **The week is an StS map in disguise:** a route graph, 15 nodes deep, drawn as a calendar. Camps are stretches of it.

### The run

| Day | Slots | What happens | StS parallel |
|---|---|---|---|
| **Sunday** | — | You learn **who you're dueling.** Pick **1 of 3 random boons.** The week's camp board is posted. | Neow |
| **Monday–Friday** | Morning, afternoon, evening | **15 slots,** every one in a camp | The act's map |
| **Saturday** | Morning | **Infirmary, always** | The campfire before the boss |
| | Afternoon | **The duel** | The boss |

There's no Saturday evening. Sunday is mostly filler for the meta-progression that's set aside; for now it's only the boon and the board.

### Your build

The player builds toward beating one opponent.

| Resource | What it is | StS parallel |
|---|---|---|
| **Techniques** | Active and passive. Won as rewards, shown as cards. | Cards |
| **Relics** | Always equipped, varied effects | Relics |
| **Potions** | At most 3. Used between fights or between rounds. | Potions |
| **Health** | Carries from fight to fight across the week; what you bring into the duel | HP |
| **Gold** | Won in fights | Gold |

### Activities

Every slot is one activity.

| Activity | What it is | Rewards | StS parallel |
|---|---|---|---|
| **Training** | A quick fight, **one round.** You bring 2 techniques and 1 passive. | Gold, **pick 1 of 3 techniques** (cards) | Fight |
| **Elite** | A stronger fight, **two rounds:** sparring a student in the camp (for now). | As training, **plus a random relic** | Elite |
| **Event** | A situation with options to choose from (ink) | Anything | ? room |
| **Treasure** | **Wednesday afternoon, always,** whatever camp you're in (a camp running then has the treasure in that slot) | A relic | Treasure chest |
| **Shop** | Spend gold | Techniques, relics, potions | Merchant |
| **Infirmary** | Heal. Maybe upgrade a technique instead. | HP, or an upgrade | Campfire (rest or smith) |

**Losing any fight ends the run,** as in StS. The duel is **three rounds** (for now), with the same loadout as training: 2 techniques and 1 passive.

### Camps

**Superseded 2026-12-17:** the route graph gives way to the duel master's schedule (Design, "The duel master's schedule"). Camps live on as sessions.

It's a war academy. Instructors leave to fight on the front lines, and when they come back they hold camps: a run of activities over several slots.

**The calendar is the flavour; underneath, it's a route graph.** Each of the 15 slots is a floor of an StS map, and a camp is a stretch of floors. There's no dead time: every slot belongs to some camp, and wherever a camp ends, the camps you can join next start in the very next slot.

- **Forks are where camps end.** When your camp ends, you pick one of the camps starting next. That's StS's fork: the whole map is visible from Sunday, but you commit one camp at a time, and how the last one went (HP left, what you picked up) decides whether you take the safer or the riskier one.
- **Commitment.** You're in until the camp ends. No quitting.
- **No choices inside.** A camp is a stretch of the map with only one way forward, so once you've joined, its activities play in order. You can see them before you join. All the choosing happens where camps end.
- **Drop-ins.** A one-slot stretch is a drop-in session rather than a camp: a single activity between camps.
- **The instructor and the students shape the camp.** The students who signed up decide which fights and events come up. Later, an instructor's flavour may set their camp's generation rules (a drill instructor's is fight-heavy, a field medic's has more infirmary).
- **Fixed floors.** Wednesday afternoon is always treasure, in whatever camp is running (StS's floor 9). Saturday morning's infirmary sits after the map, like the campfire before the boss.

### Where the tension comes from

- **Health against power.** Training and elites make you stronger and cost HP; the infirmary heals and costs a slot. Healing is scarce because it's placed on the map: some camps have no infirmary, and you can only reach the ones on your route.
- **Commitment.** Camps lock you in, so you plan several slots ahead and live with what you picked. Each camp's result decides the next pick.
- **Losing ends the run.** Every fight is a risk to the whole week, not only to HP.
- **The opponent.** You know who you're dueling from the start, so everything you pick is weighed against them.

### The proof of concept

The smallest version that plays the whole loop: Sunday, a generated week, Saturday's duel, a win or a loss. Defaults are Slay the Spire's where it has one (from memory: check before tuning around them). Everything here is a starting point to mark up.

#### Starting state

| | Value | StS (Ironclad) |
|---|---|---|
| HP | 60 (Battle's `PLAYER.health`), max 60 | 80 |
| Techniques | 2 actives and 1 passive: exactly a loadout | 10 cards |
| Gold | 99 | 99 |
| Potion slots | 3, all empty | 3 |
| Relics | none | Burning Blood |

#### Enemies

Only four enemies have scripts (the thief, the knight, Rena, the beast). In the PoC they fight **dressed as students** (Battle's existing `them` dressing), so camps can still name their students.

- **The duel:** the opponent, revealed on Sunday, picked from the knight, Rena and the thief.
- **Elites:** the strongest of the rest, dressed as a student in the camp.
- **Training:** the others, dressed as students. Easier ones before Wednesday, harder after (StS's first three fights come from an easy pool).

#### Rewards and prices

| | Value | StS |
|---|---|---|
| Training gold | 10–20 | 10–20 |
| Elite gold | 25–35 | 25–35 |
| Technique offer after a fight | pick 1 of 3, or skip | pick 1 of 3, or skip |
| Potion after a fight | 40% chance (down 10% after each drop, up 10% after each miss) | the same |
| Infirmary | heal 30% of max HP | 30% |
| Shop | 3 techniques (50–80), 2 relics (150–250), 2 potions (50–75) | 5 cards, 3 relics, 3 potions, card removal |
| Treasure | a relic | a relic |

#### Content

| | PoC | Notes |
|---|---|---|
| Techniques | the 9 actives and 4 passives in `data/battle.ts`, as cards | No rarities. Shown as cards (name, limb, what it does). |
| Relics | about 6, simplest hooks first | Examples: +10 max HP; heal 6 after each fight; +10 gold after each fight; start every round with one active ready. |
| Potions | about 4 | Examples: heal 20; the next round's opening active starts ready; take one extra technique between rounds. |
| Boons (Sunday) | pick 1 of 3 from about 5 | Examples: +10 max HP; a random relic; 100 gold; a random technique; full potions. |
| Events | 3–4, in ink | New ink functions: `add_hp`, `max_hp`, `add_technique`, `add_relic`, `add_potion`, on top of `add_gold` and `gold`. |

#### Screens

All on a phone, in the shared UI pieces (`ChoiceList`, `GameMenu`, `HpBar`, `RewardView`):

- **Sunday:** the opponent revealed (a story), then the boon (pick 1 of 3).
- **The week map:** the calendar (days across, morning to evening down each), the route graph on it, camps as bands, where you are. Picking a camp shows its activities, its instructor and students, then "Join" or "Not now".
- **Each activity:** a fight goes to Battle and back to the reward (gold, maybe a potion, pick 1 of 3 techniques); an event plays its story; the shop, the infirmary and the treasure are their own screens.
- **The menu:** HP, gold, techniques, relics, potions (drunk here, outside fights).
- **The end:** the duel won or lost, or a fight lost earlier: what the run came to, then back to the main menu.

### Not in it (the proof of concept)

- Instructors' own generation rules: instructors and students are names on camps.
- Technique upgrades at the infirmary (it only heals).
- Rarities, card removal and transforms.
- Scouting and intel.
- Meta-progression, and real writing for events and stories (placeholders).
- New combat (Battle as it is, changed as above).

### Done when

For the proof of concept, from its scope above:

- **play:** from the main menu's **Duel week**, a whole run: Sunday's opponent and boon, the generated week, Saturday's infirmary and duel, ending in a win or a loss and back to the main menu.
- **play:** losing any fight ends the run; a reload goes straight back to where the player was, a fight included.
- **test:** `generate` builds a week that follows the fixed floors and the roll's rules (`tst/model/week/`).

## Design

### Generating the week

**Superseded 2026-12-17** by "The duel master's schedule" below; kept as the record of what was built and played. The activity roll (step 3) carries over to sessions.

**All of route generation is here, and only here.** Everything else in this doc (and later in the code) reads the finished week (camps, their nodes, the edges between them) and never how it was made, so generation can be swapped out without touching the rest. In code: one pure module that builds the week from a seed, and one tuning file with every number below.

The numbers are Slay the Spire's (Act 1, from memory: check before relying on them), mapped onto the week. Saturday morning's infirmary plays StS's floor 15 campfire, so the 15 slots stand in for its floors 1–14 plus one.

**1. Draw the paths,** as StS does, with two settings changed so the map has long stretches without forks.

| Setting | Value | StS |
|---|---|---|
| Floors | 15 (Mon morning to Fri evening) | 15 |
| Columns | **5** | 7 |
| Paths | **4** | 6 |
| Straight bias | **40%** | none |

Each path starts in a random column on Monday morning (the first two in different columns) and climbs one floor at a time. With the straight bias it keeps its column 40% of the time when it can; otherwise it picks at random among up-left, straight up and up-right. A path can't cross an edge already drawn. Where paths land on the same node they merge; where they leave one node by different edges, it's a fork. Nodes no path touches aren't on the map.

**2. Find the camps.** No extra step: **a camp is a maximal stretch with only one way through,** where each node has one way out and the next has one way in. It starts after a fork or merge and ends at the next one. Each camp gets an instructor and the students who signed up, who set its fights and events. A one-slot stretch is a drop-in.

In a simulation of 2,000 maps, StS's own settings (6 paths, no bias) give camps of 1.6 slots on average, 70% of them a single slot: it plays like StS with no camps. 4 paths and a 70% straight bias give about 4 slots on average, a third of them drop-ins and 40% four slots or longer. Fewer paths and a stronger bias make camps longer (4 paths at 85%: about 6 slots).

In play, 70% made camps too long: 77% of weeks had a camp of 10 slots or more, and half had one running the whole week (a path that never meets another). **The bias is 40%:** camps of 4.2 slots on average, about half the stretches drop-ins, 57% of weeks with a 10-slot camp and 26% with a whole-week one. The bias alone can't fix it (even with none, 12% of weeks have a whole-week camp): 4 paths over 7 columns leave room for a path to run alone. Fewer columns do: **the map has 5 columns,** and with 4 paths at 40% camps average 3.5 slots, about 55% of stretches are drop-ins, 29% of weeks have a 10-slot camp and 7% a whole-week one.

**3. Roll the activities.**

| Activity | Weight | From StS |
|---|---|---|
| Event | 22% | ? room |
| Infirmary | 12% | Rest site |
| Elite | 8% (16% on harder runs later) | Elite |
| Shop | 5% | Merchant |
| Training | the rest (about 53%) | Monster |

Fixed floors, set before the roll:

| Slot | Always | From StS |
|---|---|---|
| Monday morning | Training | Floor 1: monsters |
| Wednesday afternoon | Treasure | Floor 9: treasure |
| Saturday morning (after the map) | Infirmary | Floor 15: rest |

Rules (a rolled activity that breaks one is rerolled):

- **No elites or infirmary in the first five slots** (Monday morning to Tuesday afternoon).
- **No infirmary on Friday evening,** the slot before Saturday's.
- **No elite, infirmary or shop right after the same kind** along a path.
- **Branches out of one node can't both be an elite, infirmary or shop of the same kind,** so a fork is always a real choice.

### The duel master's schedule (2026-12-17)

**Changed 2026-12-22:** no dead slots, and sessions can be joined midway (Decisions, "2026-12-22, camps joined midway").

Replaces the route graph above (playtest 2026-12-17: the map looked bad and too much like StS). The rest of the week (activities, rewards, fights, Saturday) is unchanged.

**The duel master.** Each week the school is assigned a duel master, who runs the week. They rotate; for now there's one, **Lorn** (`characters/lorn`, with its normal map). Duel masters are data (`data/week/`), so more can join the rotation; later, one's flavour may set the schedule's rules.

**Sunday:** Lorn on the stage, his intro quip in the box; the opponent revealed; the boon (pick 1 of 3); then Lorn posts the schedule and the calendar appears.

**The schedule** is a set of **sessions** on Monday–Friday's 15 slots. A session is an instructor's camp: a start slot, 2–5 slots long, with its activities, instructor and students.

- **Sessions overlap in time,** so joining one shuts out the others running alongside it. That's the pathing: what to commit to, and for how long.
- **Joining:** wherever you are between sessions, you can join **any session that hasn't started yet** (you can't join one already running). You see its activities, instructor and students first.
- **Inside a session** its activities play in order; you're in until it ends, as camps were.
- **Dead slots:** a slot you're not in any session for plays a random activity, shown as **?** until you reach it, rolled then. Waiting for a later, better session costs the dead slots in between, so waiting is itself a choice.
- **Fixed slots stay:** Monday morning is training and Wednesday afternoon treasure, whatever covers them (a session or a dead slot, which then isn't a **?**); Saturday morning's infirmary and afternoon's duel are after the schedule.
- The activity roll's weights and rules (no elites or infirmary early, none on Friday evening, no two shops, elites or infirmaries in a row inside a session) carry over to each session's activities.
- **Generation** stays in one pure module from a seed (`generate`), and everything else reads the finished schedule. The numbers (how many sessions, their lengths, how much they overlap, how many slots no session covers) are tuning, found in play: enough overlap that every pick shuts something out, and dead slots rare enough that sessions are the week.

**The calendar** (presentation: `docs/living/design.md`):

- The stage stays up behind it: Lorn on Sunday, then where you are.
- The calendar is in the box: days down the side (Mon–Fri), morning, afternoon and evening across. Sessions are bars over the slots they cover, wrapping onto the next day like a multi-day event on a phone calendar; overlapping sessions stack. Past slots are dimmed, now is marked, dead slots on your way show **?**.
- Tapping a session that can be joined shows its instructor, students and activities in the box, with **Join** or **Not now**.
- No nodes, edges or lanes.

**In code:** `WeekMap` becomes the schedule (sessions, not nodes and edges); `generate` is rewritten; `weekMap.tsx` becomes the calendar; `SAVE_VERSION` goes up, and runs saved on the old map are dropped (a new run starts).

### Where it lives

- **A new scene, `Week`** (`scenes/week/`), with its rules in `model/week/` (pure and tested: `generate` for the map, `run` for the rules, `flow` for the order of steps) and its data in `data/week/` (generation tuning, rewards, content, `WEEK_TEXT`). Built like School and the royale: scene, store, views, a stage.
- **School and the royale stay as they are** until the PoC proves the loop. The main menu gets a "Duel week" entry (and `?scene=Week` in dev). What to remove is decided afterwards.
- **The run is plain data in the save** (`GameStateData.week`, null outside a run; bump `SAVE_VERSION`), saved after every activity, so a reload goes straight back to where the player was, a fight included.

### What changes in the game as it is

- **The royale goes.** Friday's royale ([003-royale-arena.md](003-royale-arena.md), `model/royale/`, `scenes/royale/`) is replaced by Saturday's duel. Whether any of it survives (storylets as events, the Rewards display) is still open.
- **The calendar changes shape:** from Sat–Thu at one slot a day then Friday, to Sunday, Mon–Fri at three slots a day, then Saturday.
- **School's slot flow mostly survives:** conditions, scenes in ink, the pure `nextSlotStep`, cards, stories in the box.
- **Battle becomes the duel, training and elites,** and combat changes significantly (separate design). Rounds (one for training, two for elites, three for the duel), a loadout of techniques and passives, and potions between rounds are new.
- **Set aside, not deleted:** social stats, the constellation, bond, hangouts, gifts.

### Combat: Battle, as it is, with four changes

Battle already fights in rounds with picked loadouts. The PoC uses it rather than waiting for the new combat:

- **Rounds by activity:** training is round 1 only, an elite rounds 1–2, the duel all 3. The enemy's escalation between rounds stays.
- **Loadouts from what you own:** every round's loadout is fielded from the player's techniques, not every technique, with mana (battle 0.6.0: no opening limits, no shattering).
- **HP comes in and goes out:** Battle starts at the run's HP and hands back what's left (as the royale's fights do with `returnTo` and a `FightOutcome`).
- **A loss ends the run.** Fleeing is off.

Potions used between rounds need a hook in Battle's between-rounds screen. Relics need hooks wherever their effects apply.

### Open questions

- **Scouting and intel** are a later feature.
- **Paths, columns and straight bias:** tune in play, for camp length and how often you get to choose (now 4 paths, 5 columns, 40%).

## Plan

Built before this workflow: the proof of concept went in as one pass (see Decisions).

### Slice 1: the duel master's schedule ✓ 2026-12-17

From the 2026-12-17 playtest. Design: "The duel master's schedule".

- **Rules:** `generate` builds a schedule of overlapping sessions from a seed, with the fixed slots and the activity roll's rules; `run` joins any session not yet started, plays dead slots as a random activity rolled on arrival, and ends sessions as camps did. Save version up; old runs dropped.
- **Sunday:** Lorn on the stage with his intro quip (`week-sunday.ink`), then the opponent, the boon, and the schedule posted.
- **The calendar** in the box over the stage: sessions as bars, **?** for dead slots ahead, tap a session for Join or Not now.
- **Checked by:** `tst/model/week/` (the schedule's fixed slots and rules, sessions overlap, joining only sessions not yet started, dead slots rolled on arrival); played from New game through Sunday and a few sessions on a phone-sized pane, including waiting through dead slots for a later session.

## Playtests

Earlier findings from play are under Decisions.

### 2026-12-16

- **Played:** the proof of concept, with battle 0.6.2 (enemies at 1 HP, Punch 0.3s, for testing).
- **Notes:**
  - Too many rewards at once. Make a reward screen where you tap each reward (gold, a potion, the technique reward), and each one triggers when tapped.
  - Events: you need to be able to see the results of your choices (for now).
  - Events shouldn't repeat. When they run out, say there are no more events and heal 12 HP.
- **So:**
  - **Spoils (feel, as asked):** a won fight no longer gives anything by itself. It ends on a list, one tap each: the gold, a potion if one dropped, the elite's relic, and "Pick a technique", which opens the three cards (with Back). "Move on" skips what's left; taking the last one moves on by itself. A potion can't be taken while every slot is full. A relic's healing after a fight still happens at once. (`RewardItem`, `claimReward`, `leaveRewards`; screens `reward` and `cards`; save v14 turns a waiting technique pick into spoils.)
  - **Event results (feel, as asked):** after an event's story, a box lists what it came to ("-30 gold", "Got potion: Iron Tonic", "-12 HP"), or "Nothing changed.", then Continue. HP lost in an event now shows too (a `hurt` event and banner). Only for events; not saved, so a reload skips it.
  - **Events don't repeat (rule, as asked):** once every event has played, an event slot plays `week-news`'s `no_events` line and heals 12 (`tuning.noEvents`).

### 2026-12-17

- **Played:** the proof of concept with the HUD and full-bleed stage (battle 0.6.4), read against the new Presentation rules in `docs/living/design.md`.
- **Notes:**
  - The map generation looks terrible right now.
  - Instead: at the start of the week the school is assigned a **duel master**, who gets a little intro quip, then makes a **schedule on a calendar**.
  - The schedule is meant to give the player pathing decisions, so there needs to be some decision making before then.
  - The screen looks too much like StS. It should be a calendar: a UI component over the stage, in the message box's presentation.
  - "Dead days" with no proposed schedule: the player does a random activity.
- **So:**
  - **The duel master and the schedule (rule, spec):** put to the owner; designed as "The duel master's schedule" (Design), replacing the route graph. Lorn is the one duel master for now. Plan: slice 1.
  - **The calendar over the stage (feel):** in slice 1: the stage stays up, the calendar sits in the box.
  - **Dead days (rule):** any slot outside a session is a random activity, hidden as **?** until reached. The owner chose that you can join any session not yet started, so waiting through dead slots for a better one is a choice.

### 2026-12-17 (2)

- **Played:** the schedule (slice 1) and the duel week's fights, battle 0.7.0.
- **Notes:**
  - The thief attacks far too fast, and Needle Jab is too fast: attacks need to leave time to react. The announcement should be one standard time, not part of an enemy's behaviour.
  - No captions explaining the UI ("Field what your mana covers", "Mana 6: fielding 5, 1 carries over"), now or later.
  - Training should be against beasts; sparring against other students.
  - Sessions are just a run of activities: nobody signs up, and the box describing one goes. The calendar says it all, in its own modal: a row per slot (Monday Morning, Monday Afternoon…), a column per option.
  - Between slots everything fades but a calendar in the top right corner, which turns to the next slot (like Persona 5), then the stage fades back in.
  - Technique picks are cards pulled down over the stage, not choices in the box; the spoils are a modal.
  - The HUD: potions as icons, relics as their own bar of icons (a default icon for now), a tooltip on tap until something else is tapped; no "HP" label, no date. The menu loses its bag and potion tabs. Gold, relics and potions show arriving on the HUD instead of the reward jingle and banner.
  - Events: each choice is the flavour with what it does under it ("Participate / Lose 8 HP, select a reward technique"). Results show as the rest of the game shows them (a hurt like a hurt in a fight, the technique cards), then flavour in the box. No game terms in the box: it's for flavour.
  - The main menu needs a glossary of every enemy and technique with all its data (maybe an editor later).
- **So:** all built as asked (see Decisions, "2026-12-17, the schedule as a calendar").

## Decisions

- **2026-12-15, the proof of concept as built:**
  - **Code:** `model/week/` (`generate`, `run`, `view`, `types`; tested in `tst/model/week/`), `data/week/` (`tuning`, `content`, `text`), `scenes/week/` (`Week`, `weekStore`, `WeekView`, `weekMap`). The main menu's **Duel week** and `?scene=Week` (dev) start or continue a run.
  - **Battle got three optional inputs** (`BattleData`: `rounds`, `maxHp`, `owned`), narrowing its content and the enemy's rounds; without them it fights as before. (A fourth, `passives`, went with battle 0.6.0's mana: the player fields what they own, with no limit but mana.)
  - **Relics and potions work outside fights only** (max HP, healing and gold after fights, the infirmary, shop prices, technique offers; potions drunk from the menu). Ones that act in a fight wait for the new combat.
  - **The map is drawn down the stage:** days down the side, the 7 lanes across. Camps are bands; drop-ins are single nodes.
  - **Events** are four placeholder ink stories (`week-event-*.ink`); Sunday's reveal is `week-sunday.ink`, the lines around activities `week-news.ink`. New ink functions: `max_hp`, `add_max_hp`, `add_technique`, `add_relic`, `add_potion`; in a week `hp`, `add_hp`, `gold` and `add_gold` are the run's.
  - **Found in play: long camps.** At a 70% straight bias half the weeks had a camp running the whole week; the bias is now 40% (see "Generating the week").

- **2026-12-17, the duel week replaces School and the royale.** The owner decided the duel week is the game's loop; School and the royale were removed: their scenes, rules, data, stories, tests and living docs (`school.md`, `royale.md`), and `WorldMap`. Feature docs 001–003 are marked superseded. What the week needed moved out first:
  - **Places:** `#place` looks are in `src/data/places.ts` (`PLACES`, `PlaceLook`), the school's seven places' looks; the royale's arena places and its dark look are gone (Battle's `dark` input with them).
  - **Rewards** (`scenes/ui/Rewards.ts`) shows the gold pop-up and banners only; bond, stat and star rewards went with School.
  - **The save** is `gold`, `stats`, `flags` and `week` (save v15 drops the rest: ELO, students, calendar, stars, history, intel, inventory, knowledge, the royale).
  - **Ink:** `game.ink` has `stat`, `add_stat`, `flag`, `set_flag`, `name_of`, `gold`, `add_gold` and the week's functions; School's and the royale's functions and shared endings are gone. `forest.ink` keeps the witch's trust as a stat.
  - **The main menu:** Continue and New game go to the week; the separate "Duel week" item is gone.

- **2026-12-17, presentation:**
  - **Full-bleed on every stage screen:** the art fills the screen, the box is a fixed bottom third over it on a scrim (what doesn't fit scrolls); see `docs/living/ink.md`.
  - **A HUD along the bottom of the box, on every screen of the week:** health, gold, the day and slot, and the menu button (dimmed during stories). It replaces the status block on the camp pick, spoils and results screens and the corner button; who's waiting on Saturday moved to the menu's Build tab.
  - **Fights keep the HUD** (`ui/Hud`, shared with the week; `BattleData.hud` carries the run's gold and day), with a settings menu that opens outside rounds. Battle's own screen: the enemy's name and health at the top, behind its portrait; no round counter (battle 0.6.4).

- **2026-12-17, the duel master's schedule** (playtest 2026-12-17): the route graph is replaced by a schedule of overlapping sessions posted by the week's duel master (rotating; Lorn for now). Between sessions the player can join any session not yet started; slots outside a session are dead slots with a random activity, hidden until reached. The map becomes a calendar in the box over the stage. See Design, "The duel master's schedule"; built in slice 1.

- **2026-12-17, slice 1 as built** (differences from "The duel master's schedule"):
  - **The calendar is days across, morning to evening down,** like a phone's week view, not days down: 15 slots with up to three sessions at once didn't fit the box that way (only Monday and Tuesday showed). Each day has the player's own column (marks for what was played, the joined or picked session's activities, `?` for dead slots on the way), then a narrow column per session running at once; sessions are blocks with the instructor's short name written down them, wrapping onto the next day. The calendar sits under its title at the top of the box on both the pick and the session screens; the list of sessions, or the picked one with Join or Not now, is below it.
  - **Generation:** sessions are laid along 3 lanes, each a row of sessions 2–5 slots long one after another; lanes after the first start up to 2 slots late, and a lane has an empty slot between sessions 20% of the time (`tuning.schedule`). In 500 simulated runs taking the earliest session each time: about 12 sessions a week, 3.3 slots each, 4.3 picks a run with 7 sessions to pick from, and 0.6 dead slots.
  - **The no-repeat rule** (no elite, infirmary or shop right after the same kind) holds inside a session and for a dead slot after whatever was just played, but not from the end of one session into the start of the next: a session's activities are shown before it's joined, so they aren't changed on arrival.
  - **A dead slot** plays `week-news`'s `dead_slot` line, then its activity; a fight there is dressed as any student but the opponent.
  - **Code:** `Session` and `WeekSchedule` replace `WeekNode`, `Camp` and `WeekMap`; the run keeps `master`, `schedule`, `session` and `played` (a slot's activity and session). `weekMap.tsx` became `Calendar.tsx`. Duel masters are `DUEL_MASTERS` (`data/week/content.ts`: their character and Sunday story); Lorn is a character with a voice. Save v16 drops runs on the old map.

- **2026-12-17, the schedule as a calendar** (playtest 2026-12-17 (2)); differences from Design and slice 1:
  - **Sessions are runs of activities only:** no instructors or students (`INSTRUCTORS` and `Session.instructor`/`students` are gone; save v17 strips them). Picking one shows nothing in the box: the calendar is the whole story.
  - **The calendar is a modal over the stage, rows down, sessions across:** a row per slot, Monday Morning to Friday Evening, the player's marks beside it, then a column per session running at once (`Calendar.tsx`). Tap a session to pick it, Join to join. Outside the pick it opens from the corner calendar to look.
  - **The corner calendar** (top right, "Monday / Morning") replaces the HUD's day. Between slots the stage and every bit of UI but it fade out (`store.shifting`), it turns to the next slot, then the stage fades back in (`Week.shift`).
  - **Who you fight:** training is against `enemies.training` (the beast); sparring (`elite`) is against a student other than the opponent, as their own fight if they have one (`fighters`), else a sparring fight dressed as them. The easy and hard pools and `hardFrom` are gone.
  - **The spoils are a modal; technique offers are cards** pulled down over the stage (`CardPrompt`: the spoils' offer, an event's `pick_technique()` offer, or a technique given by a boon or event, taken with a tap).
  - **The HUD** (`ui/Hud`): the relics' bar above it, then HP (no label), gold, the potions' icons (empty slots hollow). Tapping one shows its tooltip until something else is tapped; a potion's has Drink. Things gotten pop in, gold pulses. Icons default to `DEFAULT_ICONS` (`data/week/content.ts`) until a relic or potion has its own `icon`. The menu is Build and Settings. `Rewards` and `RewardView` (the gold pop-up and banners) are gone.
  - **Events:** choices carry `<outcome>` lines; what ink changes is shown as it happens (a hurt shakes the HP bar and stage and floats its damage, as in a fight) and holds the story until seen (`StoryPlayer.hold`); `pick_technique()` puts up cards and waits. The event results box (playtest 2026-12-16) is gone: the UI shows the results. The crossroads event became Participate (lose 8 HP, pick a technique) or Abstain (a random potion).
  - **The glossary** (main menu): every enemy and technique, all their data (`model/glossary.ts`, `scenes/glossary/`).
  - **Battle 0.7.1:** one announcement time for all (`ANNOUNCE_MS`), a slower thief, no mana captions.

- **2026-12-21, stances (battle 0.23.0, [007-stances.md](007-stances.md)):** fights use the stances proof of concept, which changes the week's side of Battle:
  - **The loadout is the run's** (`WeekRun.stances`: three stances of four action IDs, the starting kit to begin; save v19 gives old runs it). The menu has a **Loadout** tab (tap a slot, then a basic or an owned action, or empty; `setLoadoutSlot`, `loadoutActions`), with Build and Settings. Battle gets `stances` in place of `owned`; nothing is fielded per round.
  - **Every fight is the knight** (`enemies.duel`, `training`, `sparring` and `fighters` are all `knight`): the other enemies are shelved until reworked. Students without a fight of their own spar as her, dressed as them.
  - **Rounds are HP bars:** training is one, sparring two, the duel three, as before. No potions in fights; no mana.
  - **Triple Strike and Flurry are gone** from the cards (save v19 takes them out of runs). Passives are still dealt as cards, though they do nothing in fights for now.
- **2026-12-22 (battle 0.31.1):** passives are out of the technique cards, the shop and runs (save v20). Three techniques are left to find: Deathblow, Charge and Sprint. Cards no longer say "active" or "passive".

- **2026-12-22, camps joined midway** (from the owner, rethinking the week after the stances rework): picking the best activity each slot leaves nothing to plan, so the schedule goes back to committing like a Slay the Spire map while staying a calendar.
  - **No dead slots.** Where a session ends, the player joins any session **running in the next slot,** just starting or midway, and is in it to its end. Sessions that start later can't be waited for. `rollActivity` is only generation's now, `week-news`'s `dead_slot` knot is gone, and `PlayedSlot.session` is always set.
  - **Generation** (`generate.ts`) lays the lanes again until Monday morning and every slot after a session ends is a real fork: at least 2 sessions running (`tuning.schedule.options`), and at most one of them over in a single slot. Sessions are 3–6 slots (were 2–5), every lane can start on Monday morning (`stagger` is gone), and two sessions never hold the same elite, infirmary or shop in the same slot.
  - **Over 2,000 simulated weeks** with random picks: 4.2 picks a run from 2.7 sessions each, 3.6 slots a pick, 45% of them joined midway, 10% one-slot stays, an infirmary next at 17% of picks, 0.9 infirmaries and 0.7 elites a run. The first pick puts about a quarter of the week out of reach.
  - **The calendar is icons:** an activity a cell, the day's letter and the time of day's icon down the side; names stay for screen readers and on hover. The whole week fits without scrolling. The column of marks is gone: slots played are gold in their own session, and a session joined midway lights only the slots that are left.
  - **Save v21** drops runs on the old schedule (they could reach a slot with nothing to join).
  - **Not settled:** a reward for finishing a session joined at its start.

- **2026-12-22, more events:** half of every week was training, so sessions looked alike. Events are 37% of rolls (were 22%) and training 38% (was 53%). Six more placeholder events (`week-event-brew`, `-fence`, `-experiment`, `-run`, `-blood`, `-veteran`) make ten, so a run seldom runs out of them.

- **2026-12-22, a smaller start, and a stop between slots** (from the owner):
  - **Three shops in the whole schedule** (`tuning.schedule.shops`), in slots picked at random: never two in the same slot, nor back to back in a session. They're no longer rolled.
  - **Between slots the schedule comes back up,** and the player goes on to what's next (Next, or tapping its cell), even with one way to go. Saturday's infirmary and duel are on the calendar too, with who the duel is against.
  - **Sunday is a pick of 1 of 3 named stances** (`STANCES`), in place of the boons. It goes to the starting stance it suits and can be moved. Lorn's intro is skipped (`tuning.intro`), its story kept.
  - **Actions are copies.** `WeekRun.techniques` holds every copy owned, the starting six included; each fills one slot, and offers can repeat what's owned. There are no free basics.
  - **The menu's tabs are Stances and Settings.** Stances shows all three two by two, as in a fight: tap a slot, then another to swap, or a spare action to place it; tap two stances' names to swap which is the named one. Build is gone (its opponent is on the calendar).
  - **HP:** 80 of 100 on Sunday (was 60 of 60). Enemies and heals weren't changed to match.
  - **Gold plays the reward sound** (`vow-made`): there's no gold sound.
- **2026-12-22, events, committed slots, injuries, upgrades** (from the owner, going through Slay the Spire's Act 1 events):
  - **22 events replace the ten placeholders,** each a parallel of an Act 1 or any-act event, named beside it in `data/week/content.ts`. Numbers are StS's, from memory, but Three Parcels' +10 max HP. Left out by the owner: Face Trader, Wheel of Change, Match and Keep, A Note For Yourself. An event can need something to come up (`needs`: gold, an injury), and can start a fight (`WeekFight.event`).
  - **Slots are committed,** so removing an action means something: an action goes in an empty slot when it's won or bought, for good, and a full slot can't be filled over. Slots swap places only inside their stance. There are no spare actions (`WeekRun.techniques` is gone); with no empty slot, a technique can't be taken.
  - **Stances are owned** (`WeekRun.stances`, `equipped`): any number, three equipped. **Wednesday's treasure is a named stance,** 1 of 3, with one random action, instead of a relic.
  - **Injuries** are the events' curses: in a random slot of an equipped stance, empty or not, weakening only that stance. What's under one can't be used or changed until it's treated.
  - **Upgrades:** one for every action (battle 0.33.0).
  - **The infirmary is one of three:** heal, treat an injury, upgrade an action. Saturday's too.
  - **What changes slots reaches every stance owned,** equipped or not; only new injuries keep to the equipped ones.
  - **Burning an action** (The Bonfire) goes by what it is, as there's no rarity: a kind in the starting kit heals 5, another heals fully, an upgraded one +10 max HP as well.
  - **Save v23** drops runs from before.
  - **Save v22** drops runs on the old kit.

## Brain Dump
- Holy shit. Everybody gets assigned a duel. And the preparation and training. You have a match on the upcoming Friday. And you spend the week finding out what they’re preparing to do. Or helping your friends with their duels. It can be an assigned grudge match. Friendly rivalry. Your ELO ranking can go up or down. Man fuck all this battle royale bullshit. 
	- You still have all the anime drama. Making bets. Someone asks you to make a bet on who’s going to win between mage and witch. They’re angry at each other. Blah blah blah. 
	- I’m potentially getting wet out my butthole. Okay so it progresses week after week tourney style? Nah that’s too much time commitment for a school perspective?  Hmm you get three rounds? Of 16. You can help people in between rounds. Collaborate. Trade items. Etc. you go in with a certain amount of points. You can allocate around. Team battles?  
	- Okay so everyday a boss battle. Are there any wiener fights?  Maybe training segments. Okay so you’re balancing winning against them. 
	- Okay this gives the feeling of sparking or whatever. Okay so some randomness on what your prize is going to be. Or whatever. Or what the stakes for a difficult fight are. Okay so what would lead you to “betray” people. Taking dishonorable means to gain an edge in the duel. Cheating. Getting insider information. Hmm. Oh my fucking god. The schooling is built into combat somehow? 
- Camps that have players commit to a variety of activities and choices within camps. train and then you go to fight the fucking duel you've been prepping for.
	- I'll think about events and ideation later
- Tutorial and Message to Dylan
	- Showcase.
	- Nemesis System
- Your dad beats your ass in the beginning of the game.
	- This is the demo
- Presumably the constellation system can still work. I still need to think through the rest

# Game Plan
- For now ignore metaprogression outside the context of the each weekly duel run
	- So we're going to ignore Social Stats, the Constellation, and Relationship points
	- We're purely focused on making the core game loop fun and then we figure out the game's week over week loop
- Okay so at first we're going to draw big parallels between Slay the Spire's navigation.
	- The idea is that players will be building out their "build" to challenge the person they're dueling
	- They will train and fight elites at the risk of losing health. Winning nets them resources. 
	- They will accumulate resources in other ways.
- Resources
	- Techniques - Variety of active and passive techniques players can choose from
	- Relics - Items that provide a variety of effects, Always equipped
	- Potions - Limited to 3, can be used in between combats or rounds, provides a variety of effects
	- Health
- Each duel takes place across one calendar week. Sunday rest. Weekday prep. and Saturday Duel. 
	- Sunday rest is mostly a filler day for the meta-progression we talked about ignoring previously so ignore it. 
	- Weekdays have three slots. Morning, Afternoon, Evening
	- On Sunday you can select from 1 of 3 randomly selected boons 
	- During each slot players will choose from a variety of activities
		- Training - A quick battle with 1 round. Able to select 2 techniques and 1 passive.
			- Rewards - Gold
			- Pick 1 of 3 Techniques. Have the presentation for techniques be like a card like in slay the spire. 
		- Elite - Not sure what the flavor for this yet, but a stronger battle with two rounds. Same rewards as training but you also get a randomly selected relic. (perhaps a strenght limited instructor fight)
		- Events - Like StS events. Choose from a variety of options
		- Treasure - There will always be a treasure that provides a relic mid week
		- Infirmary - Place to heal (maybe option to upgrade a technique?)
		- (not sure if I'm missing any)
	- Saturday Morning slot is always infirmary
	- Saturday afternoon is for the Duel. There is no Saturday evening 
- Camps
	- Camps are lead by instructors. 
		- The flavor is that it's a War Academy and instructors oftentimes leave to fight on frontlines. They come back and hold camps which are a collection of activities from the previous day.  
		- You have to commit to camps and they can overlap and lock you out of other camps. 
		- Camps are also attended by other students and can influence what events, fights are within the camp (with the instructor also influencing the camp)
- Dead Time
	- Okay so with this there are probably days where you might not have instructor lead camps?
	- Not sure what to offer here, I feel like the rewards shouldn't be as good as instructor lead to encourage people to do camps. 