# Battle: escalating duels

**Living doc:** the battle as it is, kept true with every patch. What changed, and when, is in [battle-changelog.md](battle-changelog.md).

The ring battle, built around one idea: **fights escalate like an anime fight.** A fight is a run of rounds; between them both sides take up more, and the power climbs. How much the player fields in a round is bought with mana, and mana saved now is power later, so the climb can ebb. The enemy has no mana: it fields everything it owns.

The duel week calls it through `BattleData`.

## Scope

- **A fight is rounds:** every enemy is beaten in 3 rounds of 80 HP. Each round is a duel on the ring from the enemy's full HP; the player's HP carries across. Losing any round loses the fight; winning the last wins it.
- **Loadouts:** every quadrant has a basic action (Block, Punch, Sprint, Kick), free. Before every round the player gets their mana income and fields what they can afford from what they own, putting actives over the basics and passives on (every technique in a test fight; a duel week's own); what isn't spent carries over. The enemy has no mana: it opens with its own techniques, takes up one more between rounds, and fields everything it owns.
- **No healing between rounds** but Second Wind: a duel week's HP is the run's.
- **Gauges, not cooldowns:** every active has its own gauge, like Sprint's, and stays on the button once it's put there, used as often as its gauge allows. Every press costs, a hold costs a second, letting a charge go costs; using one without enough locks it out for a few seconds. The button does only what the active on it does.
- Four test enemies (the thief, the knight, Rena, the beast).
- Tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, and a table of their techniques); rules in plain modules under `model/battle/`.
- `BattleData` (HP, the player's build, a place, ambush, flee, `returnTo`) is how the duel week starts a fight.
- Not in it yet: potions while preparing, upgraded techniques (Charge+, a passive+) unlocked by a build, enemies picking by personality.

## The ring

**The ring stays.** An indicator spins around the enemy. The enemy has **4 hit zones**, one per limb at the ring's diagonals:

| Limb | Angle |
| --- | --- |
| right arm | 45° |
| right leg | 135° |
| left leg | 225° |
| left arm | 315° |

Each zone has a small crit band (3°) at its **centre**.

**One action button** sits at the bottom of the screen, between the four slots, with no text: its border says what it does (dim with nothing on it, gold with a technique on it, blue guarding). **With nothing on it, it does nothing:** every blow, clash and answer comes from an active.

**Enemy attacks** work as before: an announced action whose hits appear on the ring as arcs with a countdown. **Every action is announced for the same time, whoever the enemy** (`ANNOUNCE_MS` in `data/battle.ts`, 1s; a rush shortens it): announcing is how the player gets time to react, so it isn't part of an enemy's behaviour. An enemy's pace is its cadence and its windups, and they leave room to react too.

**Clash:** a blow while the indicator is inside an incoming attack's arc meets it: the attack is cancelled, and **what the blow didn't cover spills over as damage**: the attack's damage less the blow's × its clash factor (less armor).

- A Punch (5) into Needle Jab (10): 5 spills. A Kick (10): nothing. A full Charge (40) into Crescent Cleave (30): nothing.
- **There are no weights:** a blow's damage is what makes it big. Big blows are drawn thicker and darker (`BIG_HIT`, 20 damage or more).
- **Crit zones:** every enemy hit has one, a pale gold band down the middle of its arc, 3° wide like a limb's crit band (`attackCritWidth`). A clash there spills nothing; an answer there can spend nothing (Evade).

**Player limbs:** enemies don't target a limb on the player. The player's quadrants are the parallel to the enemy's limbs: each holds the one active the player put there, and the passives that sit on it.

## Actives (the player)

Around the action button are the **slots**, one per quadrant, in the corners of the ring's limbs (left arm top left, right arm top right, legs below), each showing the active the player put there, else the quadrant's **basic action**. **Actives have no limb of their own:** any can go on any quadrant, over its basic; when it's taken off, the basic comes back.

| Basic | Quadrant | What it does | Costs (refill) |
| --- | --- | --- | --- |
| **Block** | left arm | Hold: every blow blocked whole, for up to 0.6s. No damage. | 20 a press, 100 a second (3s) |
| **Punch** | right arm | A blow, 5 (10 on a crit), clashing at its damage. | 35 a press (6s) |
| **Sprint** | left leg | Hold: the indicator at 300°/s, for as long as its gauge lasts (2s on a full one). Holding over thorns still hurts. | 0 a press, 50 a second (8s) |
| **Kick** | right leg | A blow, 10 (20 on a crit), clashing at its damage. | 60 a press (8s) |

Basics are in `BASICS` (`data/battle.ts`), free and never picked.

1. **Tap a slot** to put its active on the button: the button's taps (and holds) are the technique. **It stays there,** used as often as its gauge allows, until another slot is tapped (switching) or its own slot is tapped again (taken off). Switching and taking off cost nothing.
2. **Every active has its own gauge,** all the same size (`GAUGE`, 100 points), refilling empty to full over its `refillMs`, but not while its hold is under way. Gauges start a round empty (full if the player ambushed the enemy). The slot shows it: dark over the slot for what's spent.
3. **Using it costs** (`costs`): every press (a tap, or the start of a hold) costs `press`; a hold costs `hold` a second while it's under way; letting a charge go costs `release`. A clean answer gives its press cost back (`refund`: Parry when it lands, Evade on a crit).
4. **Overuse is punished:** a press the gauge can't pay for does nothing and **locks the active out** for `LOCKOUT_MS` (3s): its slot turns red, and it can't be pressed or put back on the button until it's over (its gauge keeps refilling). Whether there's enough is the player's to know; nothing warns them.
5. **A hold that runs its gauge dry ends:** a guard drops, a sprint stops, and **a charge goes off by itself** where the indicator is. Letting a charge go still costs `release`: without enough, the blow lands and the charge is locked out.
- **No blocking with a technique on the button** unless it's a guard; holding does only what the technique says.
- Some techniques change the indicator's speed while they're on the button.

| Active | Cost | Indicator | What it does | Costs (refill) |
| --- | --- | --- | --- | --- |
| **Evade** | 2 | 200°/s | Tap inside an attack's arc and that blow misses, however hard it hits; in its crit zone its press cost comes back. No damage. Outside any arc it's a miss. | 40 a press (6s) |
| **Sunder** | 2 | normal | A light blow on a limb, 6 (12 on a crit), that counts triple toward breaking it. Passes through arcs. | 40 a press (7s) |
| **Deathblow** | 2 | 80°/s | Tap on a crit band: 28. Anywhere else is a miss. | 60 a press (7s) |
| **Charge** | 3 | speeds up | Hold to charge (2s to full), let go to strike: 8–40 (+10 on a crit), building exponentially; the indicator speeds up the same way, 120 to 360°/s. Goes off by itself if its gauge runs dry. | 15 a press, 25 a second, 25 to let go (7s) |
| **Parry** | 3 | 280°/s | Tap inside an attack's arc: cancels it outright, no damage; one that lands gives its press cost back. A miss is dear. | 70 a press (6s) |
| **Shield** | 2 | normal | Hold: up the moment the button goes down, every blow blocked whole, for up to 2s. | 25 a press, 35 a second (8s) |
| **Riposte** | 3 | normal | Hold, up to 2s: blows take half, and each strikes back at the limb nearest it for its damage. | 25 a press, 35 a second (9s) |
| **Sweep** | 4 | normal | Tap: clears every attack on the ring. | 100 a press (12s) |

**Stored actives** (`STORED_TECHNIQUES`) still work and are checked at Boot but are never offered. There are none: actives taken out of the game are deleted, not stored.

## Passives (the player)

Fielded like actives, for their cost, tapped on and off while preparing. Always on while they're in the loadout; each sits on its own quadrant (its icon on the slot), and several can share one.

| Passive | Cost | Quadrant | What it does |
| --- | --- | --- | --- |
| **Iron Skin** | 2 | left arm | Blows that hurt (a guard's share, a clash's spill) do 2 less. |
| **Quick Hands** | 3 | right arm | Gauges refill in 20% less time. |
| **Focus** | 2 | right leg | Crit bands twice as wide: the enemy's limbs' and its hits'. |
| **Second Wind** | 2 | left leg | 8 HP back at the start of every round after the first. |

## The screen

The stage and the text are the world; the battle's UI is laid over it, in the same places the whole fight (`design.md`, "Presentation"):

- **Top of the stage:** the enemy's name and health (`BattleStage`), its attack announced under them. Flee (if the fight allows it) at the top left.
- **The stage:** the enemy and the ring, up the whole fight but while the enemy talks, with its techniques beside its limbs. The hits' countdowns sit inside the ring.
- **The controls** along the bottom, the same while preparing and fighting: the four slots around the action button (Fight while preparing), the mana above them while preparing, the run's HUD under them.
- **The message box** only for words: the enemy's talk between rounds, the fight's end and the way on, the menu. It sits over the controls, which dim under it.
- **Pop-ups** while preparing (a quadrant's picker, an enemy technique) go over the lower stage, above the controls, with the stage still there behind them.

## Mana

**Mana fields the player's techniques, a round at a time.** The enemy has none (since 0.7.0): it fields everything it owns, every round. It's rent, not a purchase: what's fielded is paid for when the round starts and is gone after it, and the next round's loadout is paid for again.

- **Income:** before each round, the player's income for that round is added (`PLAYER.income`: 6, 7, 8). The list is by round; its last number repeats.
- **Cost:** every active and passive has one (`cost`); basics are free.
- **Banking:** what isn't spent carries over in full. A light round (fewer actives, more hits taken, so HP lost) buys a heavier one later.
- **Fight is closed** while the loadout costs more than the mana (a loadout carried over from a richer round); taking something off opens it.

## Preparing

**Before every round** the player fields their loadout on the controls they'll fight with: the mana above them (a pip for each point: lit for what the loadout spends, hollow for what carries over, red for what it costs too much; no words: the pips say it), the four quadrants as slots (an active filled, a basic plain). Tapping a quadrant pops up its **picker** over the stage (the quadrant gold while it's open): every active they own, each with its cost and a line on what it does (`description`), the one on this quadrant highlighted and one on another named; then the passives that sit on this quadrant. Picking an active puts it on the quadrant and closes the picker; one already on another quadrant swaps with what's there; picking the one already there takes it off, back to the basic. Passives toggle and leave it open. A tap elsewhere on the stage closes it. A new active or passive the mana doesn't cover (counting what it would replace) can't be picked. The first round starts on the basics; every round after starts on the last one's loadout.

**Between rounds**, first the enemy:

1. **It talks:** its story's knot for the round coming (`EnemyDef.story`, `battle-<enemy>.ink`, knots `round_2`, `round_3`…) plays in the message box: trash talk, and the player may answer. An enemy dressed as someone else (one of the duel week's cast) plays `battle-rounds` instead, narration about `them`.
2. **It shows the technique it took up:** the name types out at the top in its voice, it strikes its pose (its own art; not when dressed as someone else) with the pick's sound and a burst on the limb, then goes back to its plain art (`REVEAL` in `battleLook.ts`). Pageantry before it (a light, an FX, a sound) is the knot's, with tags.

