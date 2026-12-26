# Battle: stances, casts and Stagger

**Living doc:** the battle as it is, kept true with every patch. What changed, and when, is in [battle-changelog.md](battle-changelog.md). The stances rework is a proof of concept (`docs/features/007-stances.md`), against the knight and the thief.

The ring battle, built around one loop that runs both ways:

- **Attacks** cancel casts (blows on a cast's arc reach its threshold).
- **Magic** breaks Techniques (what's built on the ring), and casts.
- **Techniques** win the long game (lasting buffs, plates).
- **Defense** (Evade, Block) keeps the player alive so their casts finish.

The enemy plays the same loop: it casts, it builds Techniques, and when the player breaks every one of them it **staggers**. Anything anyone can do is an **action**.

The duel week calls it through `BattleData`.

## Scope

- **A fight is HP bars** ("rounds" in code): the knight has 3, each 50 HP. Each is a duel on the ring from the enemy's full HP; the player's HP and Techniques carry across, the stances' bars start over. Losing any loses the fight; emptying the last wins it. Between them the enemy talks and its moveset changes: a mid-fight cutscene, nothing for the player to choose.
- **Three stances of four slots,** each stance with its own ATB bar. Any action goes in any slot, the same action in more than one if wanted. Swipe between stances. **Each stance is played, then left:** switching costs whatever is being cast.
- **The loadout is set outside fights:** the duel week's Stances tab (a test fight uses `TEST_LOADOUT`). No mana.
- **Crits stay.** The player's only passives are the named stances' (below).
- **No healing between HP bars:** a duel week's HP is the run's.
- Tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, and a table of their techniques); rules in plain modules under `model/battle/`.
- Not in it yet: potions in fights, player-side Techniques other than Buff, the other enemies (shelved), a free passive between HP bars.

## The ring

**The ring stays.** An indicator spins around the enemy at 160°/s. **The enemy is hit on four fixed hit zones**, one at each diagonal (`ZONES` in `data/battle.ts`: 45°, 135°, 225°, 315°, each 22° wide), the same for every enemy, all fight.

- Each zone has a **crit band at its centre** (3°). Drawn on the ring as pale bands, crit bands gold.
- Every enemy hit has a crit zone too, a pale gold band down the middle of its arc (`attackCritWidth`, or its own): an evade there is a crit (it dazes some attacks).
- Damage only takes the enemy's HP.

**Enemy attacks:** an announced action whose hits appear on the ring as arcs. **Every action is announced for the same time, whoever the enemy** (`ANNOUNCE_MS` in `data/battle.ts`, 1s).

- **Every arc counts down on itself:** a solid fill over the arc shrinks to its centre until the hit lands.
- **One hit:** its arc appears and starts counting down at once, and the announcement goes.
- **Several hits are a pattern:** the announcement stays up until they're all done. The arcs come out quickly, in the order they'll land: one every `ARC_APPEAR_MS` (0.12s), each **growing out from its centre** over `ARC_GROW_MS` (0.25s). Once the last is out, every arc starts counting down; the hits land on their beats. A hit can't be evaded or struck before it appears, nor outside as much of its arc as has grown.
- **Every attack aimed at the indicator can be evaded:** Boot checks that the indicator, at its own speed, gets into every hit's arc before it lands (`model/battle/reach.ts`). The quick, narrow ones are very hard evades, and cheap to block.

**Blows pass through attacks:** a blow lands on the zone under the indicator, or misses, whether or not it's inside an incoming attack's arc; the attack still comes. Only Evade and Block deal with attacks; casts are struck, or blocked. Big blows are drawn thicker and darker (`BIG_HIT`, 30 damage or more).

## Stances and ATB

**Three stances, four slots each, a bar each** (`PLAYER.atb`: 6 bars, one every 6s). As each HP bar starts, every stance has 3 bars (`opening`).

- **One stance is active:** its slots are the ones in the player's hands. **Swipe anywhere on the controls** (or tap a bar behind) to switch: free and instant, but **every cast under way is lost**, its bars too, Magic waiting to be fired included. A hold under way ends as the stance changes (a charge goes off where the indicator is), and a readied Deathblow is let go.
- **A stance can be a named one** (`STANCES`, by ID; `Loadout.named`), with a passive that works whatever is in its slots, while it's the active stance. The starting three are plain; a duel week opens on a pick of 1 of 3. Its name shows on its bar and in the Stances tab.
  - **Counter:** after blocking a hit in it, the next attack from it to land does double (its attacks glow gold until then; a miss keeps it).
  - **Flow:** a crit evade gives back 1 bar.
  - **Reckless:** deals 50% more, takes 50% more.
  - **Swift:** evades cost half (0.5 bars).
  - **Arcane:** Magic channels 33% faster (6s; not Techniques).
  - **Off Balance:** an attack from it that does 10 or more (before Stagger's own bonus; Magic doesn't count) **dazes** the enemy: its next action comes 1.5s later. Waiting to act, that's the one it's waiting for; mid-attack, the one after; staggered, its first once it's up.
  - **Steady Arm:** blocking (Block, Absorb, Anchor) drains half the ATB. Grit isn't a block.
  - **Blood Debt:** while it's exhausted, attacks from the other two stances do 1.75 times their damage (blows that hurt the player still do double). The one passive that works from outside its stance.
  - **Spirit Blade:** each attack from it that lands makes the next do 15% more, up to 60%. An attack that misses (or is parried), or any damage taken, starts it over. The count shows by the stance's name on its bar.
  - **Poise:** takes a third less damage while holding an attack (a charge, Cleave) or cutting through one, and from a hit whose Cut Through was mistimed.
  - **Execution:** a staggered enemy takes 4 times the damage, not 3 (Magic fired from it too).
- **An injury** (`INJURIES`, by ID; `Loadout.injuries`, by slot) sits in a slot, which can't be used, and weakens that stance alone; several multiply. Its name shows in the slot, dull red. They come from a duel week's events:
  - **Cracked Rib:** takes 20% more damage. **Torn Grip:** deals 20% less. **Concussion:** the indicator goes 20% faster. (All three while it's the active stance.)
  - **Sprained Ankle:** its bar refills 25% slower, active or not. **Bruised Forearm:** Block takes half as much off. **Shaken Nerves:** its channels take a third longer.
- **The active stance refills at its rate, the others twice as fast** (`inactiveRate`). ATB is there to limit how long one stance can be leaned on, not to be maximized by switching. **Haste** speeds up all three.
- **Channelling doesn't tie a stance up:** its other slots still work and it keeps refilling. Each slot channels one cast at a time.
- **Overspending** a stance (paying more than its bar holds) takes it below empty: **it's exhausted** (red, EXHAUSTED) until it refills to empty, its slots doing nothing. **While any stance is exhausted, every blow that hurts does double** (`exhaustedTakes`). A hold that drains its stance below empty stops.
- **Costs are whole bars, at least 1** (0 only for a hold that drains: Block, Sprint; Swift makes its evades half a bar), drawn as bars on each slot, red while the stance is short of them.

## Actions (the player)

**Pressing a slot does its action** as the finger lifts, or once it has stayed put 0.08s (so a swipe can start on a slot), judged where the indicator was as it went down. There is no action button: Evade and Block are slots like any other.

| Use | How | Actions |
| --- | --- | --- |
| **Tap** | Goes off where the indicator was as the finger went down. | Attack, Retort, Flicker, Disrupt, Spellcutter, Cadence, Conduit, Crack, Burnout, Evade, Foresight, Weave |
| **Hold** | Runs while the slot is held; ends when it's let go (or the stance switches). | Block, Absorb, Anchor, Grit, Charge, Sprint, and the timed strokes: Cleave, Cut Through |
| **Ready** | A tap readies it, the next tap uses it. | Deathblow |
| **Magic** | A tap channels it; once cast, the next tap fires it at the indicator (Ward goes up by itself; Sever is held from one thing to another). | Magic, Pin, Shatter, Sever, Kindle, Twin Fangs, Stonework, Quake, Comet, Ward |
| **Technique** | A tap channels it; once channelled, it's up until enemy Magic disables it. | Buff, Overload, Punish, Untouchable, Bleed, Soft Spot, Shield Bash, Haste, Decoy, Keen Edge, Thorns, Poison |

| Basic | ATB | What it does |
| --- | --- | --- |
| **Attack** | 1 | A blow, 4 (8 on a crit). |
| **Evade** | 1 | Inside an enemy hit's arc (not a cast's), that hit misses; outside one, a miss. |
| **Block** | 0, 1 a second held | Free to raise. Every blow, enemy Magic included, does 6 less while it's held (`PLAYER.block.reduction`): nothing of Grip Jab, half of Longsword Cut or Sigil Flare. **Only what gets through counts toward the player's casts' thresholds.** |
| **Magic** | 1 | Channel 8s, then tap to fire: never misses, never crits. 4 straight to the enemy's HP, past plate and armor; it breaks what the enemy built where it lands (a zone's plate, a stretch of thorns, armor or a well, a sigil); on a cast's arc it counts toward the cast's threshold (on a ward, it breaks the ward). |
| **Buff** | 2 | Channel 5s: a Technique, the player's damage ×1.33 while it's up. |
| **Haste** | 1 | Channel 5s: a Technique, every stance's bar refilling ×1.5 while it's up. |

