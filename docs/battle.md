# Battle: escalating duels

The ring battle, built around one idea: **fights escalate like an anime fight.** A fight is a run of rounds; between them both sides take up another technique, and the power climbs.

The royale calls it through `BattleData`.

## Scope

- **A fight is rounds:** every enemy is beaten in 3 rounds of 80 HP. Each round is a duel on the ring from the enemy's full HP; the player's HP carries across. Losing any round loses the fight; winning the last wins it.
- **Loadouts, picked:** every quadrant has a basic action (Block, Punch, Sprint, Kick); before the first round the player puts up to two actives over them and takes up to two passives, picked from everything; the enemy opens with its own two actives and two passives. Between rounds each side gets one more.
- **Cooldowns:** every active cools down once it's used, and the button does only what the active on it does.
- Four test enemies (the thief, the knight, Rena, the beast).
- Tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, and a table of their techniques); rules in plain modules under `model/battle/`.
- `BattleData` (HP, ambush, flee, `returnTo`) is how the royale starts a fight.
- Not in it yet: potions and investing while preparing, enemies picking by personality, what each technique does shown while picking.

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

**Player limbs:** enemies don't target a limb on the player. The player's quadrants are the parallel to the enemy's limbs: each holds the one active the player put there (and passives, when they're back).

## Actives (the player)

Above the action button are the **slots**, one per quadrant (arms on top, legs below), each showing the active the player put there, else the quadrant's **basic action**. **Actives have no limb of their own:** any can go on any quadrant, over its basic; when an active goes (shattered), the basic comes back.

| Basic | Quadrant | What it does | Cooldown |
| --- | --- | --- | --- |
| **Block** | left arm | Hold: every blow blocked whole, for up to 0.6s. No damage. | 1.5s |
| **Punch** | right arm | A blow, 5 (10 on a crit), clashing at its damage. | 2.5s |
| **Sprint** | left leg | Hold: the indicator at 300°/s. A gauge, not a cooldown: 2s of sprinting, refilling empty to full in 8s; full at the start of a round. It stays on the button until switched off; holding over thorns still hurts. | gauge |
| **Kick** | right leg | A blow, 10 (20 on a crit), clashing at its damage. | 6s |

Basics are in `BASICS` (`data/battle.ts`), never offered.

1. **Tap a ready slot** to put its active on the button: the button's next tap (or hold) is the technique. Tap it again to take it off, unused; tap another ready one to switch (the one given up isn't used).
2. **Once it's used** (its taps, its hold, its zone), it's off the button and **cools down** for its `cooldownMs`; the slot darkens and drains. Some answers skip the cooldown when they land (`refund`).
3. **Every active starts a round cooling:** it's ready once its cooldown has run (unless the player ambushed the enemy: then they start ready).
- **No blocking with a technique on the button** unless it's a guard; holding does only what the technique says.
- Some techniques change the indicator's speed while they're on the button.

| Active | Indicator | What it does | Cooldown |
| --- | --- | --- | --- |
| **Evade** | 200°/s | Tap inside an attack's arc and that blow misses, however hard it hits; in its crit zone it's ready again at once. No damage. Outside any arc it's a miss. | 3.5s |
| **Sunder** | normal | A light blow on a limb, 6 (12 on a crit), that counts triple toward breaking it. Passes through arcs. | 4s |
| **Triple Strike** | normal | 3 taps, anywhere: each a light blow on a limb (4, 8 on a crit) or a clash at three times its damage. | 4.5s |
| **Deathblow** | 80°/s | Tap on a crit band: 28. Anywhere else is a miss. | 5s |
| **Charge** | speeds up | Hold to charge (2s to full), let go to strike: 8–40 (+10 on a crit), building exponentially; the indicator speeds up the same way, 120 to 360°/s. | 6s |
| **Parry** | 280°/s | Tap inside an attack's arc: cancels it outright, no damage; one that lands is ready again at once. A miss is a long wait. | 6s |
| **Shield** | normal | Hold: up the moment the button goes down, every blow blocked whole, for up to 2s. | 7s |
| **Flurry** | 30°/s once it lands | Tap a limb: 3 (6 on a crit), and every tap while the indicator's still in that zone hits again. Ends when it leaves. | 8s |
| **Riposte** | normal | Hold, up to 2s: blows take half, and each strikes back at the limb nearest it for its damage. | 8s |
| **Sweep** | normal | Tap: clears every attack on the ring. | 12s |

**Stored actives** (`STORED_TECHNIQUES`) still work and are checked at Boot but are never offered. There are none right now: every active can be picked.

## Passives (the player)

Up to two in the opening (`OPENING_PASSIVES`), tapped on and off, and any one between rounds as that round's technique. Always on while they're in the loadout; each sits on its own quadrant (its icon on the slot), several can share one, and it goes if that quadrant is shattered.

| Passive | Quadrant | What it does |
| --- | --- | --- |
| **Iron Skin** | left arm | Blows that hurt (a guard's share, a clash's spill) do 2 less. |
| **Quick Hands** | right arm | Cooldowns 20% shorter. |
| **Focus** | right leg | Crit bands twice as wide: the enemy's limbs' and its hits'. |
| **Second Wind** | left leg | 8 HP back at the start of every round after the first. |

