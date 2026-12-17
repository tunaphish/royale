# Battle: escalating duels

**Living doc:** the battle as it is, kept true with every patch. What changed, and when, is in [battle-changelog.md](battle-changelog.md).

The ring battle, built around one idea: **fights escalate like an anime fight.** A fight is a run of rounds; between them both sides take up more, and the power climbs. How much each side fields in a round is bought with mana, and mana saved now is power later, so the climb can ebb.

The duel week calls it through `BattleData`.

## Scope

- **A fight is rounds:** every enemy is beaten in 3 rounds of 1 HP (80 before 0.6.1; lowered for testing). Each round is a duel on the ring from the enemy's full HP; the player's HP carries across. Losing any round loses the fight; winning the last wins it.
- **Loadouts, fielded with mana:** every quadrant has a basic action (Block, Punch, Sprint, Kick), free. Before every round each side gets its mana income and fields what it can afford from what it owns: the player puts actives over the basics and passives on (every technique in a test fight; a duel week's own); the enemy owns its opening two actives and two passives and takes up one more between rounds. What isn't spent carries over.
- **No healing between rounds** but Second Wind: a duel week's HP is the run's.
- **Cooldowns:** every active cools down once it's used, and the button does only what the active on it does.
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

**One action button** sits at the very bottom of the screen, with no text: its border says what it does (dim with nothing on it, gold with a technique on it, blue guarding). **With nothing on it, it does nothing:** every blow, clash and answer comes from an active.

**Enemy attacks** work as before: an announced action whose hits appear on the ring as arcs with a countdown.

**Clash:** a blow while the indicator is inside an incoming attack's arc meets it: the attack is cancelled, and **what the blow didn't cover spills over as damage**: the attack's damage less the blow's × its clash factor (less armor).

- A Triple Strike cut (4 × 3) into Needle Jab (10): nothing spills. Into Crescent Cleave (30): 18. A full Charge (40) into the Cleave: nothing.
- **There are no weights:** a blow's damage is what makes it big. Big blows are drawn thicker and darker (`BIG_HIT`, 20 damage or more).
- **Crit zones:** every enemy hit has one, a pale gold band down the middle of its arc, 3° wide like a limb's crit band (`attackCritWidth`). A clash there spills nothing; an answer there can skip its cooldown (Evade).

**Player limbs:** enemies don't target a limb on the player. The player's quadrants are the parallel to the enemy's limbs: each holds the one active the player put there, and the passives that sit on it.

## Actives (the player)

Above the action button are the **slots**, one per quadrant (arms on top, legs below), each showing the active the player put there, else the quadrant's **basic action**. **Actives have no limb of their own:** any can go on any quadrant, over its basic; when it's taken off, the basic comes back.

| Basic | Quadrant | What it does | Cooldown |
| --- | --- | --- | --- |
| **Block** | left arm | Hold: every blow blocked whole, for up to 0.6s. No damage. | 1.5s |
| **Punch** | right arm | A blow, 5 (10 on a crit), clashing at its damage. | 0.3s (for testing) |
| **Sprint** | left leg | Hold: the indicator at 300°/s. A gauge, not a cooldown: 2s of sprinting, refilling empty to full in 8s; empty at the start of a round (a gauge's `startMs`), full in an ambush. It stays on the button until switched off; holding over thorns still hurts. | gauge |
| **Kick** | right leg | A blow, 10 (20 on a crit), clashing at its damage. | 6s |

Basics are in `BASICS` (`data/battle.ts`), free and never picked.

1. **Tap a ready slot** to put its active on the button: the button's next tap (or hold) is the technique. Tap it again to take it off, unused; tap another ready one to switch (the one given up isn't used).
2. **Once it's used** (its taps, its hold, its zone), it's off the button and **cools down** for its `cooldownMs`; the slot darkens and drains. Some answers skip the cooldown when they land (`refund`).
3. **Every active starts a round cooling:** it's ready once its cooldown has run (unless the player ambushed the enemy: then they start ready).
- **No blocking with a technique on the button** unless it's a guard; holding does only what the technique says.
- Some techniques change the indicator's speed while they're on the button.

| Active | Cost | Indicator | What it does | Cooldown |
| --- | --- | --- | --- | --- |
| **Evade** | 2 | 200°/s | Tap inside an attack's arc and that blow misses, however hard it hits; in its crit zone it's ready again at once. No damage. Outside any arc it's a miss. | 3.5s |
| **Sunder** | 2 | normal | A light blow on a limb, 6 (12 on a crit), that counts triple toward breaking it. Passes through arcs. | 4s |
| **Triple Strike** | 2 | normal | 3 taps, anywhere: each a light blow on a limb (4, 8 on a crit) or a clash at three times its damage. | 4.5s |
| **Deathblow** | 2 | 80°/s | Tap on a crit band: 28. Anywhere else is a miss. | 5s |
| **Charge** | 3 | speeds up | Hold to charge (2s to full), let go to strike: 8–40 (+10 on a crit), building exponentially; the indicator speeds up the same way, 120 to 360°/s. | 6s |
| **Parry** | 3 | 280°/s | Tap inside an attack's arc: cancels it outright, no damage; one that lands is ready again at once. A miss is a long wait. | 6s |
| **Shield** | 2 | normal | Hold: up the moment the button goes down, every blow blocked whole, for up to 2s. | 7s |
| **Flurry** | 3 | 30°/s once it lands | Tap a limb: 3 (6 on a crit), and every tap while the indicator's still in that zone hits again. Ends when it leaves. | 8s |
| **Riposte** | 3 | normal | Hold, up to 2s: blows take half, and each strikes back at the limb nearest it for its damage. | 8s |
| **Sweep** | 4 | normal | Tap: clears every attack on the ring. | 12s |

**Stored actives** (`STORED_TECHNIQUES`) still work and are checked at Boot but are never offered. There are none right now: every active can be fielded.

## Passives (the player)

Fielded like actives, for their cost, tapped on and off while preparing. Always on while they're in the loadout; each sits on its own quadrant (its icon on the slot), and several can share one.

| Passive | Cost | Quadrant | What it does |
| --- | --- | --- | --- |
| **Iron Skin** | 2 | left arm | Blows that hurt (a guard's share, a clash's spill) do 2 less. |
| **Quick Hands** | 3 | right arm | Cooldowns 20% shorter. |
| **Focus** | 2 | right leg | Crit bands twice as wide: the enemy's limbs' and its hits'. |
| **Second Wind** | 2 | left leg | 8 HP back at the start of every round after the first. |

## Mana

**Mana fields techniques, a round at a time.** It's rent, not a purchase: what's fielded is paid for when the round starts and is gone after it, and the next round's loadout is paid for again.

- **Income:** before each round, each side's income for that round is added (`PLAYER.income`: 6, 7, 8; `EnemyDef.income`). The list is by round; its last number repeats.
- **Cost:** every active, passive and enemy technique has one (`cost`); basics are free.
- **Banking:** what isn't spent carries over in full. A light round (fewer actives, more hits taken, so HP lost) buys a heavier one later.
- **Fight is closed** while the loadout costs more than the mana (a loadout carried over from a richer round); taking something off opens it.

| Enemy | Income | Spends |
| --- | --- | --- |
| **Thief** | 11, 12, 13 | everything it can (opens with 11) |
| **Knight** | 10, 11, 12 | holds back 30% of each round's income before the last (opens with 11, so round 1 is light) |
| **Rena** | 11, 12, 13 | holds back 20% before the last (opens with 12) |
| **Beast** | 10, 11, 12 | everything it can (opens with 10) |

**What the enemy fields:** from what it owns, its newest pick first, then the costliest (in the order it got them, on a tie), each that fits. Before its last round it spends its mana less `behavior.save` of the round's income; in the last, all of it. It decides when preparing starts, so its tab shows what it fields, what it holds back and its mana.

## Preparing

**Before every round** the player fields their loadout: the mana line (what there is, what the loadout costs, what carries over), the four quadrants as slots (an active filled, a basic plain), one picked (gold), then every active and passive they own, each with its cost and a line on what it does (`description`), those in the loadout highlighted. Picking an active puts it on the picked quadrant, and the next quadrant on its basic is picked; one already on another quadrant swaps with what's there; picking the one already there takes it off, back to the basic. A new active or passive the mana doesn't cover (counting what it would replace) can't be picked. The first round starts on the basics; every round after starts on the last one's loadout.

**Between rounds**, first the enemy:

1. **It talks:** its story's knot for the round coming (`EnemyDef.story`, `battle-<enemy>.ink`, knots `round_2`, `round_3`…) plays in the message box: trash talk, and the player may answer. An enemy dressed as someone else (one of the duel week's cast) plays `battle-rounds` instead, narration about `them`.
2. **It shows the technique it took up:** the name types out at the top in its voice, it strikes its pose (its own art; not when dressed as someone else) with the pick's sound and a burst on the limb, then goes back to its plain art (`REVEAL` in `battleLook.ts`). Pageantry before it (a light, an FX, a sound) is the knot's, with tags.