| Find | ATB | What it does |
| --- | --- | --- |
| **Deathblow** | 2, when it strikes | Tap to ready (the indicator at 80°/s), tap again to strike: 21 on a zone's crit band; anywhere else a miss. |
| **Charge** | 1 when let go, 0.5 a second held | Hold to charge (3.5s to full), let go to strike: 3–15 (+4 on a crit), building exponentially; the indicator speeds up the same way, 160 to 360°/s. |
| **Sprint** | 0, 1 a second | Hold: the indicator at 300°/s. Let go inside an attack's arc, it dodges it as Evade does, for 1 bar; anywhere else it just stops, for nothing. (Cut off by a switch or an empty bar, it doesn't dodge.) |
| **Disrupt** | 1 | For casts: a blow of 2 (4 on a crit) that always counts for 8 toward a cast's threshold, whatever makes blows stronger. One stops any cast fought now but Meteor (two). |
| **Cadence** | 1 | A blow that doubles for each zone struck in a row, going round: 2, 4, 8, 16 (+4 on a crit), then over again. A miss, a zone skipped or gone by, and a switch of stance start it over. Marks on its slot show how far it is. |
| **Pin** | 2 | Magic (8s, 4). If it's what staggers the enemy, the Stagger lasts 3s longer: worth keeping for the last Technique. |
| **Ward** | 2 | Magic (5s) that isn't fired: it goes up by itself as it's cast. The next hit that would get through does nothing, enemy Magic included (no Technique lost). A blow Block stops whole leaves it up. One at a time; its slot shows it's up; lost on a switch of stance, or with the HP bar. |
| **Absorb** | 0, 1 a second held | A weaker Block: 3 off every blow, and 1 bar back for each that lands. HP for ATB, best against many small blows. |
| **Quake** | 3 | Magic (12s, 4) that breaks everything the enemy built at once, wherever it lands: a Stagger from one slot, if nothing spoils the channel. |
| **Comet** | 3 | Magic (10s, 14) that breaks nothing (it still counts toward a cast it lands on). Held ready for a Stagger, it does 42. |
| **Decoy** | 1 | A Technique (3s): enemy Magic takes it before any other, however new it is. It also draws out the Magic enemies only cast at a player with a Technique up. |
| **Keen Edge** | 3 | A Technique (5s): every crit band 3 times as wide (3° → 9°), the zones' and those of enemy hits (crit evades). |
| **Thorns** | 2 | A Technique (5s): every hit that lands on the player, blocked or warded too, does 2 back. It can win the HP bar, but not with the hit that takes the player down. |
| **Conduit** | 1 | A blow of 2 (4 on a crit) that, if it lands, takes 2s off everything channelling. |
| **Crack** | 2 | A blow of 4 (8). On a crit it breaks one thing the enemy built, what's there or else the nearest: the only blow that breaks what only Magic could. |
| **Burnout** | 1 | A blow of 6 (9) for each of the player's Techniques up (a Buff's share still counts); all of them are used up, even on a miss. With none up, it can't be pressed. |
| **Poison** | 2 | A Technique (5s): the enemy loses 1 HP every 3s, no more in a Stagger. It can win the HP bar. |
| **Shatter** | 2 | Magic (8s, 4). If it breaks anything the enemy built, the player's next attack does double, from any stance, hit or miss. |
| **Overload** | 2 | A Technique (5s) for one attack: the next does 2.5 times its damage, and uses it up, **a miss too**. Magic doesn't use it. It multiplies with Shatter. |
| **Grit** | 0, 1 a second held | Damage that reaches the player while it's held is held back, added together (grey at the end of the HP bar). **Their next attack cancels as much as it deals, and they take the rest**; a miss cancels nothing. Hurt before then, not holding it, they take it all. |
| **Cleave** | 2 when let go, 1 a second held | A timed stroke: press on one zone, let go on the next round the ring. Both timed, 12 (16 on a crit) where it's let go; one end off, or any other two zones, 3; both off, a miss. It can be held round the ring to wait for a crit, but the drain makes a lap dear. |
| **Cut Through** | 1 | A timed stroke through an enemy hit's arc (not a cast's): press as the indicator comes in, let go as it leaves, each within 8° of the edge. The hit is dodged and the enemy takes 6. Mistimed, it's a miss. |
| **Sever** | 2 | Magic (10s, 4), fired by holding: it breaks what's where the indicator was as the slot went down, and as it's let go, those two alone. With one end on nothing, it breaks one. |
| **Punish** | 2 | A Technique (5s): attacks do 1.75 times their damage while an enemy attack is announced or a hit of one is still to land. Not in a Stagger: nothing is coming then. |
| **Spellcutter** | 1 | A blow of 4 (8 on a crit) that does 6 more on an enemy cast's arc. Toward the cast's threshold it counts as the plain blow: Disrupt stops casts, this profits from them. |
| **Foresight** | 1 | Evade that opens a zone: dodging, the next zone the indicator comes to (the one it's in, if it's still in its first half) is open, and an attack there does double. Spent by that attack, gone once the indicator is past; attacks elsewhere leave it. |
| **Kindle** | 2 | Magic (10s, 4). While it channels, attacks do 1.5 times their damage. Once cast it's plain Magic, so holding it ready gains nothing. |
| **Untouchable** | 2 | A Technique (5s): every hit dodged (Evade, Foresight, a sprint's dodge, Cut Through) does 4 to the enemy. It can win the HP bar. |
| **Flicker** | 1 | A blow of 2 (4 on a crit). On a zone, the indicator slows to 60°/s until it's past it, and every more tap of it there is free: a zone takes 0.14s to cross at full speed, no time for a second tap. |
| **Weave** | 1 | Evade that, dodging, slows the indicator to 60°/s until it's out of that hit's arc; every more tap of it in the arc is free and does 2. Another hit there is dodged (and paid for) first. |
| **Twin Fangs** | 2 | Magic (12s, 2) fired twice, a tap each, breaking what's where each lands. Marks on its slot show the shots left; the second is as fragile as the first until it's fired. |
| **Bleed** | 2 | A Technique (5s): every attack that lands, and every cut of Weave's, does 2 more, not multiplied by anything (a Stagger neither). Grit counts it. |
| **Soft Spot** | 2 | A Technique (5s): attacks on the zone the last one landed on do 50% more for each time round it's been struck, up to 150%. An attack landing on another zone starts over there; a miss doesn't. Several in one pass (Flicker) count as one. Marks on its slot show how far it is. |
| **Retort** | 1 | A blow as hard as the last blow the player blocked was before Block (4 more on a crit): 6 after Grip Jab, 12 after Longsword Cut. Used up hit or miss, and kept through a switch of stance; 2 with none. Its slot glows while it has one. |
| **Anchor** | 0, 1 a second held | A stronger Block, 10 off every blow, but the indicator stops where it was as the slot went down, until it's let go. Stopped on a zone, the next attack is aimed. |
| **Stonework** | 1 | Magic (14s, 4). Each blow blocked while it channels, whatever gets through, brings it 4s closer. |
| **Shield Bash** | 2 | A Technique (5s): letting go of a block (or its running out, or a switch of stance) strikes where the indicator is, 4 for each blow that block met. An attack like any other. Nothing if it met none, or there's nothing there to hit (it isn't a miss). |