Then preparing, laid over the stage (see **The screen**): the ring is up but still, and the enemy's techniques sit beside their limbs as badges. Tapping a badge pops it up over the stage: the technique's limb and what it does.

- **The enemy took up a technique** (by its `picks`, a badge beside its limb). An active replaces the active on its limb: that's how a technique upgrades (the thief's Hundred Cuts to Thousand Cuts, both on the left leg).
- **Fight** is the action button while preparing: it starts the next round, closed while the loadout costs more than the mana.

**The player has 60 HP**, carried across every round; Second Wind is the only heal.

## The enemy

- **An enemy opens with its own techniques** (`EnemyDef.techniques`, IDs in `ENEMY_TECHNIQUES`; at most one active per limb), and fields everything it owns, online from the start of every round.
- **Its behaviour** (`EnemyDef.behavior`, in its own file) says how it fights:
  - **Cadence** (`openingMs`, `pacing`): when it first acts, then bursts of actions `gapMs` apart and a rest after each burst. The thief is fast and busy, the knight comes in bursts with long waits, Rena is calm, the beast uneven.
  - **Moves** (`moves`): when it's due to act, it takes one of its actives that's off cooldown and allowed now, picked at random by weight; with none, the next of its plain attacks (`rotation`, no cooldowns). A rule names a technique (by ID, or every one of a kind) with a condition (`when`: its HP below or above a share, the player holding the button, the player's HP below a share) and a weight; the first rule naming it whose condition holds counts, and none holding means not now. An active no rule names is always allowed, at weight 1.
  - **Aim** (`aim`, or an attack's own): `random` (a random limb), `indicator` (where it is when the hits go up), `away` (the far side of the ring), `last` (the limb the player last struck).
  - **Picks between rounds** (`picks`): from its `pool` (every technique if left out), never one it has, at random by `weights`; picking by `counter`, three times as likely for each of the player's techniques it answers (`EnemyTechniqueDef.counters`); `rounds` sets a pick for a round, for story fights.
- **Actives** act on their own cooldowns, at most one per limb: a **signature attack**, a **heal** (an attack whose hits heal it if they land unanswered), a **stance**, a **rest**, a **rush**.
- **Passives** are always on: a **ward**, **thorns**, **armor**, **haste**, **momentum**, a **read**.
- Online techniques show as icons beside their limbs, further out for each on the same limb.
- **Breaking:** damage to a limb with techniques on it counts toward breaking it; at the most `breakDamage` of theirs, **every technique on that limb goes offline until the round ends**. A ward stops damage to the limb it covers, so its techniques can't break until the ward does.

What the effects do:
- **Ward:** one limb at random each round, never its own, takes no damage.
- **Thorns:** two limbs picked each round, each with thorns over it, spilling past its edges a random amount (`spread`), drawn as green spiked bands. Holding the button (guarding or charging) with the indicator over them hurts, every second; elsewhere they do nothing.
- **Armor:** two limbs, picked each round, take 3 less from every blow, toward breaking too.
- **Narrow:** every hit of the enemy's is narrower on the ring (its crit zone no wider than it), so clashes and answers (Evade, Parry) have less room. Guards don't care where a blow is, so they're untouched.
- **Momentum:** every blow of the enemy's that isn't clashed or answered is a stack (up to 3), each making its wind-ups and rests 10% shorter; a clash, an answer or a break takes them all.
- **Read:** a blow on the same limb as the last is caught: no damage, and every one of the player's gauges loses 2s of refilling.
- **Super armor** (on an attack): it can't be clashed; a blow into it goes through to the limb at half damage and it still lands.
- **Stance:** announced, then up for 3s: every blow on a limb is parried and struck back at (one counter at a time). A full charge breaks it.
- **Rest:** announced, then 3.5s without attacking, healing 4 HP a second (14 at most); a blow that lands ends it and flusters the enemy.
- **Draw:** hidden until its last moments; a crit clash or answer **staggers** the enemy. **Turning cut:** jumps round the ring partway through, untouchable until it does.

### Enemy techniques

| Technique | Limb | Kind | Does | Breaks at |
| --- | --- | --- | --- | --- |
| **Hundred Cuts** | left leg | active | Three quick 7-damage cuts in a run along the ring (0°, 30°, 60° from where it aims), every 8s. | 24 |
| **Thousand Cuts** | left leg | active | Hundred Cuts grown: five 7-damage cuts in a run (25° apart, 0.4s apart), every 8s. Replaces Hundred Cuts. | 24 |
| **Crescent Cleave** | right arm | active | A 30-damage blow, every 10s. | 30 |
| **Oathblade** | right arm | active | A 24-damage blow with super armor, every 11s. | 30 |
| **Swallow Return** | left arm | active | An 18-damage turning cut, every 9s. | 24 |
| **Iai: Severing Draw** | right arm | active | A 28-damage draw with a 9° crit zone that staggers 2.5s, every 14s. | 30 |
| **Maul** | right arm | active | An 18-damage wide blow, every 12s. | 24 |
| **Vigil** | right leg | active | A counter stance (Riposte, 12), every 14s. | 24 |
| **Tea Time** | left leg | active | A heal: a slow mark away from the indicator; unless clashed or answered, it heals 14 (a guard doesn't stop it), every 16s. | 24 |
| **Iron Ward** | left arm | passive | Wards one other limb, picked each round. | 24 |
| **Bramble Skin** | right leg | passive | Thorns over two limbs, 5–25° past them: 24 a second. | 24 |
| **Bristle** | right leg | passive | Thorns over two limbs, 10–35° past them: 16 a second. | 24 |
| **Plate Armor** | left arm | passive | Armor on two limbs. | 24 |
| **Momentum** | left leg | passive | Momentum, up to 3 stacks. | 24 |
| **Razor Edge** | right arm | passive | Narrow: every hit 40% narrower. | 24 |
| **Mind's Eye** | right leg | passive | A read. | 24 |
| **Quickstep** | left leg | passive | Haste: wind-ups and rests 15% shorter. | 24 |

**Stored enemy techniques** (`STORED_ENEMY_TECHNIQUES`) are checked at Boot but never picked or fielded: **Frenzy** (a rush: 4s of attacks back to back and 30% faster, then a 6s rest, every 18s), out since 0.7.0.

### The enemies (demo)

Every enemy: 3 rounds of 80 HP.

| Enemy | Cadence | Rotation | Moves | Opens with | Picks |
| --- | --- | --- | --- | --- | --- |
| **Thief** | quick: 1–2 actions 1.2–1.6s apart, 6.5–8s rests | Needle Jab (10, wound up 2.8s) at the indicator | Hundred Cuts whenever it's ready | Hundred Cuts, Momentum | set: Razor Edge before round 2, Thousand Cuts (replacing Hundred Cuts) before round 3 |
| **Knight** | bursts: 2–3 actions 0.5–0.8s apart, 6.5–8s rests | Pommel Strike (10), Shield Bash (14) at the limb you last struck | Vigil only while you aren't holding the button, favoured | Oathblade, Vigil, Plate Armor, Momentum | Iron Ward (favoured), Maul, Quickstep, Mind's Eye |
| **Rena** | calm: 1–2 actions 0.9–1.4s apart, 5.5–7s rests; ink announcements | Draw Cut (8) at the indicator, Kesa Slash (7 + 7) | Tea Time only once she's under 75% | Swallow Return, Tea Time, Mind's Eye, Iron Ward | Iai always before round 3; else Quickstep, Vigil, Plate Armor, by counter |
| **Beast** | uneven: 2–4 actions 0.5–1.2s apart, 3.5–6s rests; no pose | Snap (7), Swipe (10) | Maul favoured | Maul, Hundred Cuts, Bristle, Momentum | Quickstep, Plate Armor, Bramble Skin |

The main menu's **Battle** lists every enemy in `ENEMIES`, with its rounds and HP. `?scene=Battle&enemy=knight` (or `rena`, `beast`) in dev. In a duel week, the knight and Rena fight with their own.

## Inputs (`BattleData`)

- **HP, max HP, what the player owns, rounds:** a duel week's run (`hp`, `maxHp`, `owned`, `rounds`).
- **`place`:** fights where `#place` would show it (`data/places.ts`). **`dressAs`:** the enemy fights as one of the cast.
- **`ambush: 'you'`:** in round 1, the enemy's actives start on their cooldowns, and the player's start ready.
- **`ambush: 'them'`:** in round 1, they attack from the first moment.
- **`fleeable`:** a small Flee button, during rounds and while preparing.
- **`returnTo`:** the scene the fight goes back to, handed a `{ fight: FightOutcome }`.

## How it's built

**One shape for every active.** Player actives are `TechniqueDef`s (`model/battle/types.ts`): an `ActionDef` plus a `cost` (mana), its gauge's `refillMs` and its `costs` (`press`, `hold` a second, `release`).
- **A tap:** a **blow** (`damage`, `critDamage`, `clashFactor` (0 passes through arcs), `breakMultiplier`, `critOnly`) or an **answer** (cancel one attack or `all`; its press cost back `always`, on a `crit`, or `never`; `look` is only presentation).
- **A hold:** a **guard** (`takes` a share of each blow, up for `maxMs`, `counter`) or a **charge**.
- **An optional `indicatorSpeed`.**
- **Rules for a press:** with only a hold, it starts the moment the button goes down; with a tap, a press held `holdMs` is the hold, or nothing if there's none.

**Passives** are `PassiveDef`s (`armor`, `cooldown`, `focus`, `second-wind`); enemy techniques are `EnemyTechniqueDef`s, active or passive by their effect (`isActiveEffect`). All three are data by ID.

**Where things are:**
- **`data/battle.ts`** holds what the game is: `PLAYER` (health, indicator speed, `attackCritWidth`, mana `income`), `LIMBS`, `TECHNIQUES` and `STORED_TECHNIQUES`, `PASSIVES`, `OPENING_LOADOUT`, `MATCH_CONTENT` (what a match reads) and `HIT_STOP_MS`. Every field is documented in `model/battle/types.ts`.
- **`data/enemies/`** holds the enemies: one file each (`thief.ts`, `knight.ts`…, an `EnemyDef` with its `behavior`), `ENEMY_TECHNIQUES` and `STORED_ENEMY_TECHNIQUES` (`techniques.ts`: signature and shared techniques alike, referenced by ID) and `ENEMIES` with `DRESSED_ROUND_STORY` (`index.ts`).
- **`data/battleLook.ts`** holds how it looks and sounds; **`data/battleText.ts`** every word on screen (`BATTLE_TEXT`). The font draws `·` and `×` as hearts and has no `−`.
- **`model/battle/`** holds the rules, as plain modules tested in `tst/model/battle/`:
  - `ring`: where a tap lands.
  - `match`: the fight (`Match`): mana, preparing before each round (the player's loadout, the enemy's pick), starting and ending rounds.
  - `duel`: one round, the player's side (`Duel`). It takes input and time and returns `DuelEvent`s, and says how the screen looks (`slotView`, `buttonMode`, `loadout`).
  - `enemy`: the enemy's side of a round (`Enemy`): its behaviour (when it acts, its priority, its rotation) and its techniques' state, running their effects' hooks.
  - `effects/`: one module per enemy effect (`ward`, `stance`…): its shape, its hooks (a round starting, a blow meeting it, a hit landing, being countered or broken, haste, thorns, what shows), and its Boot check. `index.ts` lists them, with `BLOW_ORDER`, the order the defences meet a blow. A new effect is a module, a line there, and its techniques' data.
  - `view`: how the duel looks (`BattleViewModel`: the ring's geometry, countdowns, badges, the announcement, the limbs' look; it changes its objects in place, so a frame where nothing changed allocates nothing), and how the preparation looks (`prepareViewOf`).
- **`scenes/battle/`**, one job each:
  - **`Battle`** (the scene) orchestrates: it moves the match between preparing and rounds (playing the enemy's talk and `BattleStage.reveal` between them), judges where the indicator was at each pointer event, feeds the duel input and time (holding still through hit-stops), hands the duel's events to the stage, and copies state to the store.
  - **`battleStore`** holds state only.
  - **`battleStage`** (`BattleStage`) is all the Phaser presentation, dumb: the ring (moving in a round, still while preparing, hidden while the enemy talks and once it's over), the indicator's light, the enemy's shake and pose, FX, sounds and popups.
  - **`BattleView`** (React) is the HUD, dumb too: the controls (the slots and the button, preparing or fighting), the pop-ups over the stage (the picker, an enemy technique), and the box when there's something to read.

**Clocks:** a hit-stop freezes the duel, so everything drawn from battle time holds still. Impact feedback plays through it, on Phaser's clock. The hit-stop's end is on `performance.now()`, the clock pointer events use, so a tap during one is judged where the ring froze.

```
pointer/keys → Battle (scene) ⇄ Match → Duel + Enemy (rules)
Battle → state each frame (Duel + BattleViewModel, prepareViewOf) → BattleStore → BattleView (React) · BattleStage (Phaser)
Battle → moments (events) → BattleStage
```
- **`battleValidate.ts`** checks the data at Boot: every technique's parts, the player's costs and income, passives, openings (enemies: at least one technique, one active a limb), enemy techniques, stored ones too.
- **Desktop keys:** space is the action button, 1–4 the quadrants (left arm, right arm, left leg, right leg).

### Design decisions

- **Crits are luck for now, on purpose.** The 3° band is too small to hit by skill at the normal speed; Focus and builds bring skill into it.
- **Techniques changing the indicator's speed is the point:** each one is its own rhythm. Don't flatten them.
- **Two prices: mana to field, its gauge to use.** The stronger the active, the more of both. Answers cost the most a press, and a clean one gives it back, so mashing them is dear.
- **Every active has its own gauge, not a cooldown** (0.8.0, costs 0.9.0): a cooldown only asked "is it up yet?". A gauge is spent by what it's used for: a press, the time held, letting go. All gauges are the same size; an active varies its costs and its refill. Enemies keep their cooldowns.
- **An active stays on the button** (0.9.0): use it as often as its gauge allows; switching is free.
- **Overuse locks out** (0.9.0): no warnings, no affordability shown. The player learns what a gauge holds; pressing past it costs a few seconds without that active.
- **Mana is rent, and it carries over:** the player's power ebbs and flows by when they spend, not by healing. Banking costs HP, which a duel week prices.
- **Enemies have no mana** (0.7.0): an enemy adds one technique a round and uses everything it has. How it chooses what to add is for later (decision making by the enemy).
- **Breaking is by limb:** a limb with several techniques on it breaks once, all of them together, at the most any of them needs.
- **The enemy's picks are random or set for now**, and shown; personality or a nemesis may decide them later, and they may be hidden. The thief's are set, a scripted progression.

### Details settled while building

- Taking a technique off the button, or switching, spends nothing. Neither while a hold or a zone is under way.
- A guard held as long as it can be (`maxMs`) drops while still held.
- A gauge keeps refilling while its active is on the button, but not while its hold is under way; locked out, it keeps refilling.
- A hold that costs nothing to start (Sprint) still needs something in its gauge, or it locks out.
- A tap still waiting to be told from a hold goes off as a tap the moment an attack is about to land.
- Thorns hurt while the button is held as a guard or a charge with the indicator over them (not during the short wait before a hold is recognised).
- A loadout carried over that costs more than the mana closes Fight rather than being trimmed.

## Working on it

The rules for changing the battle's code and data. Read them before touching `model/battle/`, `data/battle.ts`, `data/enemies/` or `scenes/battle/`.

- The escalating duel (`docs/living/battle.md`), fought in rounds: rules in `model/battle/` (`match` is the fight: mana, preparing before each round, the rounds; `duel` is one round, the player's side, returning events the scene plays; `enemy` is the enemy's side), tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, `EnemyDef` with a `behavior` block: its cadence (opening, bursts), its `moves` (which ready active it takes: conditions and weights), its plain `rotation`, its `aim`, and its `picks` between rounds (pool, weights, `counter` style, set rounds); their techniques in one table, `techniques.ts`, referenced by ID), scene in `scenes/battle/`. **Every player active is a `TechniqueDef`** (an `ActionDef`, a tap and/or a hold, built from blow, answer, guard and charge, plus its gauge's refill and its costs; no limb: the player puts each on a quadrant); the button does only what the active on it does. Passives (`PASSIVES`) and enemy techniques (`ENEMY_TECHNIQUES`: actives act on their cooldowns, one per limb; passives are always on) are data by ID. New behaviour goes into those parts, not into special cases in the duel. **Every enemy effect is a module** in `model/battle/effects/` (its shape, hooks, how it shows and its Boot check, listed in `ENEMY_EFFECTS` with `BLOW_ORDER`); the duel only tells the enemy what happened. The scene (`Battle`) only orchestrates: the store holds state only, `BattleStage` (Phaser) and `BattleView` (React) read it dumbly, and moments reach the stage as the duel's events. How the duel and the preparation look is worked out in `model/battle/view.ts` (pure, tested); how things look lives in `data/battleLook.ts`, what the game is in `data/battle.ts`, every word in `data/battleText.ts` (`BATTLE_TEXT`). Between rounds the enemy talks (its ink story, `EnemyDef.story`: `battle-<enemy>.ink`, a knot `round_<n>` for each round after the first, played in the box by the scene's `StoryPlayer`; `battle-rounds` when dressed as someone), then shows the technique it took up (`BattleStage.reveal`: the name, its pose and a sound), then the player prepares (`store.interlude` until then). **Mana fields the player's techniques, a round at a time** (`Match`: `PLAYER.income`, every player technique's `cost`): income is added before each round, what's fielded is paid for when it starts, and the rest carries over, so saving now is power later; nothing heals between rounds but Second Wind. Every quadrant has a free basic action (`BASICS`: Block, Punch, Sprint, Kick); the player fields actives over them and passives from everything they own (everything in a test fight, `owned` in a duel week), with no limit but mana, every round. Every enemy opens with its own techniques, picks one more between rounds (its `picks`; an active replaces the one on its limb), and fields everything it owns: enemies have no mana. Enemy poses are stills (`images/stills/`, `EnemyDef.pose`). It doesn't touch game state or saves: the duel week does, with its `FightOutcome`. Desktop keys: space is the button, 1–4 the quadrants.
- **Never delete a battle technique to try a new one: store it** in `STORED_TECHNIQUES` (`data/battle.ts`), where it still works and is checked at Boot but is never offered. Pitch new techniques for approval before coding them.
- **Every battle change gets a patch:** bump the patch number in `BATTLE_VERSION` (`data/battle.ts`) and add notes to `docs/living/battle-changelog.md`, newest first, under **Added**, **Removed**, **Buff**, **Nerf** and **Changed** (one line each: what, old → new numbers). Changes made and undone in the same round don't get notes.