Then preparing, in the message box, in two tabs: **Loadout** (above) and **the enemy's**: its mana, then what it fields, then what it holds back (dimmed), each with its limb, cost and what it does. The round isn't shown while preparing.

- **The enemy took up a technique** (by its `picks`, in its tab). An active replaces the active on its limb.
- **Fight**, a fixed button at the bottom of the box (the list scrolls above it), starts the next round.

**The player has 60 HP**, carried across every round; Second Wind is the only heal.

## The enemy

- **An enemy opens with two actives and two passives** (`EnemyDef.techniques`, IDs in `ENEMY_TECHNIQUES`); what it fields of what it owns is online from the start of the round (see Mana).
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
- **Momentum:** every blow of the enemy's that isn't clashed or answered is a stack (up to 3), each making its wind-ups and rests 10% shorter; a clash, an answer or a break takes them all.
- **Read:** a blow on the same limb as the last is caught: no damage, and the player's actives are set back 2s (those cooling, and the one on the button when its cooldown starts).
- **Super armor** (on an attack): it can't be clashed; a blow into it goes through to the limb at half damage and it still lands.
- **Stance:** announced, then up for 3s: every blow on a limb is parried and struck back at (one counter at a time). A full charge breaks it.
- **Rest:** announced, then 3.5s without attacking, healing 4 HP a second (14 at most); a blow that lands ends it and flusters the enemy.
- **Draw:** hidden until its last moments; a crit clash or answer **staggers** the enemy. **Turning cut:** jumps round the ring partway through, untouchable until it does.