- **Free taps** (Flicker's, Weave's) need nothing held: Anchor would keep them coming for good.
- **A hit being cut waits for the stroke to finish** (a moment), so even one the indicator only just reaches (Grip Jab) can be cut.
- **Cut Through's damage isn't an attack's:** Buff adds to it, but Shatter, Overload and Punish don't, and it settles nothing for Grit.
- **What makes attacks stronger now** (Shatter, Overload, Punish while the enemy attacks, Kindle channelling, a zone Foresight opened, a Blood Debt stance exhausted) edges every attack's slot in gold, in every stance.
- **Grit, in detail:** damage dealt is the final number (plate, Stagger and all). Magic, evades and hits blocked whole leave what's held alone, and so does a switch of stance. The player's casts only feel what's taken in the end. Enemy Magic still takes a Technique through it. Emptying the enemy's HP bar clears it; fleeing takes it, down to 1 HP at most.

**Every action has an upgrade** (`UPGRADES`; its ID is the action's with a `+`, its name too), at the same cost:

| Upgraded | What changes |
|---|---|
| **Attack+** | 6 damage, 12 on a crit |
| **Evade+** | Gives back a quarter bar when it dodges |
| **Block+** | 9 off every blow |
| **Magic+** | Channels in 6s |
| **Buff+** | ×1.5 damage (doesn't stack with Buff) |
| **Haste+** | ×1.75 refill (doesn't stack with Haste) |
| **Deathblow+** | 28 |
| **Charge+** | Up to 20 (+4 on a crit) |
| **Sprint+**, **Grit+** | Drains half a bar a second |
| **Shatter+** | Channels in 6s |
| **Overload+** | 3 times the damage |
| **Cleave+** | 16 (22 on a crit), 4 when weak |
| **Cut Through+** | 10 back |
| **Sever+** | Channels in 8s |
| **Punish+** | Twice the damage |
| **Spellcutter+** | 6 (12), 9 more on a cast |
| **Foresight+** | Three times the damage on the open zone |
| **Kindle+** | 1.75 times the damage |
| **Untouchable+** | 6 a hit |
| **Flicker+** | 3 (6 on a crit) |
| **Weave+** | 3 a cut |
| **Twin Fangs+** | Channels in 10s |
| **Bleed+** | 3 more |
| **Retort+** | Half as hard again as the blow blocked; 3 with none |
| **Anchor+** | 14 off |
| **Stonework+** | 6s closer a blow |
| **Shield Bash+** | 6 a blow |
| **Soft Spot+** | 75% more each time, up to 225% |

**The starting kit** (`OPENING_LOADOUT`): three plain stances, two actions each. **1:** Attack, Block. **2:** Magic, Evade. **3:** Buff, Evade. What repeats sits in the same slot each time: Evade bottom right, Block bottom left. The rest is empty, to fill with what a week deals, each for good. A test fight (`TEST_LOADOUT`) has the same, its empty slots filled with the newest actions.

## Casts

**Both sides cast, and both sides' casts are fragile.**

- **The player's:** Magic and Techniques are channelled in their slot (the slot fills with its color, the bar's edge turns violet), as many at once as the stance has slots for; switching stance loses them all. They pay their bars as they start (overspending exhausts the stance, the cast going on); the stance's other slots stay free. **All damage that gets through to the player counts toward every cast under way** (channelling, or Magic cast and waiting); at its threshold (`PLAYER.castThreshold`, 12: one Longsword Cut) the cast **fizzles**, its bars gone. Evading keeps a cast clean, and so does blocking a light blow; a blocked big one still counts for what spills over: **defense is what lets casting happen.**
- **The enemy's:** every cast takes **at least two turns of the indicator** to land (`CAST_LOOPS`, checked at Boot: 4.5s at its plain speed; the mage's 5.7s, two turns even through all her wells). A cast is drawn violet, with no crit zone, and can't be evaded, only blocked or interrupted. **Blows on its arc count toward its threshold** (its own `threshold`, else 12; the knight's sigils 8: two Attacks, one crit), and reaching it **interrupts it**. Each blow lands as well, on the zone under it, or plain where it came down off every zone. A **ward** covers part of a cast's arc (see the enemy's effects).
- **The enemy's Magic** is a cast that hurts: when any of it gets through it **disables the player's Decoy if it's up, else their oldest Technique** (blocked whole, it doesn't). Blocking takes its flat amount off, as off any blow; interrupting stops it. Enemies cast it only while the player has a Technique up (`when: { playerTechniques: true }`).
- **Player Techniques** show on their slot while up (dark, a green edge), and can't be cast again until enemy Magic takes them. They carry across HP bars.

## Stagger