## Preparing

**Before the first round** the player puts up to two actives (`OPENING_ACTIVES`) over the basics: the four quadrants show as slots (an active filled, a basic plain), one picked (gold), and every active is listed below with a line on what it does (`description`), those in the loadout highlighted. Picking an active puts it on the picked quadrant, and the next quadrant on its basic is picked; one already on another quadrant swaps with what's there; picking the one already there takes it off, back to the basic. Once two are on, a new one can only replace one. Fight is open from the start.

**Between rounds**, first the enemy:

1. **It talks:** its story's knot for the round coming (`EnemyDef.story`, `battle-<enemy>.ink`, knots `round_2`, `round_3`…) plays in the message box: trash talk, and the player may answer. An enemy dressed as someone else (a royale student) plays `battle-rounds` instead, narration about `them`.
2. **It shows the technique it took up:** the name types out at the top in its voice, it strikes its pose (its own art; not when dressed as someone else) with the pick's sound and a burst on the limb, then goes back to its plain art (`REVEAL` in `battleLook.ts`). Pageantry before it (a light, an FX, a sound) is the knot's, with tags.

Then preparing, in the message box, in two tabs: **Loadout** (below) and **the enemy's**, which lists every technique it has, its limb and what it does (`description`). The round isn't shown while preparing.

- **The enemy took up a technique**, at random from every enemy technique it doesn't have (in its tab). An active replaces the active on its limb.
- **One technique to take**, any the player doesn't have: an active, onto the quadrant they pick (replacing what's there), or a passive, onto its own quadrant. Or none.
- **Shatter a quadrant** for **20 HP** (up to the most): its active is lost, and its basic comes back. A quadrant on its basic can't be shattered. Any number, any order; the next pick goes on the one shattered, so an offer can fill it.
- **Fight**, a fixed button at the bottom of the box (the list scrolls above it), starts the next round.

**The player has 60 HP**, carried across every round; shattering and Second Wind are the only heals.

## The enemy

- **An enemy opens with two actives and two passives** (`EnemyDef.techniques`, IDs in `ENEMY_TECHNIQUES`), all online from the start of every round.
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

