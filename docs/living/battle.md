# Battle: escalating duels

**Living doc:** the battle as it is, kept true with every patch. What changed, and when, is in [battle-changelog.md](battle-changelog.md).

The ring battle, built around one idea: **fights escalate like an anime fight.** A fight is a run of rounds; between them both sides take up more, and the power climbs. How much the player fields in a round is bought with mana, and mana saved now is power later, so the climb can ebb. The enemy has no mana: it fields everything it owns.

The duel week calls it through `BattleData`.

## Scope

- **A fight is rounds:** every enemy is beaten in 3 rounds, each at its HP (`EnemyDef.health`: 50 for every enemy). Each round is a duel on the ring from the enemy's full HP; the player's HP carries across. Losing any round loses the fight; winning the last wins it.
- **The basics:** Evade and Block are the empty button; Attack and Sunder (a spell) fill two of the four slots by default, free. Every other active (Charge, Sprint among them) is a technique, fielded for mana.
- **Loadouts:** four slots. Before every round the player gets their mana income and fields what they can afford from what they own, actives in slots (every technique in a test fight; a duel week's own); what isn't spent carries over. Passives are off for now (see **Passives**). The enemy has no mana: it opens with its own techniques, adds (and may silently drop) techniques between rounds, and fields everything it owns.
- **One ATB bar:** every technique costs ATB to use, the basics too, and so do evading and blocking. Overspending locks the player out, taking double damage, until the bar is back to empty.
- **No healing between rounds** but Second Wind: a duel week's HP is the run's.
- Six test enemies (the thief, the knight, the mage, the witch, Rena, the beast).
- Tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, and a table of their techniques); rules in plain modules under `model/battle/`.
- `BattleData` (HP, the player's build, a place, ambush, flee, `returnTo`) is how the duel week starts a fight.
- Not in it yet: potions while preparing, upgraded techniques (Charge+, a passive+) unlocked by a build, enemies picking by personality.

## The ring

**The ring stays.** An indicator spins around the enemy. **The enemy has no limbs: it's hit on four fixed hit zones**, one at each diagonal of the ring (`ZONES` in `data/battle.ts`: 45°, 135°, 225°, 315°, each 22° wide), the same for every enemy, all fight.

- Each zone has a **crit band at its centre** (3°). Focus doubles them.
- Drawn on the ring as pale bands, crit bands gold.
- Nothing breaks: damage only takes the enemy's HP.

**One action button** sits at the bottom of the screen, a plain button to the right of the four slots, as tall as they are, with the **ATB bar as its background**. **With nothing on it, it's Evade and Block** (`PLAYER.evade`, `PLAYER.block`): every enemy attack is answered by one or the other.

- **Tapped, it evades:** inside an enemy hit's arc, that blow misses, however hard it hits (a crit in its crit zone, which staggers some attacks); outside one, or with none on the ring, the evade misses. Either way it costs half a bar.
- **Held, it blocks:** the last line of defence. Raising it is free, but it drains a bar a second while held, and every blow that lands meanwhile is blocked whole (no damage) for a 24th of a bar a point of its damage (`atbPerDamage`: Grip Jab's 6, a quarter; Longsword Cut's 12, half). A block the bar runs out on (its drain, or a blow's cost) drops, and the player is locked out.
- A press is a tap until it's held 150ms (`holdMs`), so a block starts 150ms after the press.

**Enemy attacks:** an announced action whose hits appear on the ring as arcs. **Every action is announced for the same time, whoever the enemy** (`ANNOUNCE_MS` in `data/battle.ts`, 1s): announcing is how the player gets time to react, so it isn't part of an enemy's behaviour.

- **Every arc counts down on itself:** a solid fill over the arc shrinks to its centre until the hit lands. There are no countdown boxes.
- **One hit:** its arc appears and starts counting down at once, and the announcement goes.
- **Several hits are a pattern:** the announcement stays up until they're all done. After it the arcs come out quickly, in the order they'll land: one every `ARC_APPEAR_MS` (0.12s), each **growing out from its centre** over `ARC_GROW_MS` (0.25s, both in `data/battle.ts`), so the next starts before the last is whole. That's for feel, not balance: the player sees the whole attack at once, then gets ready. Once the last is out, every arc starts counting down (the first hit's countdown is its `windupMs`); the hits land on their beats (each hit's `windupMs` less the first's), so later arcs drain more slowly. A hit can't be answered or jabbed against before it appears, nor outside as much of its arc as has grown. Patterns are spaced evenly in the data, so each attack keeps the same beat every time.

**Blows pass through attacks:** a blow lands on the zone under the indicator, or misses, whether or not it's inside an incoming attack's arc; the attack still comes. Only answers (Evade) and blocks deal with attacks, but for casts, which only a blow inside their arc interrupts.

- **There are no weights:** a blow's damage is what makes it big. Big blows are drawn thicker and darker (`BIG_HIT`, 30 damage or more).
- **Crit zones:** every enemy hit has one, a pale gold band down the middle of its arc (`attackCritWidth`, or its own). An answer there is a crit: it staggers some attacks, and some answers give their bar back on one.

## ATB

**One bar pays for every technique** (`PLAYER.atb`: 3 bars, one every 2.8s; Quick Hands refills it faster). It starts every round empty (full when the player ambushed the enemy).

- **It refills all the time,** a technique on the button or not (a lockout too, so it always ends).

- **A technique pays on its first use:** its tap, its first of several taps, the start of its hold (a charge pays when it's let go instead, and goes off even if that overspends). Holds also **drain while held** (`atbPerSecond`). Taking a technique off the button, or switching, costs nothing. **A spell pays when it starts casting** (see **Spells**), and nothing more on the button.
- **An evade costs half a bar, hit or miss; a block drains while held, and pays by the damage of each blow it blocks** (see **The ring**).
- **Overspending** (paying more than is in the bar) takes it below empty: **the player is locked out** (the button red, LOCKED) until it refills to empty, and **takes double damage** meanwhile. A hold that drains it below empty stops.
- **Clean answers can give ATB back** (an answer's `refund`); no technique does now.
- **Costs are whole bars, drawn as bars like the button's segments** (1, 2 or 3; a hold's drain isn't shown), on each slot and in the picker, red while the bar is short of it. Boot fails on a cost that isn't a whole number.

## Actives (the player)

To the left of the action button are the **four slots**, two rows of two squares, each with the active's name and its ATB cost (its bars) under it. **Attack and Sunder fill two of them by default** (`BASICS`, `data/battle.ts`): free to field, always offered, and replaceable like any active; the other two start empty. Any active can go in any slot.

1. **Tap a slot** to put its active on the button: the button's next tap (or hold) is the technique. Tap it again to take it off, unused; tap another to switch (the one given up isn't used).
2. **It comes off the button once it's used** (its taps, its hold, its zone), back to Evade and Block: using a technique is a commitment. Tapping its slot again takes it off unused; tapping another switches.
- **With a technique on the button, tapping and holding do only what the technique says.** Evade and Block are the button with nothing on it.
- Some techniques change the indicator's speed while they're on the button, used or not.

| Basic | ATB | Indicator | What it does |
| --- | --- | --- | --- |
| **Evade** (empty button, tap) | 0.5 | normal | Inside an enemy hit's arc, that blow misses; outside one (or with none on the ring), a miss. |
| **Block** (empty button, hold) | 1 a second, 1/24 a point of damage | normal | Free to raise. Every blow blocked whole, while the bar lasts. |
| **Attack** | 1 | normal | A blow, 8 (15 on a crit). |
| **Sunder** (a spell, cast 4s) | 1 | normal | Magic: never misses, never crits. Wherever it's tapped, 8 straight to the enemy's HP, past plate and armor, and what the enemy built there breaks: the plate on that zone, a stretch of thorns, armor or a well (all, where they overlap). Inside a cast it interrupts it, as a blow does (on a ward, it breaks the ward). |

| Active | Mana | ATB | Indicator | What it does |
| --- | --- | --- | --- | --- |
| **Triple Strike** | 2 | 2 | normal | 3 taps, anywhere: each a light blow on a zone (6, 12 on a crit). |
| **Deathblow** | 2 | 2 | 80°/s | Tap on a zone's crit band: 42. Anywhere else is a miss. |
| **Flurry** | 3 | 2 | 30°/s once it lands | Tap a zone: 5 (9 on a crit), and every tap while the indicator's still in that zone hits again. Ends when it leaves. |
| **Charge** | 3 | 1 when let go, 0.5 a second held | speeds up | Hold to charge (3.5s to full), let go to strike: 5–30 (+8 on a crit), building exponentially (barely at first: 8 at half time, 14 at three quarters); the indicator speeds up the same way, 160 to 360°/s. |
| **Sprint** | 1 | 0, 1 a second | 300°/s | Hold: the indicator at 300°/s, draining the bar while held; holding over thorns still hurts. |

### Spells

**Magic, the player's side of casts.** The enemy's casts are stopped by the player's blows; the player's spells are stopped by the enemy's. A spell is a technique with a `cast` (Sunder, for now).

- **Tap its slot to start casting:** it pays its bars then (overspending locks the player out, the cast going on), and its slot goes dark and fills violet, from the left, over its cast time. **The button stays Evade and Block**, and other techniques can go on it: the cast runs beside it. Tapping a slot while its spell casts does nothing. Not while locked out.
- **Cast, the slot glows violet:** tap it to put the spell on the button like any technique (nothing more to pay), tap again to take it off (still cast). Used, it's gone; the slot can cast again.
- **Fragile until it's spent:** **losing any HP** (a blow that hurts, thorns, a cast, since casts go through blocks) while it's casting, cast, or on the button **breaks it** (`FIZZLE`), paid for and gone. An evade, a full block, an interrupted cast keep it.
- **One spell at a time,** casting or cast.

## Passives (the player)

**Off for now** (0.11.0): the Passives button is gone, so none can be fielded. Their data and rules stay (`PASSIVES`, `Match.choosePassive`), for when they come back. As they were, fielded for their mana:

| Passive | Cost | What it does |
| --- | --- | --- |
| **Iron Skin** | 2 | Blows that hurt do 2 less. |
| **Quick Hands** | 3 | The ATB bar refills 20% faster. |
| **Focus** | 2 | Crit bands twice as wide: the enemy's zones' and its hits'. |
| **Second Wind** | 2 | 8 HP back at the start of every round after the first. |

## The screen

The stage and the text are the world; the battle's UI is laid over it, in the same places the whole fight (`design.md`, "Presentation"):

- **Top of the stage:** the enemy's name and health (`BattleStage`), its attack announced under them. Flee (if the fight allows it) at the top left.
- **The stage:** the enemy and the ring with its four zones, armor and thorns, up the whole fight but while the enemy talks. The ring sits a little below the middle (`ringGeometry`), clear of the title and the announcement. The hits' countdowns are on their arcs. **No technique badges during a round.**
- **The controls** along the bottom, the same while preparing and fighting: the four slots on the left and the action button (Fight while preparing) on their right, the mana above them while preparing, the run's HUD under them.
- **The message box** only for words: the enemy's talk between rounds, the fight's end and the way on, the menu. It sits over the controls, which dim under it.
- **Pop-ups** while preparing (a slot's picker, an enemy technique) go over the lower stage, above the controls, with the stage still there behind them.

## Mana

**Mana fields the player's techniques, a round at a time.** The enemy has none: it fields everything it owns, every round. It's rent, not a purchase: what's fielded is paid for when the round starts and is gone after it, and the next round's loadout is paid for again.

- **Income:** before each round, the player's income for that round is added (`PLAYER.income`: 6, 7, 8). The list is by round; its last number repeats.
- **Cost:** every active has one (`cost`); basics are free.
- **Banking:** what isn't spent carries over in full. A light round (fewer actives, more hits taken, so HP lost) buys a heavier one later.
- **Fight is closed** while the loadout costs more than the mana (a loadout carried over from a richer round); taking something off opens it.

## Preparing

**Before every round** the player fields their loadout on the controls they'll fight with: the mana above them (a pip for each point: lit for what the loadout spends, hollow for what carries over, red for what it costs too much; no words: the pips say it), the four slots. Tapping a slot pops up its **picker** over the stage (the slot gold while it's open): every active they own, then the basics, each with its mana and ATB cost and a line on what it does (`description`), the one in this slot highlighted and one in another named. Picking one puts it in the slot and closes the picker; one already in another slot swaps with what's there; picking the one already there takes it out, leaving the slot empty. A tap elsewhere on the stage closes it. A new active the mana doesn't cover (counting what it would replace) can't be picked. The first round starts on the basics; every round after starts on the last one's loadout.

**Between rounds**, first the enemy:

1. **It talks:** its story's knot for the round coming (`EnemyDef.story`, `battle-<enemy>.ink`, knots `round_2`, `round_3`…) plays in the message box: trash talk, and the player may answer. An enemy dressed as someone else (one of the duel week's cast) plays `battle-rounds` instead, narration about `them`.
2. **It shows the technique it added:** the name types out at the top in its voice, it strikes its pose (its own art; not when dressed as someone else) with the pick's sound and a burst, then goes back to its plain art (`REVEAL` in `battleLook.ts`). Pageantry before it (a light, an FX, a sound) is the knot's, with tags. **A technique it drops isn't shown:** it just stops using it.

Then preparing, laid over the stage (see **The screen**): the ring is up but still, and **the enemy's techniques show as a row of badges under its name, only while preparing** (what it dropped isn't there). Tapping a badge pops up what it does.