**Break every Technique the enemy has built and it staggers** (`STAGGER` in `data/battle.ts`: 5s, ×3 damage, ×4 from stance 3; an enemy's own `staggerMs`):

- It stops: nothing announced, its hits taken off the ring. The announcement says **Staggered**.
- **Every blow and Magic does triple** while it lasts: most of the player's damage is meant to land here.
- When it's over, **it builds all its Techniques again at once** (each effect's `start`: the knight's plates) and acts after its opening wait. It's the same list every time, the HP bar's own (a new HP bar can add to it).
- **An enemy with nothing built can't be staggered.** Between Staggers it can recast what was broken (the knight's Replate), so a stripped enemy decays back.
- The old crit-evade "stagger" on a draw is now **daze** (`dazeMs`): it puts off the enemy's next action.

## The screen

The stage and the text are the world; the battle's UI is laid over it (`design.md`, "Presentation"):

- **Top of the stage:** the enemy's name and health (`BattleStage`), its attack (or Staggered) announced under them. Flee (if the fight allows it) at the top left.
- **The stage:** the enemy and the ring, through each HP bar; hidden while the enemy talks.
- **The controls** along the bottom: **the active stance's ATB bar** across the whole width (its number on it, edged violet while channelling, red when exhausted), the other two behind it, dim, their bottoms showing at the left and right (the ones a swipe either way goes to), and **the active stance's four slots**, two by two, under them, each with its action's name and cost. **Each stance has a color** (amber, pink, teal: its bar, its costs, the panel behind its slots), **and each kind of action** (attacks red, defense blue, Magic violet, Techniques green: its slot). A cast is hollow until it's cast, fills as it channels, and Magic that's ready is lit solid and pulses; a slot that can't be used is dimmed. The run's HUD under them.
- **The message box** only for words: the enemy's talk between HP bars, the fight's end and the way on, the menu (only once the fight is over). It sits over the controls, which dim under it.
- **Touch only:** no keyboard.

## Between HP bars

1. **The enemy talks:** its story's knot for the HP bar coming (`EnemyDef.story`, `battle-<enemy>.ink`, knots `round_2`, `round_3`…) plays in the message box, and the player may answer. An enemy dressed as someone else plays `battle-rounds` instead.
2. **It shows the technique it added:** the name types out at the top, it strikes its pose with the pick's sound and a burst (`REVEAL` in `battleLook.ts`). A character with a rig has no pose: they stay as they are. **A technique it drops isn't shown.**
3. **The next HP bar starts by itself:** every stance at 3 bars, the player's HP and Techniques as they were.

**The player has 100 HP** (a duel week starts them at 80), carried across every HP bar.

## The enemy