| Technique | Limb | Kind | Does | Breaks at |
| --- | --- | --- | --- | --- |
| **Thousand Cuts** | left leg | active | Three quick 7-damage cuts around the ring, every 8s. | 24 |
| **Crescent Cleave** | right arm | active | A 30-damage blow, every 10s. | 30 |
| **Oathblade** | right arm | active | A 24-damage blow with super armor, every 11s. | 30 |
| **Swallow Return** | left arm | active | An 18-damage turning cut, every 9s. | 24 |
| **Iai: Severing Draw** | right arm | active | A 28-damage draw with a 9° crit zone that staggers 2.5s, every 14s. | 30 |
| **Maul** | right arm | active | An 18-damage wide blow, every 12s. | 24 |
| **Vigil** | right leg | active | A counter stance (Riposte, 12), every 14s. | 24 |
| **Tea Time** | left leg | active | A heal: a slow mark away from the indicator; unless clashed or answered, it heals 14 (a guard doesn't stop it), every 16s. | 24 |
| **Frenzy** | left arm | active | A rush: 4s of attacks back to back and 30% faster, then a 6s rest, every 18s. | 24 |
| **Iron Ward** | left arm | passive | Wards one other limb, picked each round. | 24 |
| **Bramble Skin** | right leg | passive | Thorns over two limbs, 5–25° past them: 24 a second. | 24 |
| **Bristle** | right leg | passive | Thorns over two limbs, 10–35° past them: 16 a second. | 24 |
| **Plate Armor** | left arm | passive | Armor on two limbs. | 24 |
| **Momentum** | left leg | passive | Momentum, up to 3 stacks. | 24 |
| **Mind's Eye** | right leg | passive | A read. | 24 |
| **Quickstep** | left leg | passive | Haste: wind-ups and rests 15% shorter. | 24 |

### The enemies (demo)

Every enemy: 3 rounds of 80 HP.

| Enemy | Cadence | Rotation | Moves | Opens with | Picks |
| --- | --- | --- | --- | --- | --- |
| **Thief** | busy: 3–5 actions 0.4–0.7s apart, 3–4s rests | Needle Jab (10) at the indicator | Thousand Cuts favoured; Crescent Cleave favoured once you're under 60% | Thousand Cuts, Crescent Cleave, Iron Ward, Bramble Skin | Frenzy, Quickstep, Swallow Return, Plate Armor, Mind's Eye, by counter |
| **Knight** | bursts: 2–3 actions 0.5–0.8s apart, 6.5–8s rests | Pommel Strike (10), Shield Bash (14) at the limb you last struck | Vigil only while you aren't holding the button, favoured | Oathblade, Vigil, Plate Armor, Momentum | Iron Ward (favoured), Maul, Quickstep, Frenzy, Mind's Eye |
| **Rena** | calm: 1–2 actions 0.9–1.4s apart, 5.5–7s rests; ink announcements | Draw Cut (8) at the indicator, Kesa Slash (7 + 7) | Tea Time only once she's under 75% | Swallow Return, Tea Time, Mind's Eye, Iron Ward | Iai always before round 3; else Quickstep, Vigil, Plate Armor, by counter |
| **Beast** | uneven: 2–4 actions 0.5–1.2s apart, 3.5–6s rests; no pose | Snap (7), Swipe (10) | Maul favoured | Maul, Thousand Cuts, Bristle, Momentum | Frenzy, Quickstep, Plate Armor, Bramble Skin |

The main menu's **Battle** lists every enemy in `ENEMIES`, with its rounds and HP. `?scene=Battle&enemy=knight` (or `rena`, `beast`) in dev. In the royale, the knight and Rena fight with their own.

## The royale's inputs

- **HP:** carried in and out.
- **`ambush: 'you'`:** in round 1, the enemy's actives start on their cooldowns, and the player's start ready.
- **`ambush: 'them'`:** in round 1, they attack from the first moment.
- **`fleeable`:** a small Flee button, during rounds and while preparing.
- **`FightOutcome`:** unchanged.

## How it's built

**One shape for every active.** Player actives are `TechniqueDef`s (`model/battle/types.ts`): an `ActionDef` plus a limb, a `cooldownMs` and `uses`.
- **A tap:** a **blow** (`damage`, `critDamage`, `clashFactor` (0 passes through arcs), `breakMultiplier`, `critOnly`) or an **answer** (cancel one attack or `all`; skip its cooldown `always`, on a `crit`, or `never`; `look` is only presentation).
- **A hold:** a **guard** (`takes` a share of each blow, up for `maxMs`, `counter`) or a **charge**.
- **An optional `indicatorSpeed`.**
- **Uses:** `once` (one tap or hold), `taps` (a number of taps), `zone` (its first blow must land on a limb; then taps while the indicator stays in that zone).
- **Rules for a press:** with only a hold, it starts the moment the button goes down; with a tap, a press held `holdMs` is the hold, or nothing if there's none.

**Passives** are `PassiveDef`s (`armor`, `cooldown`, `focus`, `second-wind`); enemy techniques are `EnemyTechniqueDef`s, active or passive by their effect (`isActiveEffect`). All three are data by ID.

**Where things are:**
- **`data/battle.ts`** holds what the game is: `PLAYER` (health, indicator speed, `attackCritWidth`, `shatterHeal`), `LIMBS`, `TECHNIQUES` and `STORED_TECHNIQUES`, `PASSIVES`, `OPENING_LOADOUT`, `OPENING_ACTIVES`, `OPENING_PASSIVES`, `MATCH_CONTENT` (what a match reads) and `HIT_STOP_MS`. Every field is documented in `model/battle/types.ts`.
- **`data/enemies/`** holds the enemies: one file each (`thief.ts`, `knight.ts`…, an `EnemyDef` with its `behavior`), `ENEMY_TECHNIQUES` (`techniques.ts`: signature and shared techniques alike, referenced by ID) and `ENEMIES` with `DRESSED_ROUND_STORY` (`index.ts`).
- **`data/battleLook.ts`** holds how it looks and sounds; **`data/battleText.ts`** every word on screen (`BATTLE_TEXT`). The font draws `·` and `×` as hearts and has no `−`.
- **`model/battle/`** holds the rules, as plain modules tested in `tst/model/battle/`:
  - `ring`: where a tap lands.
  - `match`: the fight (`Match`): the opening pick, preparing between rounds (the enemy's pick, the player's one technique, shattering), starting and ending rounds.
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
- **`battleValidate.ts`** checks the data at Boot: every technique's parts, passives, openings (two and two, one active a limb), enemy techniques.
- **Desktop keys:** space is the action button, 1–4 the quadrants (left arm, right arm, left leg, right leg).

### Design decisions

- **Crits are luck for now, on purpose.** The 3° band is too small to hit by skill at the normal speed; Focus and builds bring skill into it.
- **Techniques changing the indicator's speed is the point:** each one is its own rhythm. Don't flatten them.
- **Cooldowns are the one price**, and they're the balance: the stronger the active, the longer it waits. Answers that land cleanly can skip theirs.
- **Breaking is by limb:** a limb with several techniques on it breaks once, all of them together, at the most any of them needs.
- **The enemy's picks are random for now**, and shown; personality or a nemesis may decide them later, and they may be hidden.

### Details settled while building

- Taking a technique off the button, or switching, uses nothing and starts no cooldown. Neither while a hold or a zone is under way.
- A guard held as long as it can be drops while still held, and cools down.
- A tap still waiting to be told from a hold goes off as a tap the moment an attack is about to land.
- Thorns hurt while the button is held as a guard or a charge with the indicator over them (not during the short wait before a hold is recognised).
- Taking an offer is final; shattering is final.