### Enemy techniques

| Technique | Cost | Limb | Kind | Does | Breaks at |
| --- | --- | --- | --- | --- | --- |
| **Thousand Cuts** | 3 | left leg | active | Three quick 7-damage cuts around the ring, every 8s. | 24 |
| **Crescent Cleave** | 3 | right arm | active | A 30-damage blow, every 10s. | 30 |
| **Oathblade** | 4 | right arm | active | A 24-damage blow with super armor, every 11s. | 30 |
| **Swallow Return** | 3 | left arm | active | An 18-damage turning cut, every 9s. | 24 |
| **Iai: Severing Draw** | 4 | right arm | active | A 28-damage draw with a 9° crit zone that staggers 2.5s, every 14s. | 30 |
| **Maul** | 3 | right arm | active | An 18-damage wide blow, every 12s. | 24 |
| **Vigil** | 3 | right leg | active | A counter stance (Riposte, 12), every 14s. | 24 |
| **Tea Time** | 3 | left leg | active | A heal: a slow mark away from the indicator; unless clashed or answered, it heals 14 (a guard doesn't stop it), every 16s. | 24 |
| **Frenzy** | 3 | left arm | active | A rush: 4s of attacks back to back and 30% faster, then a 6s rest, every 18s. | 24 |
| **Iron Ward** | 3 | left arm | passive | Wards one other limb, picked each round. | 24 |
| **Bramble Skin** | 2 | right leg | passive | Thorns over two limbs, 5–25° past them: 24 a second. | 24 |
| **Bristle** | 2 | right leg | passive | Thorns over two limbs, 10–35° past them: 16 a second. | 24 |
| **Plate Armor** | 2 | left arm | passive | Armor on two limbs. | 24 |
| **Momentum** | 2 | left leg | passive | Momentum, up to 3 stacks. | 24 |
| **Mind's Eye** | 3 | right leg | passive | A read. | 24 |
| **Quickstep** | 2 | left leg | passive | Haste: wind-ups and rests 15% shorter. | 24 |

### The enemies (demo)

Every enemy: 3 rounds of 1 HP (lowered for testing; 80 before 0.6.1).

| Enemy | Cadence | Rotation | Moves | Opens with | Picks |
| --- | --- | --- | --- | --- | --- |
| **Thief** | busy: 3–5 actions 0.4–0.7s apart, 3–4s rests | Needle Jab (10) at the indicator | Thousand Cuts favoured; Crescent Cleave favoured once you're under 60% | Thousand Cuts, Crescent Cleave, Iron Ward, Bramble Skin | Frenzy, Quickstep, Swallow Return, Plate Armor, Mind's Eye, by counter |
| **Knight** | bursts: 2–3 actions 0.5–0.8s apart, 6.5–8s rests | Pommel Strike (10), Shield Bash (14) at the limb you last struck | Vigil only while you aren't holding the button, favoured | Oathblade, Vigil, Plate Armor, Momentum | Iron Ward (favoured), Maul, Quickstep, Frenzy, Mind's Eye |
| **Rena** | calm: 1–2 actions 0.9–1.4s apart, 5.5–7s rests; ink announcements | Draw Cut (8) at the indicator, Kesa Slash (7 + 7) | Tea Time only once she's under 75% | Swallow Return, Tea Time, Mind's Eye, Iron Ward | Iai always before round 3; else Quickstep, Vigil, Plate Armor, by counter |
| **Beast** | uneven: 2–4 actions 0.5–1.2s apart, 3.5–6s rests; no pose | Snap (7), Swipe (10) | Maul favoured | Maul, Thousand Cuts, Bristle, Momentum | Frenzy, Quickstep, Plate Armor, Bramble Skin |

The main menu's **Battle** lists every enemy in `ENEMIES`, with its rounds and HP. `?scene=Battle&enemy=knight` (or `rena`, `beast`) in dev. In a duel week, the knight and Rena fight with their own.

## Inputs (`BattleData`)

- **HP, max HP, what the player owns, rounds:** a duel week's run (`hp`, `maxHp`, `owned`, `rounds`).
- **`place`:** fights where `#place` would show it (`data/places.ts`). **`dressAs`:** the enemy fights as one of the cast.
- **`ambush: 'you'`:** in round 1, the enemy's actives start on their cooldowns, and the player's start ready.
- **`ambush: 'them'`:** in round 1, they attack from the first moment.
- **`fleeable`:** a small Flee button, during rounds and while preparing.
- **`returnTo`:** the scene the fight goes back to, handed a `{ fight: FightOutcome }`.

## How it's built

**One shape for every active.** Player actives are `TechniqueDef`s (`model/battle/types.ts`): an `ActionDef` plus a `cost`, a `cooldownMs` and `uses`.
- **A tap:** a **blow** (`damage`, `critDamage`, `clashFactor` (0 passes through arcs), `breakMultiplier`, `critOnly`) or an **answer** (cancel one attack or `all`; skip its cooldown `always`, on a `crit`, or `never`; `look` is only presentation).
- **A hold:** a **guard** (`takes` a share of each blow, up for `maxMs`, `counter`) or a **charge**.
- **An optional `indicatorSpeed`.**
- **Uses:** `once` (one tap or hold), `taps` (a number of taps), `zone` (its first blow must land on a limb; then taps while the indicator stays in that zone).
- **Rules for a press:** with only a hold, it starts the moment the button goes down; with a tap, a press held `holdMs` is the hold, or nothing if there's none.

**Passives** are `PassiveDef`s (`armor`, `cooldown`, `focus`, `second-wind`); enemy techniques are `EnemyTechniqueDef`s, active or passive by their effect (`isActiveEffect`). All three are data by ID.

**Where things are:**
- **`data/battle.ts`** holds what the game is: `PLAYER` (health, indicator speed, `attackCritWidth`, mana `income`), `LIMBS`, `TECHNIQUES` and `STORED_TECHNIQUES`, `PASSIVES`, `OPENING_LOADOUT`, `MATCH_CONTENT` (what a match reads) and `HIT_STOP_MS`. Every field is documented in `model/battle/types.ts`.
- **`data/enemies/`** holds the enemies: one file each (`thief.ts`, `knight.ts`…, an `EnemyDef` with its `behavior`), `ENEMY_TECHNIQUES` (`techniques.ts`: signature and shared techniques alike, referenced by ID) and `ENEMIES` with `DRESSED_ROUND_STORY` (`index.ts`).
- **`data/battleLook.ts`** holds how it looks and sounds; **`data/battleText.ts`** every word on screen (`BATTLE_TEXT`). The font draws `·` and `×` as hearts and has no `−`.
- **`model/battle/`** holds the rules, as plain modules tested in `tst/model/battle/`:
  - `ring`: where a tap lands.
  - `match`: the fight (`Match`): mana, preparing before each round (the player's loadout, the enemy's pick and what it fields), starting and ending rounds.
  - `duel`: one round, the player's side (`Duel`). It takes input and time and returns `DuelEvent`s, and says how the screen looks (`slotView`, `buttonMode`, `loadout`).
  - `enemy`: the enemy's side of a round (`Enemy`): its behaviour (when it acts, its priority, its rotation) and its techniques' state, running their effects' hooks.
  - `effects/`: one module per enemy effect (`ward`, `stance`…): its shape, its hooks (a round starting, a blow meeting it, a hit landing, being countered or broken, haste, thorns, what shows), and its Boot check. `index.ts` lists them, with `BLOW_ORDER`, the order the defences meet a blow. A new effect is a module, a line there, and its techniques' data.
  - `view`: how the duel looks (`BattleViewModel`: the ring's geometry, countdowns, badges, the announcement, the limbs' look; it changes its objects in place, so a frame where nothing changed allocates nothing), and how the preparation looks (`prepareViewOf`).
- **`scenes/battle/`**, one job each:
  - **`Battle`** (the scene) orchestrates: it moves the match between preparing and rounds (playing the enemy's talk and `BattleStage.reveal` between them), judges where the indicator was at each pointer event, feeds the duel input and time (holding still through hit-stops), hands the duel's events to the stage, and copies state to the store.
  - **`battleStore`** holds state only.
  - **`battleStage`** (`BattleStage`) is all the Phaser presentation, dumb: the ring (hidden while preparing), the indicator's light, the enemy's shake and pose, FX, sounds and popups.
  - **`BattleView`** (React) is the HUD, dumb too: the preparation, or the slots and the button.

**Clocks:** a hit-stop freezes the duel, so everything drawn from battle time holds still. Impact feedback plays through it, on Phaser's clock. The hit-stop's end is on `performance.now()`, the clock pointer events use, so a tap during one is judged where the ring froze.

```
pointer/keys → Battle (scene) ⇄ Match → Duel + Enemy (rules)
Battle → state each frame (Duel + BattleViewModel, prepareViewOf) → BattleStore → BattleView (React) · BattleStage (Phaser)
Battle → moments (events) → BattleStage
```
- **`battleValidate.ts`** checks the data at Boot: every technique's parts, costs and incomes, passives, openings (enemies: two and two, one active a limb), enemy techniques.
- **Desktop keys:** space is the action button, 1–4 the quadrants (left arm, right arm, left leg, right leg).

### Design decisions

- **Crits are luck for now, on purpose.** The 3° band is too small to hit by skill at the normal speed; Focus and builds bring skill into it.
- **Techniques changing the indicator's speed is the point:** each one is its own rhythm. Don't flatten them.
- **Two prices: mana to field, cooldowns to use.** The stronger the active, the more of both. Answers that land cleanly can skip their cooldown.
- **Mana is rent, and it carries over:** power ebbs and flows by when each side spends, not by healing. Banking costs HP, which a duel week prices.
- **Breaking is by limb:** a limb with several techniques on it breaks once, all of them together, at the most any of them needs.
- **The enemy's picks are random for now**, and shown; personality or a nemesis may decide them later, and they may be hidden.

### Details settled while building

- Taking a technique off the button, or switching, uses nothing and starts no cooldown. Neither while a hold or a zone is under way.
- A guard held as long as it can be drops while still held, and cools down.
- A tap still waiting to be told from a hold goes off as a tap the moment an attack is about to land.
- Thorns hurt while the button is held as a guard or a charge with the indicator over them (not during the short wait before a hold is recognised).
- A loadout carried over that costs more than the mana closes Fight rather than being trimmed.

## Working on it

The rules for changing the battle's code and data. Read them before touching `model/battle/`, `data/battle.ts`, `data/enemies/` or `scenes/battle/`.

- The escalating duel (`docs/living/battle.md`), fought in rounds: rules in `model/battle/` (`match` is the fight: mana, preparing before each round, the rounds; `duel` is one round, the player's side, returning events the scene plays; `enemy` is the enemy's side), tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, `EnemyDef` with a `behavior` block: its cadence (opening, bursts), its `moves` (which ready active it takes: conditions and weights), its plain `rotation`, its `aim`, and its `picks` between rounds (pool, weights, `counter` style, set rounds); their techniques in one table, `techniques.ts`, referenced by ID), scene in `scenes/battle/`. **Every player active is a `TechniqueDef`** (an `ActionDef`, a tap and/or a hold, built from blow, answer, guard and charge, plus a cooldown and its uses; no limb: the player puts each on a quadrant); the button does only what the active on it does. Passives (`PASSIVES`) and enemy techniques (`ENEMY_TECHNIQUES`: actives act on their cooldowns, one per limb; passives are always on) are data by ID. New behaviour goes into those parts, not into special cases in the duel. **Every enemy effect is a module** in `model/battle/effects/` (its shape, hooks, how it shows and its Boot check, listed in `ENEMY_EFFECTS` with `BLOW_ORDER`); the duel only tells the enemy what happened. The scene (`Battle`) only orchestrates: the store holds state only, `BattleStage` (Phaser) and `BattleView` (React) read it dumbly, and moments reach the stage as the duel's events. How the duel and the preparation look is worked out in `model/battle/view.ts` (pure, tested); how things look lives in `data/battleLook.ts`, what the game is in `data/battle.ts`, every word in `data/battleText.ts` (`BATTLE_TEXT`). Between rounds the enemy talks (its ink story, `EnemyDef.story`: `battle-<enemy>.ink`, a knot `round_<n>` for each round after the first, played in the box by the scene's `StoryPlayer`; `battle-rounds` when dressed as someone), then shows the technique it took up (`BattleStage.reveal`: the name, its pose and a sound), then the player prepares (`store.interlude` until then). **Mana fields techniques, a round at a time** (`Match`: `PLAYER.income`, `EnemyDef.income`, every technique's `cost`): income is added before each round, what's fielded is paid for when it starts, and the rest carries over, so saving now is power later; nothing heals between rounds but Second Wind. Every quadrant has a free basic action (`BASICS`: Block, Punch, Sprint, Kick); the player fields actives over them and passives from everything they own (everything in a test fight, `owned` in a duel week), with no limit but mana, every round. Every enemy opens owning two actives and two passives, picks one more between rounds (its `picks`), and fields what it can afford, newest first, then the costliest (`behavior.save` holds some back for its last round). Enemy poses are stills (`images/stills/`, `EnemyDef.pose`). It doesn't touch game state or saves: the duel week does, with its `FightOutcome`. Desktop keys: space is the button, 1–4 the quadrants.
- **Never delete a battle technique to try a new one: store it** in `STORED_TECHNIQUES` (`data/battle.ts`), where it still works and is checked at Boot but is never offered. Pitch new techniques for approval before coding them.
- **Every battle change gets a patch:** bump the patch number in `BATTLE_VERSION` (`data/battle.ts`) and add notes to `docs/living/battle-changelog.md`, newest first, under **Added**, **Removed**, **Buff**, **Nerf** and **Changed** (one line each: what, old → new numbers). Changes made and undone in the same round don't get notes.