- **An enemy opens with its own techniques** (`EnemyDef.techniques`, IDs in `ENEMY_TECHNIQUES`), and fields everything it owns, every HP bar.
- **Its behaviour** (`EnemyDef.behavior`, in its own file) says how it fights:
  - **Its strings** (`strings`): everything it does comes in a string, moves always in the same order (plain attacks, and its actives by `use`: a technique's ID, or a kind). Once it has rested it picks one at random by `weight` (1 if left out) among those allowed. It can do the same one again. An active it owns that no string uses is a string of its own; a string whose active it doesn't own is left out, so an added technique can bring its string.
    - **A string is allowed** while its `when` holds (its HP below or above a share, the player holding a slot, the player's HP below a share, something Magic broke to put back, fewer than so many zones plated, the player having a Technique up), once it has done `waits` full strings since that began, and with `apart` other strings since its last. All counted in strings, not seconds.
    - **Checked only as it picks**, never partway: it finishes a string before it reacts to anything.
  - **Its pacing** (`pacing`): `gapMs` between a string's moves, `restMs` after each string. It first acts after `openingMs` (at once when it ambushes the player).
  - **Aim** (`aim`, or an attack's own), worked out as its arcs appear (after the announcement): `random`, `indicator` (where it is then), `away` (the far side of the ring), `last` (the zone the player last struck). Hits' offsets are from there, clockwise, the way the indicator runs.
  - **Between HP bars** (`picks`): a set HP bar (`rounds`) can **add** a technique (shown), **drop** one (not shown) and add others without showing them (`also`); otherwise it adds one from its `pool` (every technique if left out), never one it has, at random by `weights`.
- **Actives** are in its strings: a **signature attack**, a **heal** (an attack whose hits heal it if they land unanswered), a **stance**, a **rest**.
- **Passives** are always on: **thorns**, **armor**, **plate**, **haste**, **momentum**, **narrow**, **hone**, **echo**, **well**, **ward**, **curse**, **hex**.

What the effects do. **What the enemy builds on the ring is its Techniques** (plate, thorns, armor, wells, sigils: effects with a `built` hook): Magic breaks them, and breaking the last one staggers it (see **Stagger**). The rest (hones, echo, haste, ward, momentum…) are always on and can't be broken.
- **Thorns:** stretches of the ring placed each HP bar (`bands`, each `width` wide), at random spots that never overlap (`placeBands`: the ring split into equal sectors from a random start, one stretch in each, at least 15° apart), drawn as green spiked bands. Holding a slot (blocking, charging, sprinting) with the indicator over them hurts, every second; elsewhere they do nothing. **Magic inside one takes that stretch off**, and a **replating** cast (the thief's Restring) lays one again, somewhere clear of the rest.
- **Armor:** stretches of the ring placed each HP bar, apart like thorns; a blow that comes down inside one does its reduction less. Magic inside one takes it off. No enemy technique has it now.
- **Plate:** some of the enemy's own zones, one set of them at random as each HP bar starts (`sets`, by zone), drawn as armor. A light blow there (under `heavyFrom`) does `takes` of its damage (rounded); a heavy one goes through whole; open zones take everything. Plate meets a blow before armor. **It's built, so it breaks:** the player's Magic takes it off the zone it lands on, and a **replating** cast (`replate`) puts it back. Each plated zone counts as one of the enemy's Techniques for **Stagger**.
- **Replate** (on an attack, `replate`): its hits do no damage; each that lands uninterrupted plates one of the enemy's open zones, at random, up to as many as its set holds (`when: { plateOpen: true }` waits for one to be down). It puts back a stretch of thorns, or a well, the same way. The knight's Replate, the thief's Restring.
- **Hone:** the enemy's own plain attacks, by name, from the HP bar it's added: new hits in place of an attack's (one cut made two), or a change to every hit (place, width, wind-up, damage). A scripted upgrade.
- **Echo:** the attacks it names (`attacks`) come again from the enemy's shadow, after them: the whole attack played over `delayMs` after its last blow, at a share of each hit's damage (`share`, rounded, at least 1), drawn dark, and turned round the ring (the indicator's way) by as far as the indicator runs in that time (`indicatorSpeed`) less `leadMs`, so the indicator, following on from each blow, gets to its shadow `leadMs` before it lands, clear of the attack: answered in turn. One hit becomes a pattern of two. It echoes the attack as honed, so it comes after hone in the loadout.
- **Well:** stretches of the ring placed each HP bar, apart like thorns, drawn as teal bands. While the indicator is inside one it runs at a share of its speed (`multiplier`), whatever that speed is (a sprint, a charge, a Flurry). **Magic inside one takes it off**, until she reweaves it or a Stagger ends.
- **Ward:** every cast of the enemy's is warded over a share of its arc (`share`), the part the indicator gets to first (its start, clockwise; `wardArc` in `ring.ts`), drawn as a pale shell. A blow there **breaks the ward** and lands (on the zone under it, or plain where it came down, as an interrupting blow does), but the cast goes on; once it's broken, any blow in the arc interrupts it. A blow on the open part interrupts it at once. Magic is a blow here: one layer at a time.
- **Curse:** on the player from the start of the HP bar, its **sigil** on the ring at a random spot (`width`), at least 15° clear of whatever was laid before it, drawn in the curse's color on a track just outside the ring, a diamond mark outside its middle. It's built, like plate: **Magic on the sigil lifts it**, a replating hit puts it back somewhere new, and all of them lifted staggers the enemy. Shown on the HUD, not in words. The curses: **leaden**, every ATB bar refills at `refill` of its speed (the bars greyed); **jinx**, Block takes off `blockTakes` of its reduction (Block's slot hatched); **muddle**, casts take `channel` times as long while it's up (the casts' slots hatched; lifted partway, the rest of a cast goes at its usual speed).
- **Hex:** the enemy's Magic, when any of it gets through, also puts back something Magic broke, as a replating hit does.
- **Narrow:** every hit of the enemy's is narrower on the ring (its crit zone no wider than it), so answers have less room. Guards don't care where a blow is, so they're untouched.
- **Momentum:** every blow of the enemy's that isn't answered is a stack (up to 3), each making its wind-ups, gaps and rests 10% quicker; cancelling or answering one of its attacks takes them all.
- **Haste:** wind-ups, gaps and rests quicker.
- **Cast** (on an attack, `cast`, or on one hit of a pattern): magic, drawn violet, with no crit zone. It can't be evaded; Block takes its flat amount off, as off any blow. **Blows inside its arc before it lands count toward its threshold** (`HitDef.threshold`, else `PLAYER.castThreshold`, 12), and reaching it **interrupts it** (any blow: Attack, a charge let go, Deathblow; and Magic), **and every blow always lands:** on the zone under it as usual (a crit on its crit band), or, off every zone, as a plain blow where it came down (no crit; her stance and armor meet it as on the nearest zone). Interrupting counts as countering it (momentum resets).
- **Super armor** (on an attack): a blow into its arc goes through to the zone under it at half damage.
- **Stance:** announced, then up for 3s: every blow on it is parried and struck back at (one counter at a time). A full charge breaks it. Not a Technique: it's over in seconds, so it doesn't count toward Stagger.
- **Rest:** announced, then without attacking, healing every second up to its most; a blow that lands ends it and flusters the enemy.
- **Draw:** hidden until its last moments; a crit evade **dazes** the enemy (puts off its next action; not Stagger). **Turning cut:** jumps round the ring partway through, untouchable until it does.

### Enemy techniques

| Technique | Kind | Does |
| --- | --- | --- |
| **Trinity Edge** | active | The knight's three answers in one pattern: always in this order: a 12-damage cast 130° ahead, 40° wide, alone for two turns and landing at 5.7s (strike it twice, or block); then, showing 4.5s in (`showsMs`), a 12-damage cut 240° ahead (evade, with time to block after a miss), a 6-damage jab 26° ahead, reached a lap on (block, or a very hard evade), landing 2.15s and 2.45s after that. |
| **Hundred Cuts** | active | Two quick 11-damage cuts, 28° wide, in a run 240° and 270° ahead of the indicator, landing 2.1s and 2.48s after the arcs start out: two evades back to back, with half a second to block after a miss. |
| **Crescent Cleave** | active | A 45-damage blow. |
| **Oathblade** | active | A 36-damage blow with super armor. |
| **Swallow Return** | active | A 27-damage turning cut. |
| **Iai: Severing Draw** | active | A 42-damage draw with a 9° crit zone that dazes 2.5s. |
| **Maul** | active | A 27-damage wide blow. |
| **Vigil** | active | A counter stance (Riposte, 12). |
| **Tea Time** | active | A heal: a slow mark away from the indicator; unless answered, it heals 14 (a guard doesn't stop it). |
| **Razor Wire** | passive | Thorns on two 45° stretches, apart: 36 a second. |
| **Barbed Wire** | passive | Razor Wire on three stretches: the thief's from her second HP bar. |
| **Bristle** | passive | Thorns on two stretches, 40–80° wide: 24 a second. |
| **Half-Plate** | passive | Plate on two zones (any two) as each HP bar starts, and after every Stagger: blows under 10 do half there. Magic breaks it, a zone at a time; break both to stagger her. |
| **Heavy Plate** | passive | Half-Plate on three zones: the knight's from HP bar 2. |
| **Sleight of Hand** | passive | Hone: each of the thief's attacks one blow longer: Hundred Cuts a third cut (300°, on the beat); Needle Jab a second jab further along the indicator's way (207° and 243°, landing 0.225s apart, each reached in its last 0.1s); Smoke Hex a second sigil (220°, 50° wide, 5s). |
| **Shadow Partner** | passive | Echo, Hundred Cuts and Needle Jab only (not Smoke Hex): the attack again 0.9s after its last blow, at half damage, turned so the indicator, following on, gets to each shadow 0.2s before it lands. |
| **Sharpened** | passive | Hone: Grip Jab lands in 0.75s (0.975s), 114° ahead (150°); Longsword Cut becomes two 12-damage cuts on a 0.45s beat, each placed like the baseline (over half a second to block after a missed evade); Sigil Flare 30° wide (40°). |
| **Meteor** | active | The mage's: a 30-damage cast, 50° wide, 120° ahead of the indicator, landing in 5.7s, threshold 16 (four Attacks, or two Disrupts). |
| **Gravity Well** | passive | Wells on two 40° stretches, apart: the indicator at half speed in them. Magic takes one off. |
| **Twincast** | passive | Hone: the mage's Arcane Bolt twice, at 110° and 210°, 0.75s apart. |
| **Gravity Field** | passive | Gravity Well on three stretches, 30° each: the mage's from her second HP bar. |
| **Arcane Ward** | passive | Ward: every cast warded over the first three quarters of its arc. |
| **Hexed Touch** | passive | Hex: the witch's Evil Eye getting through puts a curse back too. |
| **Leaden** | passive | Curse: ATB refills at 70% while its sigil is up. |
| **Muddle** | passive | Curse: casts take 50% longer while its sigil is up. |
| **Jinx** | passive | Curse: Block takes off 3, not 6, while its sigil is up. |
| **Momentum** | passive | Momentum, up to 3 stacks. |
| **Razor Edge** | passive | Narrow: every hit 40% narrower. |
| **Quickstep** | passive | Haste: everything 15% quicker. |

### The knight, the thief, the mage and the witch (the stances proof of concept)

**Only the knight, the thief, the mage, the witch and Rena are fought for now** (`ENEMIES`, the Battle list); every duel-week fight is the knight's. Rena isn't reworked for stances yet: she's there for her rig and the effects tried on it, with her old moves. The beast was built for the action button, some attacks only blockable, so it's set aside in `SHELVED_ENEMIES` with its techniques, to be reworked. Its data and tests stay; Boot doesn't check it.

| Enemy | HP | Pacing | Strings and moves | Opens with | Between HP bars |
| --- | --- | --- | --- | --- | --- |
| **Knight** | 50 | 0.1–0.25s between moves; rests 4.5–5.5s; first acts at 1.5–2.5s | **Weight 1:** jab, jab, cut; cut, jab, cut; jab, cut, jab. **2:** jab, cut, Sigil Flare, while the player has a Technique up. **3:** Trinity Edge alone, at least 2 others apart. **4:** Replate, jab, cut, once a plate has been down for 1 full string. Grip Jab (6, 14° wide, 0.975s, 150° ahead of the indicator: reached in its last 0.08s), Longsword Cut (the baseline: 12, 28° wide, 2s, 214° ahead: the indicator is in it 1.25–1.43s in), Sigil Flare (her Magic: a 12-damage cast, 40° wide, 130° ahead, 4.5s, threshold 8), Replate (a cast, no damage, 60° wide, 4.5s, threshold 4) | Half-Plate (two zones) | set: Sharpened, and Heavy Plate (three zones) for Half-Plate, for HP bar 2; Trinity Edge for HP bar 3 |
| **Thief** | 50 | 0.4–0.7s between moves; rests 4.5–5.5s; first acts at 4–5s | **Weight 1:** jab, cuts; cuts, jab; jab, jab, cuts. **2:** jab, Smoke Hex, while the player has a Technique up. **4:** Restring, cuts, once wire has been down for 1 full string. Hundred Cuts, Needle Jab (6, 16° wide, 0.975s, 148° ahead: reached in its last 0.1s), Smoke Hex (her Magic: a 10-damage cast, 50° wide, 4.5s, 140° ahead, threshold 8), Restring (a cast, no damage, 60° wide, 4.5s, threshold 4) | Hundred Cuts, Razor Wire (two stretches) | set: Sleight of Hand, and Barbed Wire (three stretches) for Razor Wire, for HP bar 2; Shadow Partner for Sleight of Hand for HP bar 3 |
| **Mage** | 50 | 0.4–0.7s between moves; rests 4.5–5.5s; first acts at 2.5–3.5s | **Weight 1:** needle, bolt; bolt, needle; needle, needle, bolt. **2:** bolt, bolt, while the player has a Technique up. **3:** Meteor alone, never first, at least 2 others apart. **4:** Reweave, bolt, once a well has been down for 1 full string. Meteor, Arcane Bolt (a 10-damage cast, 40° wide, 5.7s, 110° ahead, threshold 4), Frost Needle (6, 16° wide, 0.975s, 148° ahead: reached in its last 0.1s), Reweave (a cast, no damage, 60° wide, 5.7s, threshold 4) | Meteor, Gravity Well (two wells) | set: Twincast, and Gravity Field (three wells) for Gravity Well, for HP bar 2; Arcane Ward for Twincast for HP bar 3 |
| **Witch** | 50 | 0.4–0.7s between moves; rests 4.5–5.5s; first acts at 2–3s | **Weight 1:** pinprick, wisp; wisp, pinprick; pinprick, pinprick, wisp. **2:** pinprick, Evil Eye, while the player has a Technique up. **4:** Rehex, wisp, once a curse has been down for 1 full string. Pinprick (5, 16° wide, 0.9s, 136° ahead: reached in its last 0.1s), Wisp (10, 20° wide, 1.6s, 90° ahead: one early pass, then about 1s to block), Evil Eye (her Magic: a 10-damage cast, 40° wide, 4.5s, 130° ahead, threshold 8), Rehex (a cast, no damage, 60° wide, 4.5s, threshold 4) | Leaden, Jinx | set: Muddle (a third curse) for HP bar 2; Hexed Touch for HP bar 3 |

**The knight is the baseline, the shoto:** a jack of all trades, there to test whether stances, casts and Stagger are fun. **Each of her attacks is a check of one answer:** Grip Jab, weak, quick and narrow, is a very hard evade or a cheap block; **Longsword Cut is the baseline attack**, placed so the indicator is through it over half a second before it lands: evade it, and block if that misses; **Sigil Flare** is her Magic, stopped by striking it (two Attacks); blocked, half still lands, and takes the player's oldest Technique; **Replate** puts back a plate Magic broke, struck once to stop it. **Her plates are her Techniques:** two in her first HP bar (Half-Plate), three from her second (Heavy Plate), broken one at a time by Magic; all broken, she staggers, and gets them all back after. Her HP bars are scripted: **Sharpened** for the second (the jab sooner, the cut twice, the sigil narrower), **Trinity Edge** for the third (strike, evade and block in one pattern). She does a string, then a long pause, which is where Attack and channelling fit.

**The thief tests the player's ATB.** Every attack of hers is several blows, so evading them all empties a stance; **blocking is the cheap answer, and her wire punishes it** (about 10 HP a pass over a stretch while a slot is held). Breaking the wire with Magic makes blocking safe, and breaking all of it staggers her. Sleight of Hand and Shadow Partner are never up together: six blows of Hundred Cuts would cost a whole stance to evade.

**The mage tests interrupting.** Nearly every string has a cast, which can't be evaded: strike it in time, or block and lose a Technique to what gets through. Her wells slow the indicator on the way, and breaking all of them staggers her. **Magic is all she has, so she casts even when the player has no Technique up** (the others wait for one). Wherever the wells lie, there's time to strike a bolt, and the indicator comes round to Meteor twice (`mage.test.ts`): keep that true when tuning.

**The witch tests playing while weakened.** Her curses are her Techniques, on the player from the start, so Magic has one job: lifting a curse frees the player of it *and* brings her Stagger closer, and the choice is which goes first. They used to be put on by her hits, which made Magic both a cure and a weapon at 8s a cast.

The main menu's **Battle** lists every enemy in `ENEMIES`, with its HP bars and HP. `?scene=Battle&enemy=knight` in dev, where the shelved ones can be fought too, as they are (not reworked, nor checked at Boot): `&enemy=beast`.

## Inputs (`BattleData`)

- **HP, max HP, the loadout, HP bars:** a duel week's run (`hp`, `maxHp`, `stances`, `named`, `injuries`, `rounds`). Without `stances`, `TEST_LOADOUT`.
- **`place`:** fights where `#place` would show it (`data/places.ts`). **`dressAs`:** the enemy fights as one of the cast.
- **`ambush: 'you'`:** nothing for now.
- **`ambush: 'them'`:** in the first HP bar, the enemy attacks from the first moment.
- **`fleeable`:** a small Flee button, during HP bars.
- **`returnTo`:** the scene the fight goes back to, handed a `{ fight: FightOutcome }`.

## How it's built

**One shape for every player action:** an `ActionDef` (`model/battle/types.ts`): a name, a description, `atb` (and `atbPerSecond` for holds), and a `use`: `tap` (a blow, Cadence, Burnout, or evade), `hold` (block, charge, sprint), `ready` (a blow readied first, with its indicator speed), `magic` (a channel and its damage) or `technique` (a channel and its effect; `damage` multiplies the player's blows). A `PlacedAction` is one in a stance's slot. Casts can set their own `threshold`.

**Enemy techniques** are `EnemyTechniqueDef`s, active or passive by their effect (`isActiveEffect`), data by ID. What they build on the ring has a `built` hook (how many of its arcs are up), which Stagger counts.

**Where things are:**
- **`data/battle.ts`**: `PLAYER` (health, indicator speed, `attackCritWidth`, `atb`, `exhaustedTakes`, `block`, `castThreshold`), `STAGGER`, `ZONES`, `STANCES` (the named stances), `INJURIES`, `ACTIONS` (upgraded ones too), `OPENING_LOADOUT`, `TEST_LOADOUT`, `MATCH_CONTENT` and `HIT_STOP_MS`.
- **`data/enemies/`**: one file each (an `EnemyDef` with its `behavior`), `ENEMY_TECHNIQUES` (`techniques.ts`), and `ENEMIES` (fought), `SHELVED_ENEMIES` and `DRESSED_ROUND_STORY` (`index.ts`).
- **`data/battleLook.ts`** how it looks and sounds; **`data/battleText.ts`** every word on screen (`BATTLE_TEXT`).
- **`model/battle/`**, plain modules tested in `tst/model/battle/`:
  - `ring`: angles and arcs. `zones`: the zones, and which one a blow finds. `reach`: how long the indicator has to get into an attack's arcs.
  - `atb`: a stance's bar (`Atb`: paying, draining, exhaustion). `random`: the rules' random picks.
  - `match`: the fight (`Match`): the loadout made whole, the enemy's adds and drops between HP bars, starting and ending them, carrying HP and Techniques.
  - `duel`: one HP bar, the player's side (`Duel`): stances, slots (`pressSlot`, `releaseSlot`, `switchStance`), casts, Magic, Stagger. It takes input and time and returns `DuelEvent`s, and says how slots and stances look (`slotView`, `stanceView`).
  - `enemy`: the enemy's side (`Enemy`): its zones, pacing and strings, its techniques' state (running their effects' hooks), its casts' thresholds, Stagger (`stagger`, `built`, rebuilding when it's over), daze. Tested through a duel in `enemy.test.ts`; `duel.test.ts` is the player's side; both share `duelFixtures.ts`.
  - `effects/`: one module per enemy effect: its shape, its hooks (starting, `built`, a blow meeting it, a hit landing, Magic breaking it…), and its Boot check. `index.ts` lists them, with `BLOW_ORDER`.
  - `view`: how the duel looks (`BattleViewModel`: the ring's geometry, the announcement, the ring's look).
- **`scenes/battle/`**, one job each:
  - **`Battle`** (the scene) orchestrates: it starts each HP bar (the first at once), plays the enemy's talk and `BattleStage.reveal` between them, judges where the indicator was at each pointer event, feeds the duel input and time (holding still through hit-stops), hands the duel's events to the stage, and copies state to the store.
  - **`battleStore`** holds state only.
  - **`battleStage`** (`BattleStage`) is the Phaser presentation, dumb: the ring, the fight's light (below), the enemy's shake and pose, FX, sounds and popups.
    - **Opening** (`OPENING`; its beats in `opening.ts`): the stage starts in the `unlit` mood; `eyes`, `technique` (the fight's mood and the backlight), `ring`, `ignite` (the indicator, its light, the `fire` crackle), a held breath (0.9s), then `fight`, everything at once: the indicator moves, the enemy's song hits (`songFromMs` skips the silence it starts with) (`Battle` starts the HP bar and the controls come up, `store.opening`). A tap cuts it short. Once a fight, not every HP bar.
    - **A cutscene first** (`BattleData.cutscene`, `CUTSCENES` in `data/cutscenes.ts`): an ink story plays itself in the box, on the lit stage, before the opening, and taps do nothing until the fight starts. Everything runs on its song's time (`SongClock` in `scenes/common/songClock.ts`), so the opening ends, and the fight starts, on the drop (`dropMs`). It can begin before the song does (`leadMs`). In dev builds a tap or Space pauses it, showing the song's time and the still that's up. The song is the fight's too, and the story's knots replace the enemy's talk between bars and `battle-result`. Its last words can be said in the dark the opening starts with, until the technique lights the stage: end on the rig, unlit, not on a still, or the cut to the fight is harsh. Until the story ends the fight's leaves are hidden, and the enemy's breath is the story's (`#breath`), its eyes too (`#glow`) until the opening lights them. Again (`again`) skips the scene and starts the song at the opening, which a tap then skips to the drop.
    - **The enemy's technique behind it** (`SIGILS` in `data/sigils.ts`, by character; `stage/Sigil.ts`): dark glass the fight's lights fall on, the drawing's lines burning like the eyes (white-hot at the edges, embers inside, a soft bloom), a soft shadow round it so it reads against a bright place, upright, floating behind it, and the source of its backlight (`light`: an FX in its owner's color, Rena's amber `sigil-light`, the thief's light purple `sigil-light-violet`) in place of `RIM_FX`. It shatters while the enemy is staggered, and when it's beaten, and the backlight goes out with it. Its art is made by `scripts/rigs/sigil.py`. Rena has a sword, the thief a thorned cross.
    - **The ring's sigil** (`RING_SIGIL`, `RingSigil`): under everything on the ring, dim. It's the player's power, so it's always gray, never the enemy's color. Zones, hits and the indicator are cut like it (`Ring.stroke`): flat, tapering to points, no outlines. Its art is made by `scripts/rigs/ring.py`.
    - **The enemy's face** (for art that can): a wince when it's hurt (`HURT_FACE_MS`), and its own look when a blow of its has taken some of the player's HP (`LANDED_FACE_MS`; `landed` in `data/rigs/`), not for a blow blocked whole. A wince comes first, and ends the other. Only the thief has the second yet: smug.
    - **Framing:** a close-up (Rena, the thief) stands further back than in stories (`FIGHT_CLOSE_UP`), leaving room around it for FX, its hair just touching its HP bar.
    - **Leaves:** `FIGHT_LEAVES` (`stage/Leaves.ts`): blurred, swaying leaves over the whole stage, the enemy's title and a place's own foreground, under the ring, lit from behind by the fight's lights.
    - **Light:** every fight is in `BATTLE_MOOD`, deep shadow in hard steps, not the place's mood or lights (it keeps the place's art). `RIM_FX` outlines the enemy from the top right, and the indicator's light (`INDICATOR_LIGHT`) is the bright one, in two steps of its own, so a face is three flat tones that turn as it goes round. A blow that lands adds no light: it leaves a flare on the ring where it hit (`HIT_FLARE`: a hard star, held, then shrinking), and no sparks.
    - **Charge:** a fisheye lens (`CHARGE_LENS`) bends the stage round the ring's middle as a charge builds, and springs back when it's let go. It's centred on the ring so angles stay true; off with reduced motion. The controls (React) don't bend.
    - **Impact frames** (`IMPACT`; `impactOf` says which moments): a blow or Magic of the player's of `BIG_BLOW` damage or more, and staggers, put the stage in two flat colors with speed lines from the hit, swapped once. The freeze (`HIT_STOP_MS.big`) is as long as the frame, so nothing moves unseen. It holds the charge's lens until the color is back, and stands in for the moment's own white flash. At most one a second (`apartMs`): it's a full-screen flash. Off with reduced motion.
  - **`BattleView`** (React) is the HUD, dumb too: the stances' bars, the slots, the box, and telling a press from a swipe (`useControls`).

**Clocks:** a hit-stop freezes the duel, so everything drawn from battle time holds still. The hit-stop's end is on `performance.now()`, the clock pointer events use, so a press during one is judged where the ring froze.

```
pointer → Battle (scene) ⇄ Match → Duel + Enemy (rules)
Battle → state each frame (Duel + BattleViewModel) → BattleStore → BattleView (React) · BattleStage (Phaser)
Battle → moments (events) → BattleStage
```
- **`battleValidate.ts`** checks the data at Boot: every action's costs and use, the player's tuning, Stagger, the zones, the loadouts (three stances of four, real actions), the fought enemies (pacing, strings, picks, every attack at the indicator reachable) and enemy techniques.

### Design decisions

- **Stances, not a button** (0.23.0): every action is a slot, Evade and Block too, placed wherever the player wants. Building across three stances is the depth: all defense in one stance means none once its bar is spent.
- **Casts are fragile on both sides** (0.23.0): blows reach a cast's threshold to stop it; for the player, blocked damage counted too, until Block took a flat amount off (0.24.2): now only the spillover does. Spells breaking on any lost HP (0.18.0–0.22.0) gave way to thresholds.
- **Stagger is the payoff for magic** (0.23.0): breaking everything the enemy built leaves it open for double damage; it then builds the same list back, so the fight repeats the climb. Damage outside Stagger is modest on purpose.
- **HP bars, not rounds of preparing** (0.23.0): the anime feel stays (talk, a power-up), but the player's choices are the loadout before the fight. Mana is gone.
- **Crits are mostly luck:** the zones' crit bands are thin.
- **Actions changing the indicator's speed is the point:** each one is its own rhythm.
- **No limbs, four fixed zones** (0.11.0). **No clashes** (0.12.0): blows pass through attacks.
- **Every attack can be evaded** (0.23.0): the ones once only blockable are very hard evades now. Block is the cheap answer to quick, weak blows.
- **Steel answers what the enemy swings; magic breaks what it builds.** Crack is the one exception (0.36.0): it takes a crit. **Magic always hits** (0.20.1): where it lands is a choice of what to break, not a test of aim. Nothing of the player's goes on the ring.
- **Countdowns are on the arcs** (0.14.2). **Enemy attacks with several hits are patterns** (0.14.0).
- **Enemies fight in written strings** (0.27.0), so a player can learn their rhythm, with conditions counted in strings. Before, each move was picked at random (0.11.0), later with waits and cooldowns in seconds (0.25.0): those were only the soonest a move could come, and single moves in any order had no rhythm to learn. Which string comes is still luck, by weight: a strict priority made it certain, but the normal strings never came while a plate was broken and a Technique was up.
- **The enemy's picks are random or set for now**; its adds are shown, its drops aren't. The knight's are set.

- **Basics are meant to be replaced** (0.36.1): Attack, Block, Evade, Magic and Buff are what a week starts with, not what a build ends with. An action found later may simply be better than the basic it stands in for, above all if it's harder to use (Cadence over Attack). Don't hold finds down to keep a basic worth its slot.
- **Actions are designed in themed sets** (0.37.0): an attack, a defence, Magic, a Technique and a stance's passive that suit each other. The first is big attacks: Charge, Grit, Shatter, Overload, Off Balance, and Soft Spot (0.41.0). The second is timed strokes, pressed on one spot and let go on another: Cleave, Cut Through, Sever, Punish, Poise. The third is answering well, going from one action to the next: Spellcutter, Foresight, Kindle, Untouchable, Spirit Blade. The fourth is frenzy, many light hits and ATB to burn: Flicker, Weave, Twin Fangs, Bleed, Blood Debt. The fifth is the wall, blocking to attack: Retort, Anchor, Stonework, Shield Bash, Steady Arm. **A relic's passive is mild, a stance's medium, a Technique big.** The six named stances before Off Balance were placeholders.
- **Stances are played, not danced between** (0.24.0): switching loses the casts under way, and each stance has a job.
- **Block takes a flat amount off** (0.24.0): it answers jabs whole, big attacks only in part, so those are worth evading.

### Details settled while building

- A finger on a slot is a press or a swipe: it's a press once it lifts or stays put 0.08s (0.2s if it has drifted), a swipe once it has gone 72px, clearly sideways. The press is judged where the indicator was as it went down, and blows due meanwhile wait up to 0.1s (`Duel.awaitingPress`), so the wait never costs an evade.
- Switching stance ends a hold (a charge goes off where the indicator is) and lets a readied Deathblow go, unpaid; Deathblow pays when it strikes.
- Pressing a slot while it channels does nothing; once its Magic is cast, pressing it fires.
- Stagger takes every hit off the ring, enemy casts included.
- A Technique goes up once: while it's up or being cast, no slot holding it can be pressed.
- An enemy's actives that no string uses come before its strings in its order (it matters only to a fixed roll, as in tests).

## Working on it

The rules for changing the battle's code and data. Read them before touching `model/battle/`, `data/battle.ts`, `data/enemies/` or `scenes/battle/`.

- Rules in `model/battle/` (`match` is the fight: the HP bars; `duel` is one HP bar, the player's side, returning events the scene plays; `enemy` is the enemy's side; `zones`, `atb` and `reach` are parts), tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, `EnemyDef` with a `behavior` block: its opening, `pacing`, `strings`, `aim`, and `picks` between HP bars; their techniques in `techniques.ts`, referenced by ID), scene in `scenes/battle/`. **Every player action is an `ActionDef`** with a `use` (tap, hold, ready, magic, technique), placed in a stance's slot. New behaviour goes into those parts, not into special cases in the duel. **Every enemy effect is a module** in `model/battle/effects/`; the duel only tells the enemy what happened. The scene (`Battle`) only orchestrates: the store holds state only, `BattleStage` (Phaser) and `BattleView` (React) read it dumbly, and moments reach the stage as the duel's events. Every word is in `data/battleText.ts`. It doesn't touch game state or saves: the duel week does, with its `FightOutcome`, and owns the loadout (`WeekRun.stances`).
- **An action taken out of the battle is deleted, not stored:** git history keeps it. Pitch new actions for approval before coding them.
- **Every battle change gets a patch:** bump the patch number in `BATTLE_VERSION` (`data/battle.ts`) and add notes to `docs/living/battle-changelog.md`, newest first, under **Added**, **Removed**, **Buff**, **Nerf** and **Changed** (one line each: what, old → new numbers). Changes made and undone in the same session don't get notes.
