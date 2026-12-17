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

Built before this workflow: the proof of concept went in as one pass (see Decisions). Slices after it aren't planned yet; the open questions come first.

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