- **Fight** is the action button while preparing: it starts the next round, closed while the loadout costs more than the mana.

**The player has 60 HP**, carried across every round; Second Wind is the only heal.

## The enemy

- **An enemy opens with its own techniques** (`EnemyDef.techniques`, IDs in `ENEMY_TECHNIQUES`), and fields everything it owns, every round.
- **Its behaviour** (`EnemyDef.behavior`, in its own file) says how it fights:
  - **Its pacing** (`pacing`): it acts in **bursts** of a few actions (`actions`, a range), `gapMs` apart, then **rests** `restMs` before the next burst. It first acts after `openingMs` (at once when it ambushes the player). There are no cooldowns.
  - **Its rotation** (`rotation`): its plain attacks and rules for its actives (`use`: a technique's ID, or every one of a kind, with a condition, `when`, and a `weight`). When it's due to act it picks, at random by weight, among what it's allowed: every active it owns (weight 1 unless a rule names it; the first rule naming it whose condition holds counts, and none holding means not now) and its plain attacks. Conditions: its HP below or above a share, the player holding the button, the player's HP below a share, fewer than so many of its zones plated (`platedBelow`).
  - **Aim** (`aim`, or an attack's own), worked out as its arcs appear (after the announcement): `random`, `indicator` (where it is then), `away` (the far side of the ring), `last` (the zone the player last struck). Hits' offsets are from there, clockwise, the way the indicator runs.
  - **Between rounds** (`picks`): a set round (`rounds`) can **add** a technique (shown) and **drop** one (not shown); otherwise it adds one from its `pool` (every technique if left out), never one it has, at random by `weights`; picking by `counter`, three times as likely for each of the player's techniques it answers (`EnemyTechniqueDef.counters`).
- **Actives** are in its rotation: a **signature attack**, a **heal** (an attack whose hits heal it if they land unanswered), a **stance**, a **rest**.
- **Passives** are always on: **thorns**, **armor**, **plate**, **haste**, **momentum**, **narrow**, **hone**, **echo**, **well**, **ward**, **curse**, **seep**.

What the effects do:
- **Thorns:** stretches of the ring placed each round (`bands`, each `width` wide), at random spots that never overlap (`placeBands`: the ring split into equal sectors from a random start, one stretch in each, at least 15° apart), drawn as green spiked bands. Holding the button (guarding, charging, sprinting) with the indicator over them hurts, every second; elsewhere they do nothing. **Sunder inside one takes that stretch off for the round.**
- **Armor:** stretches of the ring placed each round, apart like thorns; a blow that comes down inside one does its reduction less. Sunder inside one takes it off. No enemy technique has it now.
- **Plate:** some of the enemy's own zones, one set of them at random as each round starts (`sets`, by zone), drawn as armor. A light blow there (under `heavyFrom`) does `takes` of its damage (rounded); a heavy one goes through whole; open zones take everything. Plate meets a blow before armor. **It's built, so it breaks:** the player's Sunder takes it off the zone it lands on, and a **replating** attack (`replate`) puts it back.
- **Replate** (on an attack, `replate`): its hits do no damage; each that lands uninterrupted plates one of the enemy's open zones, at random, up to all four. No enemy has one now.
- **Hone:** the enemy's own plain attacks, by name, from the round it's added: new hits in place of an attack's (one cut made two), or a change to every hit (place, width, wind-up, damage). A scripted upgrade.
- **Echo:** the attacks it names (`attacks`) come again from the enemy's shadow, after them: the whole attack played over `delayMs` after its last blow, at a share of each hit's damage (`share`, rounded, at least 1), drawn dark, and turned round the ring (the indicator's way) by as far as the indicator runs in that time (`indicatorSpeed`) less `leadMs`, so the indicator, following on from each blow, gets to its shadow `leadMs` before it lands, clear of the attack: answered in turn. One hit becomes a pattern of two. It echoes the attack as honed, so it comes after hone in the loadout.
- **Well:** stretches of the ring placed each round, apart like thorns, drawn as teal bands. While the indicator is inside one it runs at a share of its speed (`multiplier`), whatever that speed is (a sprint, a charge, a Flurry). **Sunder inside one takes it off for the round.**
- **Ward:** every cast of the enemy's is warded over a share of its arc (`share`), the part the indicator gets to first (its start, clockwise; `wardArc` in `ring.ts`), drawn as a pale shell. A blow there **breaks the ward** and lands (on the zone under it, or plain where it came down, as an interrupting blow does), but the cast goes on; once it's broken, any blow in the arc interrupts it. A blow on the open part interrupts it at once. Sunder is a blow here: one layer at a time.
- **Curse:** the attacks it names (`attacks`) carry it. One of their hits that lands (hurting, or blocked with **seep**) puts its **sigil** on the ring where it landed (`width`), drawn in the curse's color on a track just outside the ring, a diamond mark outside its middle; the curse is on the player while it's up, and shown on the HUD, not in words. One sigil a curse: a new hit moves it. **Sunder on a sigil lifts it** for the round (until another hit puts it back). The curses: **leaden**, the ATB bar refills at `refill` of its speed (the bar drawn lead grey); **jinx**, blocking drains `blockDrain` times as fast (the button's border sour green); **sealed**, the slot used last (paid for on the button; never a spell's, so Sunder can't be sealed; the first slot that isn't a spell's if none has been) can't go on the button, and comes off it if it's there and not mid-use (the slot dark, edged crimson).
- **Seep:** the enemy's curses get through blocks: a blocked cursing hit still puts its curse on. Only evading (or interrupting a cast) keeps one off.
- **Narrow:** every hit of the enemy's is narrower on the ring (its crit zone no wider than it), so answers have less room. Guards don't care where a blow is, so they're untouched.
- **Momentum:** every blow of the enemy's that isn't answered is a stack (up to 3), each making its wind-ups, gaps and rests 10% quicker; cancelling or answering one of its attacks takes them all.
- **Haste:** wind-ups, gaps and rests quicker.
- **Cast** (on an attack, `cast`, or on one hit of a pattern): magic, drawn violet, with no crit zone. It can't be evaded, parried, swept or blocked (a block or a guard takes it whole, and a block doesn't pay for it). **A blow inside its arc before it lands interrupts it** (any blow: Attack, a Triple Strike tap, a charge let go; and Sunder), **and always lands:** on the zone under it as usual (a crit on its crit band), or, off every zone, as a plain blow where it came down (no crit; her stance and armor meet it as on the nearest zone). Interrupting counts as countering it (momentum resets).
- **Super armor** (on an attack): a blow into its arc goes through to the zone under it at half damage.
- **Stance:** announced, then up for 3s: every blow on it is parried and struck back at (one counter at a time). A full charge breaks it.
- **Rest:** announced, then without attacking, healing every second up to its most; a blow that lands ends it and flusters the enemy.
- **Draw:** hidden until its last moments; a crit answer **staggers** the enemy. **Turning cut:** jumps round the ring partway through, untouchable until it does.

### Enemy techniques

| Technique | Kind | Does |
| --- | --- | --- |
| **Trinity Edge** | active | The knight's three answers in one pattern: a 6-damage jab 45° behind the indicator (block), a 12-damage cut 240° ahead (evade), a 12-damage cast 352° ahead (strike), landing 1.24s, 1.75s and 2.5s after the arcs start out. |
| **Hundred Cuts** | active | Two quick 11-damage cuts, 28° wide, in a run along the ring (0° and 30° from where it aims, 0.375s apart). |
| **Crescent Cleave** | active | A 45-damage blow. |
| **Oathblade** | active | A 36-damage blow with super armor. |
| **Swallow Return** | active | A 27-damage turning cut. |
| **Iai: Severing Draw** | active | A 42-damage draw with a 9° crit zone that staggers 2.5s. |
| **Maul** | active | A 27-damage wide blow. |
| **Vigil** | active | A counter stance (Riposte, 12). |
| **Tea Time** | active | A heal: a slow mark away from the indicator; unless answered, it heals 14 (a guard doesn't stop it). |
| **Razor Wire** | passive | Thorns on two 45° stretches, apart: 36 a second. |
| **Bristle** | passive | Thorns on two stretches, 40–80° wide: 24 a second. |
| **Half-Plate** | passive | Plate on all four zones as each round starts: blows under 20 do half there. Sunder breaks it, a zone at a time, for the round. |
| **Sleight of Hand** | passive | Hone: each of the thief's attacks one blow longer: Hundred Cuts a third cut (60°, on the beat); Needle Jab a second jab further along the indicator's way (207° and 243°, landing 0.225s apart, each reached in its last 0.1s); Smoke Hex a second sigil (220°, 50° wide, 2.3s). |
| **Shadow Partner** | passive | Echo, Hundred Cuts and Needle Jab only (not Smoke Hex): the attack again 0.9s after its last blow, at half damage, turned so the indicator, following on, gets to each shadow 0.2s before it lands. |
| **Sharpened** | passive | Hone: Grip Jab lands in 0.75s (0.975s); Longsword Cut becomes two 12-damage cuts on a 0.45s beat, each placed like the baseline (the indicator gets into each in its last 0.15s); Sigil Flare 18° wide (28°). |
| **Meteor** | active | The mage's: a 54-damage cast, 50° wide, 120° ahead of the indicator, landing in 4s. |
| **Gravity Well** | passive | Wells on two 40° stretches, apart: the indicator at half speed in them. Sunder takes one off. |
| **Quickcast** | passive | Hone: the mage's casts land 25% sooner: Arcane Bolt in 1.125s (1.5s), Meteor in 3s (4s). |
| **Arcane Ward** | passive | Ward: every cast warded over the first three quarters of its arc. |
| **Hexed Touch** | passive | Seep: her curses get through blocks. |
| **Leaden** | passive | Curse, on Pinprick: the ATB bar refills at 70% while its sigil is up. |
| **Sealed** | passive | Curse, on Evil Eye: the slot used last is sealed while its sigil is up. |
| **Jinx** | passive | Curse, on Wisp: blocking drains 2 bars a second while its sigil is up. |
| **Momentum** | passive | Momentum, up to 3 stacks. |
| **Razor Edge** | passive | Narrow: every hit 40% narrower. |
| **Quickstep** | passive | Haste: everything 15% quicker. |

### The enemies (demo)

| Enemy | HP | Pacing | Rotation | Opens with | Between rounds |
| --- | --- | --- | --- | --- | --- |
| **Thief** | 50 | 1–2 actions, 1.2–1.6s apart; rests 6.5–8s | Needle Jab (6, 16° wide, 148° ahead of the indicator, 0.975s: reached in its last 0.1s), Smoke Hex (a 10-damage cast, 50° wide, 140° ahead, 1.8s) | Hundred Cuts, Razor Wire | set: Sleight of Hand before round 2; Shadow Partner before round 3 |
| **Knight** | 40 | strings: 2 actions back to back (0.1–0.25s apart); rests 3–3.8s; first acts at 1.5–2.5s | Grip Jab (6, 14° wide, 0.975s, 45° behind the indicator), Longsword Cut (the baseline: 12, 28° wide, 1.5s, 230° ahead), Sigil Flare (a cast, the baseline's size, 150° ahead) | Half-Plate | set: Sharpened before round 2; Trinity Edge before round 3 |
| **Mage** | 40 | 1–2 actions, 1.4–1.8s apart; rests 4–5s | Frost Needle (6, 14° wide, 0.975s, 45° behind the indicator), Arcane Bolt (a 10-damage cast, 28° wide, 150° ahead, 1.5s); Meteor at half weight | Meteor, Gravity Well | set: Quickcast before round 2; Arcane Ward before round 3 |
| **Witch** | 50 | 2 actions, 1–1.4s apart; rests 3.5–4.5s | Pinprick (5, 16° wide, 136° ahead, 0.9s: reached in its last 0.1s), Wisp (6, 20° wide, 90° ahead, 1.6s: passed through 0.5–0.625s in), Evil Eye (a 6-damage cast, 20° wide, 138° ahead, 1.2s: passed through 0.8–0.925s in) | Hexed Touch, Leaden | set: Sealed before round 2; Jinx before round 3 |
| **Rena** | 20 | 1–2 actions, 0.9–1.4s apart; rests 5.5–7s | Draw Cut (12) a third of a lap behind the indicator, Kesa Slash (11 + 11); Tea Time only once she's under 75% | Swallow Return, Tea Time | Iai always before round 3; else Quickstep, Vigil, by counter |
| **Beast** | 20 | 2–4 actions, 0.5–1.2s apart; rests 3.5–6s | Snap (11), Swipe (15); Maul favoured | Maul | Quickstep, Razor Wire |

**The knight is the baseline, the shoto:** a jack of all trades, there to test whether the basics are fun, and whether the player can switch between them. **Each of her three attacks is a check of one answer:** Grip Jab, weak, quick and narrow and almost a lap away, is a block check (a cheap block if it's raised late); **Longsword Cut is the baseline attack**, what the others are measured against: one 12-damage cut, 28° wide, landing 1.5s after it shows, placed so the indicator only gets into it in its last 0.15s, so evading (late, half a bar) and blocking (early, about a bar) are both fair answers; **Sigil Flare** is a cast of the same size, placed for the indicator to pass through it 0.85–1.0s in: a strike check. **Half-Plate** is her passive: every zone plated as each round starts, so light blows do half until a Sunder (cast, defended, then aimed) breaks the plate on a zone, or a heavy blow goes through. Her rounds are scripted: **Sharpened** before round 2 (each attack harder its own way: the jab sooner, the cut twice, the sigil narrower), **Trinity Edge** before round 3 (block, evade and strike in one pattern). Her cadence is a string: two actions back to back (the second announced as the first lands), then a pause, which is where Attack fits.

**The thief is multi-hit:** every attack of hers is several blows, and each is a check of one answer, like the knight's. **Hundred Cuts** (two cuts in a run) is evaded; **Needle Jab** (weak, quick and narrow, the indicator only getting into it in its last 0.1s) is a hard evade or a cheap block; **Smoke Hex** (a wide, slow cast the indicator passes through 0.7–1.0s in) is struck, an easy one. More blows make evading dearer (half a bar each), so **Razor Wire**, her passive, makes long blocks hurt instead. Her rounds are scripted: **Sleight of Hand** before round 2 (every attack one blow longer), **Shadow Partner** before round 3 (her cuts and jabs played over by her shadow after them, at half damage, clear of them and answered in turn: twice the evades, or blocks long enough to cross the wire; her magic isn't echoed).

**The mage is magic, and Meteor is her threat:** a 54-damage cast that leaves a player at full HP one jab from losing, and only a blow inside its arc stops it. There's no cooldown: it's half as likely as each of her plain attacks. Her plain attacks are a block check (**Frost Needle**, the knight's Grip Jab) and a strike check (**Arcane Bolt**, the knight's Sigil Flare), so the fight still switches answers. **Gravity Well**, her passive, slows the indicator on two stretches of the ring, so a cast just past one is harder to reach: Sunder takes a well off, a reason to cast against an enemy whose casts break spells. **Each round Meteor is harder to stop:** in round 1 it's wide and slow (the indicator passes through it twice); **Quickcast** before round 2 lands her casts 25% sooner; **Arcane Ward** before round 3 wards her casts' first three quarters, so stopping one takes two blows, or one well-timed blow on the far end.

**The witch is curses:** her hits are light (5–6) but hard to answer, and each round one more of them carries a curse whose sigil stays on the ring until Sunder lifts it. Her two evade checks want opposite timing: **Pinprick** is caught late (the indicator reaches it in its last 0.1s), **Wisp** early (one pass, 0.5s in, then it's out of reach until after it lands, so a missed pass leaves only blocking); **Evil Eye** is a small cast, struck in a short window. **Hexed Touch**, her passive, makes blocking no escape: a blocked hit still curses, so blocks stay cheap in bars but cost a curse, and evading is the clean answer. Pinprick curses from the start (**Leaden**: the bar slower), Evil Eye from round 2 (**Sealed**: the slot last used shut), Wisp from round 3 (**Jinx**: blocking twice as dear). Lifting a curse means casting Sunder (4s, broken by losing any HP) against an enemy who's always swinging.

The main menu's **Battle** lists every enemy in `ENEMIES`, with its rounds and HP. `?scene=Battle&enemy=knight` (or `thief`, `mage`, `witch`, `rena`, `beast`) in dev. In a duel week, the knight and Rena fight with their own.

## Inputs (`BattleData`)

- **HP, max HP, what the player owns, rounds:** a duel week's run (`hp`, `maxHp`, `owned`, `rounds`).
- **`place`:** fights where `#place` would show it (`data/places.ts`). **`dressAs`:** the enemy fights as one of the cast.
- **`ambush: 'you'`:** in round 1, the player's ATB starts full.
- **`ambush: 'them'`:** in round 1, the enemy attacks from the first moment.
- **`fleeable`:** a small Flee button, during rounds and while preparing.
- **`returnTo`:** the scene the fight goes back to, handed a `{ fight: FightOutcome }`.

## How it's built

**One shape for every active.** Player actives are `TechniqueDef`s (`model/battle/types.ts`): an `ActionDef` plus a `cost` (mana), an `atb` (and `atbPerSecond` for holds) and `uses`.
- **A tap:** a **blow** (`damage`, `critDamage`, `critOnly`; it passes through arcs) or an **answer** (cancel one attack or `all`; free `always`, on a `crit`, or `never`; `look` is only presentation), or **sunder** (aimed: on a zone, `damage` or `critDamage` straight to the enemy's HP, and what it built there broken: effects' `sunder` hooks, by angle).
- **A spell:** any active with a `cast` (`ms`): cast in its slot (`Duel.spell`), broken by losing HP.
- **A hold:** a **guard** (`takes` a share of each blow, up for at most `maxMs` if it has one, `counter`), a **charge** or a **sprint**. Block is a guard too, built into the duel (`NEUTRAL` in `duel.ts`, with Evade), not a technique; an answer gives back `always`, on a `crit`, `half`, or `never` of what that use cost (its bars and its drain).
- **An optional `indicatorSpeed`.**
- **Uses:** `once` (one tap or hold), `taps` (a number of taps), `zone` (its first blow must land on a zone; then taps while the indicator stays in it).
- **Rules for a press:** with only a hold, it starts the moment the button goes down; with a tap, a press held `holdMs` is the hold, or nothing if there's none.

**Passives** are `PassiveDef`s (`armor`, `refill`, `focus`, `second-wind`); enemy techniques are `EnemyTechniqueDef`s, active or passive by their effect (`isActiveEffect`). All three are data by ID.

**Where things are:**
- **`data/battle.ts`** holds what the game is: `PLAYER` (health, indicator speed, `attackCritWidth`, `atb`, `evade`, `block`, mana `income`), `ZONES`, `TECHNIQUES`, `BASICS`, `PASSIVES`, `OPENING_LOADOUT`, `MATCH_CONTENT` (what a match reads) and `HIT_STOP_MS`. Every field is documented in `model/battle/types.ts`.
- **`data/enemies/`** holds the enemies: one file each (`thief.ts`, `knight.ts`…, an `EnemyDef` with its `behavior`), `ENEMY_TECHNIQUES` (`techniques.ts`: signature and shared techniques alike, referenced by ID) and `ENEMIES` with `DRESSED_ROUND_STORY` (`index.ts`).
- **`data/battleLook.ts`** holds how it looks and sounds; **`data/battleText.ts`** every word on screen (`BATTLE_TEXT`). The font draws `·` and `×` as hearts and has no `−`.
- **`model/battle/`** holds the rules, as plain modules tested in `tst/model/battle/`:
  - `ring`: angles and arcs. `zones`: placing the zones on the ring, and which one a blow finds.
  - `atb`: the player's bar (`Atb`: paying, draining, the lockout). `random`: the rules' random picks, from the `random` a round is given (`pickWeighted`: the enemy's rotation and its picks between rounds).
  - `match`: the fight (`Match`): mana, preparing before each round (the player's slots, the enemy's adds and drops), starting and ending rounds.
  - `duel`: one round, the player's side (`Duel`). It takes input and time and returns `DuelEvent`s, and says how the screen looks (`slotView`, `buttonMode`, `loadout`).
  - `enemy`: the enemy's side of a round (`Enemy`): its zones, its pacing and rotation (when it acts and on what), and its techniques' state, running their effects' hooks (`fold` and `each`, in loadout order). Tested through a duel in `enemy.test.ts`; `duel.test.ts` is the player's side, and both share `duelFixtures.ts`.
  - `effects/`: one module per enemy effect (`stance`, `thorns`, `plate`, `hone`, `well`, `ward`…): its shape, its hooks (a round starting, a blow meeting it, a hit landing, being countered, haste, thorns, armor, what shows), and its Boot check. `index.ts` lists them, with `BLOW_ORDER`, the order the defences meet a blow. `bands.ts` places armor's and thorns' stretches (apart) and breaks them under a Sunder. A new effect is a module, a line there, and its techniques' data.
  - `view`: how the duel looks (`BattleViewModel`: the ring's geometry, the announcement, the ring's look (zones, armor, thorns); it changes its objects in place, so a frame where nothing changed allocates nothing), and how the preparation looks (`prepareViewOf`).
- **`scenes/battle/`**, one job each:
  - **`Battle`** (the scene) orchestrates: it moves the match between preparing and rounds (playing the enemy's talk and `BattleStage.reveal` between them), judges where the indicator was at each pointer event, feeds the duel input and time (holding still through hit-stops), hands the duel's events to the stage, and copies state to the store.
  - **`battleStore`** holds state only.
  - **`battleStage`** (`BattleStage`) is all the Phaser presentation, dumb: the ring (`Ring.ts`: moving in a round, still while preparing, hidden while the enemy talks and once it's over), the indicator's light, the enemy's shake and pose, FX, sounds and popups.
  - **`BattleView`** (React) is the HUD, dumb too: the controls (the slots, the button with its ATB bar, preparing or fighting), the pop-ups over the stage (a slot's picker, an enemy technique), the enemy's badges while preparing, and the box when there's something to read.

**Clocks:** a hit-stop freezes the duel, so everything drawn from battle time holds still. Impact feedback plays through it, on Phaser's clock. The hit-stop's end is on `performance.now()`, the clock pointer events use, so a tap during one is judged where the ring froze.

```
pointer/keys → Battle (scene) ⇄ Match → Duel + Enemy (rules)
Battle → state each frame (Duel + BattleViewModel, prepareViewOf) → BattleStore → BattleView (React) · BattleStage (Phaser)
Battle → moments (events) → BattleStage
```
- **`battleValidate.ts`** checks the data at Boot: every technique's parts and ATB costs, the basics, the player's costs, income, ATB, Evade and Block, the zones, passives, the opening loadout (four slots), enemies (pacing, rotation, picks) and enemy techniques.
- **Desktop keys:** space is the action button, 1–4 the slots.

### Design decisions

- **Crits are mostly luck:** the zones' crit bands are thin, and Focus widens them.
- **Techniques changing the indicator's speed is the point:** each one is its own rhythm. Don't flatten them.
- **Two prices: mana to field, ATB to use.** The stronger the active, the more of both. Answers that land cleanly are free.
- **One resource in a round, ATB** (0.10.0): cooldowns (0.9.1), per-active gauges (0.8.0) and costs on a gauge with lockouts (0.9.0) were tried; a single shared ATB reads best.
- **No limbs, four fixed zones** (0.11.0): breaking limbs is gone (0.10.0). Dynamic zones that moved with the enemy's actions were tried in 0.10.x and taken out; the four zones at the diagonals came back without limbs.
- **No clashes, for now** (0.12.0): blows pass through attacks, and only answers and blocks deal with them. Clashes that cancelled and spilled (0.11.0) and that whittled (0.10.x) were tried and taken out.
- **Casts are the third check** (0.16.0): neither evade nor block, only a blow inside the arc, so Attack is a defence too. A proof of concept on the knight.
- **Spells mirror casts** (0.18.0): a blow beats a cast, defence protects a spell, magic breaks what the enemy builds. A spell runs in its slot beside the button, so defending well is how it's kept; it stays fragile until spent, so holding one is a gamble. **Steel answers what the enemy swings; magic breaks what it builds.** An enemy can build again (`replate`) to keep magic in play all round; the knight doesn't, for now: she starts each round fully plated, and each Sunder opens one zone. **Magic always hits** (0.20.1): no misses and no crits, so where it lands is a choice of what to break (a zone's plate, a stretch of wire), not a test of aim. Nothing of the player's goes on the ring: everything but the indicator lives off it.
- **Every attack is answered by evading or blocking** (0.15.0), both on the empty button. Attacks are designed as one or the other: a **block check** is too quick, or too narrow, to reach and evade (its countdown shorter than the indicator's way to it), and a block raised just in time leaves the bar about even; an **evade check** gives time for the indicator to reach it (at 160°/s, a lap is 2.25s), and missing it on the pass means blocking it, the bar down. Jab (0.13.0–0.14.2) and Evade as a slot with its own fast indicator (0.14.0) were taken out.
- **The basics are the core skills** (0.13.0): Attack lands hits, Evade and Block answer attacks. Charge and the other techniques are tuning, not the core.
- **Techniques come off once used** (0.15.0): a commitment, back to defence after. Staying on the button (0.12.0–0.14.2) made a technique a stance.
- **The bar refills all the time** (0.15.0), so a technique on the button costs only its bars. Pausing it while one was on (0.14.0–0.15.0) made picking one up too costly; the refill is a little slower to make up for it.
- **Countdowns are on the arcs** (0.14.2): boxes beside the arcs (and the announcement's fill, 0.14.0–0.14.1) took the eye off the ring.
- **Enemy attacks with several hits are patterns** (0.14.0): a rhythm to read, the arcs out first and then counting down together. The arcs grow out in turn and the countdown waits for the last (0.14.1): appearing and counting down at once (0.14.0) was awkward to read. They come out quickly on a fixed cadence, apart from the beat they land on (0.14.2): how fast they appear is presentation, not balance.
- **Block is the button with nothing on it, held** (0.11.0): a drain while held (a bar a second, 0.15.0; 2 was too fast to block in time cheaply), free to raise, and paying by each blow's damage (0.15.0), so small quick blows are cheap to block and big ones chunk the bar. A bar a blow (0.14.1) and a bar to raise (0.13.0) were tried.
- **Enemies come in bursts and rests, with no cooldowns** (0.11.0): their hidden bar and spending styles (0.10.x) were taken out.
- **Mana is rent, and it carries over:** the player's power ebbs and flows by when they spend, not by healing. Banking costs HP, which a duel week prices.
- **Enemies have no mana:** an enemy adds techniques between rounds and uses everything it has. It can drop one, unsaid.
- **The enemy's picks are random or set for now**; its adds are shown, its drops aren't. The thief's are set, a scripted progression.

### Details settled while building

- Taking a technique off the button, or switching, uses nothing and costs nothing. Neither while a hold or a zone is under way.
- A guard held as long as it can be (its `maxMs`, or until the bar runs out) drops while still held; so does a block the bar runs out on. A blow that overspends a block is still blocked whole; then it drops.
- A pending tap goes off as a tap when an attack is about to land, so with nothing on the button a press made just before a blow evades rather than blocks.
- A tap still waiting to be told from a hold goes off as a tap the moment an attack is about to land.
- Thorns hurt while the button is held as a hold with the indicator over them (not during the short wait before a hold is recognised).
- A loadout carried over that costs more than the mana closes Fight rather than being trimmed.
- The enemy's actives come before its plain attacks in its rotation's order (it matters only to a fixed roll, as in tests).

## Working on it

The rules for changing the battle's code and data. Read them before touching `model/battle/`, `data/battle.ts`, `data/enemies/` or `scenes/battle/`.

- The escalating duel, fought in rounds: rules in `model/battle/` (`match` is the fight: mana, preparing before each round, the rounds; `duel` is one round, the player's side, returning events the scene plays; `enemy` is the enemy's side; `zones` and `atb` are their parts), tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, `EnemyDef` with a `behavior` block: its opening, its `pacing` (bursts, gaps, rests), its `rotation` (plain attacks, rules for its actives: conditions and weights), its `aim`, and its `picks` between rounds (pool, weights, `counter` style, set rounds that add and drop); their techniques in one table, `techniques.ts`, referenced by ID), scene in `scenes/battle/`. **Every player active is a `TechniqueDef`** (an `ActionDef`, a tap and/or a hold, built from blow, answer, guard, charge and sprint, plus its mana and ATB costs and its uses; it goes in any of four slots); the button does only what the active on it does, and with nothing on it, a tap evades and a hold blocks. The enemy's four zones are `ZONES`. Passives (`PASSIVES`, off for now) and enemy techniques (`ENEMY_TECHNIQUES`: actives are in its rotation, passives are always on) are data by ID. New behaviour goes into those parts, not into special cases in the duel. **Every enemy effect is a module** in `model/battle/effects/` (its shape, hooks, how it shows and its Boot check, listed in `ENEMY_EFFECTS` with `BLOW_ORDER`); the duel only tells the enemy what happened. The scene (`Battle`) only orchestrates: the store holds state only, `BattleStage` (Phaser) and `BattleView` (React) read it dumbly, and moments reach the stage as the duel's events. How the duel and the preparation look is worked out in `model/battle/view.ts` (pure, tested); how things look lives in `data/battleLook.ts`, what the game is in `data/battle.ts`, every word in `data/battleText.ts` (`BATTLE_TEXT`). Between rounds the enemy talks (its ink story, `EnemyDef.story`: `battle-<enemy>.ink`, a knot `round_<n>` for each round after the first, played in the box by the scene's `StoryPlayer`; `battle-rounds` when dressed as someone), then shows the technique it added (`BattleStage.reveal`), then the player prepares (`store.interlude` until then). **Mana fields the player's techniques, a round at a time; ATB pays to use them in it.** Enemies have no mana. Enemy poses are stills (`images/stills/`, `EnemyDef.pose`). It doesn't touch game state or saves: the duel week does, with its `FightOutcome`. Desktop keys: space is the button, 1–4 the slots.
- **A technique taken out of the battle is deleted, not stored:** git history keeps it. Pitch new techniques for approval before coding them.
- **Every battle change gets a patch:** bump the patch number in `BATTLE_VERSION` (`data/battle.ts`) and add notes to `docs/living/battle-changelog.md`, newest first, under **Added**, **Removed**, **Buff**, **Nerf** and **Changed** (one line each: what, old → new numbers). Changes made and undone in the same round don't get notes.
