# Stances

**Status:** building (first playable built; playtested once, battle 0.23.1)
**Lives now in:** <!-- once shipped: the living docs that hold its rules -->

A new proof of concept for the battle, after Lightning Returns. It has three stances of four actions, each stance with its own ATB bar, and no action button. There are Techniques to cast, Magic to break them, and Attacks to stop casts. Stripping every enemy Technique staggers the enemy. Enemy phases replace rounds, and mana is gone. It replaces the current battle.

## Spec

### Why

- **Rounds were too complicated.** The anime feeling of talking and then powering up worked, but mana, banking and reworking the loadout before each round was a lot of system for that moment. Keep the moment and drop the bookkeeping.
- **Four techniques is too few for builds.** With only 4 slots there's little room to make a build your own. Three stances of four gives 12, and where you put each action becomes a choice.
- **The loop should be mirrored.** Both sides do the same things for the same reasons:
  - Cast Techniques for a long-term advantage.
  - Attack to stop casts (Techniques and Magic) and deal damage.
  - Cast Magic to break Techniques and deal damage.
  - Evade and block to stay alive and keep your own casts going.
- **Magic needs a goal beyond chip damage.** Breaking every enemy Technique staggers the enemy, and Stagger is where the damage is.

### What it is

Numbers are starting points for tuning.

**Words.** An **action** is anything anyone can do. **Attacks** are blows. **Magic** is cast attacks that break Techniques. **Techniques** are persistent casts: buffs, debuffs, statuses. Every enemy effect on the ring (thorns, wells, plate, armor, wards, curses, hones and the rest) becomes a Technique.

**The ring stays.** The indicator, the four hit zones, the arcs and their crit bands all stay. Crits stay too, and may come out later if they do too much.

**Stances.**

- **Three stances, four slots each, one ATB bar each** (3 bars, as now).
- **Swipe to switch:** free and instant. Stances you aren't in refill faster than the active one (×2 to start).
- **There's no action button.** A slot does its action when it's tapped, held, or tapped to start channelling (Magic and Techniques).
- **Every action is assignable,** Evade and Block included, to any slot of any stance. The same action can go in more than one stance. Where things go is the player's call, muscle memory included.
- **Exhausted** (the old locked-out state) is per stance. Spending a stance's bar below 0 locks that stance until it refills to 0. While any stance is exhausted, the player takes double damage.

**Casting.**

- **Tap to start channelling.** It pays its bars then, and **the stance is locked while it channels:** its other slots can't be used, and its bar doesn't refill. Switching to another stance is how you keep fighting. With all three locked, the player can channel 3 things at once and do nothing else.
- **A finished Technique applies at once.** It lasts until enemy Magic disables it, and there's no limit on how many are up. It shows on its slot, not on the ring.
- **Finished Magic waits for you to fire it:** tap it to fire where the indicator is. The stance stays locked, and the spell stays fragile, until it's fired. Magic deals damage and breaks the enemy Technique it lands on. Magic channels take longer than Sunder's 4s did.
- **Thresholds:** each cast, on both sides, has its own damage threshold.
  - **Against the player:** every hit counts toward every cast in progress, blocked damage included. Only evades keep a cast safe: Block saves your HP but not your spell. A broken cast is lost, along with its bars.
  - **Against the enemy:** only hits on a cast's arc count toward that cast.
- **Enemy Magic** can't be evaded or blocked, only interrupted. It hurts, and it disables the player's oldest Technique. An enemy doesn't cast Magic at a player with no Techniques up.
- **Enemies cast 1–2 things at once,** rarely 3, each as a blue arc on the ring.

**Every enemy attack can be evaded.** Attacks that could only be blocked become evadable too, just very hard. A fight may add something like slows.

**Stagger.**

- **Breaking every enemy Technique staggers the enemy.** It stops acting and takes ×2 damage for its Stagger timer (5s by default, set per enemy).
- **When Stagger ends,** the enemy reapplies its fixed list at once: the same list every time, one list per HP bar.
- **Between Staggers,** the enemy recasts Techniques it lost as part of its rotation, so leaving it weakened doesn't last. Damage outside Stagger stays modest, so Stagger is where fights are won.
- **Players can't be staggered.** Their counterpart is exhausted.

**Phases replace rounds.**

- **Enemies have several HP bars.** Emptying one starts the next phase: the enemy talks (its knot, as now), channels its new Techniques, and its moveset changes. The player doesn't change their loadout here. Stagger doesn't carry over.
- **Between HP bars,** the stances reset and the player's Techniques are kept. The player's HP carries over, as now.
- Training has one HP bar, sparring two, and the duel three, the same counts as rounds now.

**The starting kit:**

| Stance | Slots |
| --- | --- |
| 1 | Attack, Evade |
| 2 | Magic, Block, **Buff** |
| 3 | Empty |

**Buff** is a new Technique: +33% damage, with a fairly long cast (about 5s, 2 bars to start).

**Loadouts change between battles,** in a loadout tab in the game menu. Technique rewards add actions to what the player owns.

**The player's actions** (defaults to tune):

| Action | Kind | ATB | Use | What it does |
| --- | --- | --- | --- | --- |
| **Attack** | attack | 1 | tap | A blow, 8 (15 on a crit), as now. |
| **Evade** | defense | 0.5 | tap | As now: inside an enemy hit's arc, it misses. |
| **Block** | defense | 1 a second, 1/24 a point of damage | hold | As now, but blocked damage still counts toward the player's casts. |
| **Magic** | Magic | 1 | tap to channel (6s), tap to fire | 8 straight to HP, past plate. Breaks the enemy Technique it lands on, and counts toward an enemy cast's threshold like a blow. Threshold 12. |
| **Buff** | Technique | 2 | tap to channel (5s) | +33% to the player's damage until disabled. Threshold 12. |
| **Charge** | attack | 1 when let go, 0.5 a second held | hold | As now. The indicator speeds up while held. |
| **Sprint** | attack | 0, 1 a second | hold | As now. The indicator runs at 300°/s while held. |
| **Deathblow** | attack | 2 | tap to ready, tap to strike | Ready, the indicator slows to 80°/s; strike on a crit band, 42, anywhere else a miss. |

- **An action that changes the indicator's speed** does it while it's in use (held, or readied), not "while on the button".
- **Thresholds default to 12** for every cast, the player's and the enemy's: one Longsword Cut, or two Attacks. Each cast can set its own.

**The knight is the baseline** for the proof of concept, 3 HP bars of 50 (defaults to tune):

- **Her Techniques are her plate:** each of her four zones' plate (Half-Plate) is one Technique on the ring. Magic on a zone breaks its plate. With all four broken, she staggers. When Stagger ends, all four come back.
- **Replate** (new): a cast, a blue arc, that plates one broken zone. It's how she recasts between Staggers. Hits on its arc past its threshold stop it.
- **Sigil Flare is her Magic:** it hurts and disables the player's oldest Technique. She only casts it while the player has one up.
- **Grip Jab becomes evadable,** just very hard (placed so the indicator only gets into it at the very end).
- **Sharpened and Trinity Edge are her phases' movesets,** not Techniques: Sharpened from HP bar 2, Trinity Edge added from HP bar 3. Her phase lists are the four plates every time.

### Not in it

- **Mana, banking and preparing before a round:** all removed.
- **A free passive at a phase change:** maybe later.
- **Stance passives** (rewards for stacking one kind of action in a stance): later.
- **Player Techniques on the ring:** they show on their slots.
- **The player being staggered.**
- **Passives in general:** they stay off, as now.
- **Every enemy but the knight:** the thief, the mage, the witch, Rena and the beast are reworked later, once the proof of concept is approved. Until then the knight is the only enemy in Battle's list, and the duel week's fights use her.
- **Flurry and Triple Strike:** removed. They don't fit tap-to-use slots.
- **Keyboard keys:** the game is touch only.
- **Potions:** ignored for now.
- **An enemy with no Techniques** can't be staggered.

### Done when

The first playable version:

- **play:** A fight against the knight, over her three HP bars, plays from start to finish with three stances, swiped between, each slot used by tapping or holding it.
- **play:** Each stance's bar is drawn and drains and refills on its own. Stances you aren't in refill faster. Overspending exhausts only that stance, and the player takes double damage.
- **play:** Channelling locks its stance. Buff applies when it finishes. Magic waits to be fired, and fires where the indicator is.
- **play:** Getting hit, blocked or not, breaks a cast once it passes its threshold. Evading keeps it safe.
- **play:** Attacks on an enemy cast's arc break it once they pass its threshold. Enemy Magic can only be stopped that way, and it disables the player's oldest Technique.
- **play:** Breaking all four of the knight's plates staggers her: she stops, takes more damage, then plates all four again. Between Staggers she casts Replate to get back what she lost.
- **play:** Emptying an HP bar plays the phase change (talk, new Techniques), resets the stances and keeps the player's Techniques.
- **play:** The loadout tab sets the three stances between battles, and a duel-week fight uses them.
- **test:** The rules (stance bars, exhausted, casts and thresholds, oldest-first disable, Stagger and its reapply, phases) are plain modules with tests.
- **test:** Boot checks every enemy's Technique lists and that every attack is evadable (the indicator can reach its arc before it lands).

## Design

How it fits the code. The main review point: written and approved before any code.

### Where it lives

The battle keeps its shape (`docs/living/battle.md`, "Working on it"): rules in `model/battle/`, tuning in `data/battle.ts`, enemies in `data/enemies/`, the scene in `scenes/battle/`.

- **`model/battle/duel.ts`** is rebuilt around stances. A `Duel` holds three stances, each with its own `Atb` and the cast it's channelling (one at a time, since a cast locks its stance). It also holds the active stance, the hold under way (one at a time), a readied Deathblow, and the player's Techniques, oldest first. Its input is `pressSlot(slot, angle)`, `releaseSlot(slot, angle)` and `switchStance(index)`. The action button, commits and uses are gone.
- **Actions are `ActionDef`s** (`types.ts`), each with a `use`:
  - `tap`: Attack and Evade go off as the slot goes down.
  - `hold`: Block, Charge and Sprint run while it's held.
  - `ready`: Deathblow. The first tap readies it and slows the indicator, the second strikes.
  - `magic`: channel, then tap to fire.
  - `technique`: channel, then it applies.

  Basics (`BASICS`: Attack, Evade, Block, Magic, Buff) are always on offer. Finds (`TECHNIQUES`: Charge, Sprint, Deathblow) are owned.
- **Thresholds:**
  - Every enemy cast (`IncomingHit`) counts damage taken on its arc toward its `threshold`, and is interrupted at it. A ward still takes a blow first.
  - Every player cast counts every hit that reaches the player, blocked or not, toward its own threshold.
- **Stagger is the enemy's** (`enemy.ts`):
  - **What counts:** effects that build on the ring report how much they have up (a new `built` hook: plate, thorns, armor, wells).
  - **The trigger:** when Magic takes the last of it down, the duel staggers the enemy. It stops, its announced attack and its hits on the ring are called off, and it takes `STAGGER.takes` damage for `staggerMs`.
  - **When it ends:** its builders lay their arcs again (the effect's `start`, run again).
  - **The old "stagger"** (a crit answer on a draw putting off the next action) is renamed **daze**, so the word means one thing.
- **Enemy Magic** is a cast that does damage, as opposed to a replating one. Landing, it hurts and disables the player's oldest Technique. A new rotation condition, `playerTechniques`, keeps the knight's Sigil Flare for when the player has one up.
- **`match.ts`** loses mana, preparing and passives. A fight is HP bars ("rounds" in code, the same knots and set picks). Between bars it's the enemy's talk and its pick, then the next bar starts on its own. The stances' bars reset, and the player's Techniques carry over in `DuelSetup`.
- **The loadout is three stances of four slots** (`Loadout.stances`), handed to Battle in `BattleData.stances`. A test fight from the main menu uses `TEST_LOADOUT`, which puts Charge, Deathblow and Sprint in stance 3 so they can be played.
- **The screen** (`BattleView`):
  - The four slots of the active stance, in a row, with each slot's look (cost, short, channelling fill, ready, Techniques up, exhausted).
  - Above them, a stance strip: three tabs, each with its own ATB bar. Swiping the strip, or tapping a tab, switches stance.
  - The action button, the picker, the mana pips, the badges and the keyboard go.
- **The duel week:**
  - `WeekRun.stances` is the run's loadout, set in a new **Loadout** tab of the week's menu.
  - Every fight is against the knight for now (`WEEK_CONTENT.enemies`).

### What changes

| Keep | Change | Remove |
|---|---|---|
| The ring, zones, crits, enemy attacks and patterns, every enemy effect module, the enemy's talk between bars and its set picks | The duel (stances, casts, thresholds, Techniques, Stagger), Match (HP bars only), the knight (Replate, Sigil Flare as Magic, an evadable Grip Jab), the controls, the week's loadout | The action button, mana, preparing and its picker, passives in fights, Flurry, Triple Strike, keyboard controls, answers other than Evade (parry, sweep), guards other than Block |

- **Save:** `WeekRun` gains `stances`, so `SAVE_VERSION` goes 18 → 19, with a migration that gives a run in progress the starting kit.
- **Ink:** nothing new. The knight's `round_<n>` knots still play between HP bars.
- **Boot checks:**
  - Every loadout names real actions.
  - Every enemy hit aimed at the indicator can be evaded: the indicator, at its own speed, reaches the arc before it lands.
  - Thresholds are positive.
  - Stagger times are positive.

### Open questions

- **Superseding 005 (dueling combat) and 006 (open guard):** wait until the proof of concept is approved.
- **For the owner to review after the first build** (2026-12-21; each was settled by best judgement, see Decisions):
  - **Stagger is hard to reach.** Against the knight with the starting kit, plain damage (Attacks, interrupting her casts) empties an HP bar before four 6s Magic channels break all four plates, and Replate undoes progress. Levers: a shorter Magic channel (4s?), more HP a bar, a smaller damage share outside Stagger, Replate rarer.
  - **The enemy's random picks** are kept in the code (the knight's are set); only mana and preparing went.
  - **The other enemies are shelved** (`SHELVED_ENEMIES`), not deleted: their data, Boot checks aside, and tests stay for the rework.
  - **Swiping is on the stances' tabs, not the slots,** because taps fire on the press.

## Plan

Thin slices. Each one plays end to end, ends green (`npm run typecheck`, `npm test`, `npm run lint`) and is played in the browser where it shows. The owner commits between slices.

Built in one pass (the owner asked for design and build together):

1. **The proof of concept:** stances, slots, casts with thresholds, enemy Magic, Stagger, HP bars, the knight reworked, the Loadout tab. **Checked by:** `duel.test.ts`, `enemy.test.ts`, `match.test.ts`, the Boot checks' tests, the week's loadout test; played in the browser against the knight (Magic breaking plates, interrupts, HP bars changing over, Stagger shown) and the Loadout tab filled.

Each slice is built in passes: **works** (with its tests), **habitable** (cleaned up, reviewed), **fast** (only if the slice needs it). Once a slice is playable, the owner plays it (Playtests) before the next.

## Playtests

Dated, newest last. The owner plays; `/feature-5-playtest` logs it and iterates.

### 2026-12-21

- **Played:** the first build (battle 0.23.0) against the knight.
- **Notes:**
  - It should feel more like Lightning Returns: you exhaust a stance, then switch to another.
  - ATB regain much slower, the max higher: 6.
  - Casting shouldn't stop you doing anything else in that stance.
  - The knight: a quick round of 3 attacks, then a pause so the player can attack.
  - Slots back to 2×2.
  - The knight's first HP bar has 2 plates, her second 3, and it stays at 3.
  - The player starts with Buff up.
  - (During the fix) Evade costs a full bar too: nothing ever costs less than 1.
- **So** (battle 0.23.1, all the owner's calls, made as asked):
  - **ATB:** 6 bars, one every 6s (was 2.8s), inactive stances twice as fast; every stance starts an HP bar **full** (my call: with a refill this slow, starting empty would leave the opening with almost nothing).
  - **Casting no longer locks its stance:** its other slots work and it keeps refilling.
  - **Knight:** strings of 3 (0.1–0.25s apart), rests 4.5–5.5s; Half-Plate is two zones (any two); from HP bar 2, Heavy Plate (three), added quietly with Sharpened (set picks got `also`); Replate only refills up to her plate count (`plateOpen`).
  - **Slots** 2×2; **Buff** up as every fight starts (`PLAYER.techniques`), on the slot holding it.
  - **Evade** costs 1; costs are whole bars, at least 1, 0 only for a draining hold (Block, Sprint).
  - Seen while checking: with Buff up from the start, Sigil Flare (weight 2, only while you have a Technique) comes in her first string and takes it almost at once.
- **Then, asked directly (battle 0.23.2):** every stance starts an HP bar empty but the first, at 3 bars; the kit is Attack, Evade, Block, Magic in stance 1 and Attack, Evade, Block, Buff in stance 2, stance 3 empty (the test loadout too).

### 2026-12-21 (2)

- **Played:** battle 0.23.2 against the knight.
- **Notes:**
  - Swapping back and forth is the issue: trying to maximize ATB. ATB should limit using one stance and encourage swapping at key moments. Players should play a stance, then switch, not stance dance.
  - Casting: several things at once; switching stances cancels it; damage affects everything being cast.
  - UI: the current ATB bar the full length; the others behind it, left and right, de-emphasized but readable; swiping anywhere on the interaction area switches.
  - Themed stances: a self buffer (Buff, Haste, Block, Evade), a staggerer (Magic, Magic, Evade), an all-rounder to attack with once she's staggered (Attack, Magic, Evade, Block).
  - Lower damage across the board, more incentive to stagger. Block takes flat damage off: all of the jabs, big attacks still hurt.
- **So** (battle 0.24.0), as asked, with these calls made along the way:
  - "Lower damage across the board" is read as the player's: halved. Stagger ×2 → ×3. The knight's thresholds and plates were scaled so the same number of blows does the job.
  - Block takes 6 off and costs only its drain. Haste: 1 bar, 5s, ×1.5, so it fits the opening 3 bars with evades to spare.
  - A Magic waiting to be fired is lost on a switch too.
  - A press goes off on lift or after 0.08s, so swipes can start on a slot.
  - Left alone, to judge next: inactive stances still refill twice as fast (the pull toward dancing).
- **Then, asked directly (battle 0.24.1):** a Technique that's up can't be pressed again (so Buff and Haste don't stack), and fights no longer start with Buff up.
- **Then (battle 0.24.2):** now that Block takes a flat amount off, only what spills over it counts toward breaking the player's casts. This replaces the earlier decision that blocked damage counts whole and only evades protect casts.
- **Then (battle 0.24.3):** enemy Magic can be blocked, by the same rules: only the spillover hurts and counts toward the player's casts. My call: Magic disables a Technique only if some of it gets through.

### 2026-12-21 (3)

- **Played:** battle 0.24.3, the knight.
- **Notes:**
  - Rework round 3: not loving Trinity Edge anymore; rethink it for the new core combat.
  - Longsword is too fast: after a missed evade there should be time to block.
  - Swiping is too sensitive.
  - The knight's moveset is too responsive; she should wait a while before Replate. Enemy Magic should have a higher cooldown.
  - Player Magic should have slower cooldowns.
  - Color coordinate: too hard to tell Magic that's cast from Magic that isn't; each stance its own color.
- **So** (battle 0.25.0):
  - Longsword Cut lands in 2s, over half a second after the indicator leaves it; Sharpened's two cuts too.
  - Moves can wait and cool down (`delayMs`, `cooldownMs`): Sigil Flare 8s after a Technique goes up, Replate 12s after a plate breaks, each at most every 15s.
  - The player's Magic channels 8s (was 6). Read as a longer channel, not a wait after firing.
  - Swipes need 72px, clearly sideways.
  - Colors for stances, kinds of action, and a cast's three states.
  - Round 3: pitched, waiting for the owner; Trinity Edge stays until then.
- **Then (battle 0.25.1):** after several pitches, the owner kept Trinity Edge, reordered: Sigil Flare, Longsword Cut, Grip Jab, every time.
- **Then (battle 0.26.0):** the thief is back, reworked for stances, as pitched and approved: her wire as her Techniques, Restring, Smoke Hex with the knight's limits, steadier cuts, strings of two. The owner kept Shadow Partner as it was (half damage) and turned down Pickpocket (her Magic giving her the Technique it takes). She's in the Battle list; the duel week stays the knight's.
- **Then (battle 0.27.0):** before the mage, the owner reviewed how enemies choose. Picked move by move at random, limits in seconds were only the soonest a move could come. Now enemies fight in authored strings with conditions, counted in strings, and pick by weight among those whose conditions are met. (A strict priority was built first: with a plate broken and a Buff up, the normal strings never came.)
- **Then (battle 0.28.0):** the mage is back, reworked as pitched and approved: a test of interrupting, her wells as her Techniques, Reweave, Twincast in place of Quickcast. She casts even with no Technique up, since Magic is all she has. The third well made all three narrower (30°), so Meteor can always be reached twice.
- **Then (battle 0.29.0):** the witch is back, reworked as pitched and approved: her curses are her Techniques, up from the start, so Magic isn't both cure and weapon. Muddle in place of Sealed (which could lock the player's only Magic), Jinx on Block's reduction, Rehex, and a Hexed Touch that respects Block.
- **Then, asked directly (battle 0.29.1):** every stance starts an HP bar at 3 bars, not just the first.
- **Then, asked directly (battle 0.30.0):** a passive a stance: half-price evades, Magic 33% faster, more Stagger damage (×4, the number chosen while building). Half a bar is the one exception to costs being whole bars.
- **Then, asked directly (battle 0.31.0):** every enemy cast takes at least two turns of the indicator to land. Trinity Edge's cut and jab stay hidden for the sigil's first two turns, to keep its order.

## Decisions

Dated, newest last, never rewritten. What was decided, and why; what was built differently from the doc above.

- **2026-12-21:** Decided while speccing:
  - It replaces the current battle.
  - Three stances.
  - Swiping to switch is free and instant, and stances you aren't in refill faster.
  - Exhausted is per stance, with double damage while any stance is exhausted.
  - Casting locks its stance, and a locked stance doesn't refill.
  - Finished Magic waits to be fired.
- **2026-12-21:** Decided on thresholds and enemy Magic:
  - Every cast has its own threshold.
  - The player's casts count every hit, blocked damage included. Only evades protect them, which is why every attack becomes evadable.
  - The enemy's casts count only hits on their arc.
  - Enemy Magic can only be interrupted. It hurts and disables the oldest Technique, and isn't cast when the player has none.
- **2026-12-21:** Decided on Stagger:
  - It starts when every enemy Technique is broken.
  - It uses a per-enemy timer (5s default) and ×2 damage, and the enemy stops acting.
  - When it ends, the enemy reapplies a fixed list per HP bar.
  - The enemy recasts lost Techniques in its rotation.
  - Damage outside Stagger stays modest. The owner turned down "it reapplies fewer than it started with".
  - Players can't be staggered.
- **2026-12-21:** Decided on crits, phases and loadouts:
  - Crits stay, and Deathblow stays with them.
  - Rounds become HP bars with phase changes.
  - There's no free passive at a phase change for now, and Stagger doesn't carry over.
  - Between HP bars the stances reset and Techniques are kept.
  - Everything the enemy builds has a place on the ring, and the player's Techniques show on their slots.
  - The starting kit is split across stances 1 and 2, with Buff (+33% damage).
  - Loadouts change in a loadout tab between battles.
  - Stance passives are later.

- **2026-12-21:** Second round of answers:
  - Everything the spec's clashes list removes from the battle (the action button, block-only attacks, fragile spells, mana, preparing, random picks) goes.
  - 005 and 006 are superseded only once the proof of concept is approved.
  - The knight is the baseline enemy, and the others are reworked later.
  - An enemy with no Techniques can't be staggered.
  - Flurry and Triple Strike are removed.
  - The game is touch only, so there are no keys.
  - Potions are ignored for now.
  - Curses are moot: they're the witch's, and she's out of the proof of concept.
  - Claude proposes the defaults (the action table, thresholds, the knight's kit).

- **2026-12-21, built (battle 0.23.0):** differences from the design, and calls made without asking:
  - **Swipe on the stances' tabs:** a strip of three tabs above the slots, each its number over its bar; swipe across it or tap a tab. Slots are one row of four.
  - **Evade stays half a bar** (the Boot check allows whole bars or a half); its cost is drawn as a half-width bar.
  - **Switching stance ends a hold** (a charge goes off where the indicator is) **and lets a readied Deathblow go**, unpaid; Deathblow pays when it strikes.
  - **Stagger clears every hit on the ring** and the enemy's announcement. The draw's old "stagger" is now **daze** (`dazeMs`).
  - **Sigil Flare and Trinity Edge's cast are 40° wide** (Sharpened's 30°), so two Attacks fit in the window; **Replate's threshold is 8**, one Attack.
  - **Only the knight is fought:** `ENEMIES` holds her alone; the rest moved to `SHELVED_ENEMIES` (data kept). The duel week's fights all use her.
  - **A reach check at Boot** (`model/battle/reach.ts`): every attack aimed at the indicator, honed or not, can be got to before it lands.
  - **The between-bars flow:** the first HP bar starts at once; between bars the talk and the reveal play, then the next starts by itself. The battle's menu opens only once the fight is over.
  - **The week:** `WeekRun.stances`, `setLoadoutSlot`, the Loadout tab first in the menu; save v19.
- **2026-12-22 (battle 0.31.1):** the player's old passive cards (Iron Skin, Quick Hands, Focus, Second Wind) are deleted, not kept off: relics, Techniques and the stances' passives replace them.
- **2026-12-22 (battle 0.31.2):** enemy techniques' `counters` and the `counter` pick style are deleted too: only shelved Rena used them, and she picks at random now.
- **2026-12-22 (battle 0.32.0):** the starting stances have no passives, and hold two actions each. Passives are on named stances, one picked at a week's start; every action can be found, a copy a slot. The Loadout tab is the Stances tab.
- **2026-12-22 (battle 0.33.0):** every action has an upgrade, and injuries fill a slot and weaken their stance. In a duel week, actions are committed to their slots and stances are owned, three equipped at a time ([004](004-duel-week.md)).
- **2026-12-22 (battle 0.34.0):** new actions, pitched and picked by the owner. Disrupt, Cadence (made to ramp faster), Absorb; Pin and Ward made Magic; Sprint dodges on release. Turned down: Finale (one blow for the whole bar), which Charge covers better, with more risk. Calls made while building: Meteor's threshold 12 → 16, so no single Disrupt stops it; a sprint's dodge costs 1 bar, only if it dodges, or it would replace Evade; Cadence starts over after its fourth blow.
- **2026-12-22 (battle 0.35.0):** the rest of the pitches, answered by the owner. Built: Quake, Comet, Decoy, Keen Edge (3 bars, pitched at 2) and Thorns; Ward goes up by itself. Turned down: Deflect, Backstep, Lull. Spark (a quicker Magic) is questioned: what is it for beside Magic? Enemy Magic still takes the oldest Technique; Decoy is the one exception. Basics stay as likely as any other action in rewards.
- **2026-12-22 (battle 0.36.0):** a second round of pitches, answered by the owner. Built: Conduit (only when it lands), Burnout, Poison, Crack (the one blow that breaks what the enemy built, on a crit). Turned down: Guarded Strike, Spark.
- **2026-12-22 (battle 0.36.1):** the owner's rule: basics can be replaced, so a found action may be plainly better than the basic it stands in for. Cadence stays as it is (hard to do); Poison and Thorns do less.
- **2026-12-25 (battle 0.37.0):** actions are designed by theme now (an attack, a defence, Magic, a Technique, a stance's passive); relics' passives are mild, stances' medium, Techniques big. The first set, big attacks, with the owner: Grit, Shatter (on any break, not only a Stagger), Overload (a miss uses it up, on purpose), Off Balance. No timed effects: they'd be a new feature. Turned down: Brace, Opening, Coil. Calls made while building: a miss loses Shatter's double too; Off Balance counts damage before Stagger's bonus, and only attacks; fleeing takes what Grit holds back, down to 1 HP.
- **2026-12-25 (battle 0.38.0):** a set for each Monster Hunter melee weapon's fantasy, one at a time. The first, the Great Sword's, with the owner: Cleave, Cut Through, Sever (the owner's idea), Punish, Poise. Turned down: True Slash (too like Charge), Sheathed (stance dancing), Hush (too like Pin). Calls made while building: Cleave drains ATB while it's held (it first went off by itself past the next zone; the owner: that took away the timing, and crits); a hit being cut waits for the stroke; Cut Through's damage isn't an attack's.
- **2026-12-25 (battle 0.39.0):** the Long Sword's set, with the owner: Spellcutter, Foresight, Kindle, Untouchable, Spirit Blade (pitched as an attack, the owner made it the stance). Its theme, the owner's: dancing between actions and answering well. Calls made while building: Foresight's zone is the next one ahead; Kindle helps only while it channels, not once it's cast; Spellcutter's bonus doesn't count toward a cast's threshold, or Disrupt would have no use; an evade that misses doesn't break Spirit Blade's streak.
- **2026-12-25 (battle 0.40.0):** Sword & Shield skipped (the owner). The Dual Blades' set, with the owner: Flicker, Weave, Twin Fangs, Bleed, Blood Debt. Turned down: Blind Fury (attacking while exhausted). Calls made while building: Flicker and Weave slow the ring, or there's no time for a second tap; Bleed's damage is never multiplied; Twin Fangs channels longer than Sever.
- **2026-12-25 (battle 0.41.0):** Hunting Horn skipped (the owner). The Hammer's Technique, with the owner: Soft Spot. Turned down: Knockout, Bad Blood, Aftershock, Overpower, Brute Force, Dizzy. Calls made while building: a miss doesn't lose the spot, only landing elsewhere; several hits in one pass count as one.
- **2026-12-25 (battle 0.42.0):** the Lance's set, with the owner: Retort, Anchor, Stonework, Shield Bash, Steady Arm. Calls made while building: Shield Bash needs a blow blocked, or tapping Block would be a free attack; free taps stop while another slot is held, or Anchor would make them endless; letting go of a block off every zone isn't a miss.

## Brain dump

> **Not current.** The brain dump this feature started from, as the owner wrote it, kept for the owner to look back on. The sections above replace it: don't build from it or keep it in step.

* Alright I'm thinking of doing another Proof of Concept for Combat
   * It will take HEAVY inspiration form Final Fantasy XIII Lightning Returns
   * Help evaluate from a Game Design Perspective.
* This is meant to address a few issues I had with previous Combat System
   * I didn't love rounds. I loved the anime feeling of talking and then powering up.
      * However, I didn't like how complicated the system was.
   * Limited amount of Techniques. We only had 4, I wanted there to be a lot more to increase the ability for players to create interesting builds and 4 was very limited.
* There is no longer an action button
   * As a result, Evade and Block are no longer tied to a base kit
   * Instead actions are used upon being tapped, or held or channeled in the case of magic.
* There are now "Stances" (will probably be renamed later)
   * They contain 4 slots each
   * They contain their own ATB Bar
* The base kit is now Attack, Magic (previously sunder), Evade, Block
   * Evade and Block now just being moved to their own Technique slot
   * We will assign all to one stance for now
* Magic Refactor
   * Instead of a single hit,
   * Magic now requires damage thresholds to cancel, player side as well.
   * Cooldowns should take longer to compensate for this as well
   * Enemies and Players can cast multiple spells at the same time
* Refactored Feature - Techniques
   * Casted (and cancelled similarly to Magic)
   * When players cast a spell it might just be a persistent technique (basically a buff, debuff, status effect etc)
   * When players get hit by a magic from an enemy it will disable a Technique, oldest first.
   * All the enemy on Circle effects will now fall under this umbrella of Techniques.
   * Players will be able to hit these Techniques with magic, same as before to destroy them.
* New Feature - Stagger
   * When a player destroys all of an Enemies Techniques, they enter a stagger phase
   * In Stagger Phase, enemies take significantly more damage
   * After the Stagger is over, the enemy reapplies some Techniques instantly
   * should I remove crits or keep as a separate feature
   * after they put back up their wards, so would players try to keep enemies from a stagger state and just in a weakened state?
* All in all it will be interlocking behavior mirrored by enemy and player
   * Casting Techniques to gain long term advantages
   * Attacking to cancel Casting Techniques/Magic and deal damage
   * Casting Magic to cancel casted Techniques and deal damage
   * With players evading/blocking Enemy Attacks
* Players will create builds that contain a variety of Defense, Attack, Magic, and Technique
   * They will need to balance these actions across their Stances
   * For example putting all defense into one Stance means that if you've exhausted the ATB there, you have no defensive actions
   * On the other hand, there will probably be passives or Techniques associated with the Stance it's in that will encourage players to stack Defense (or attack or magic) onto once Stance.
* Rounds are refactored into typical Enemy Phases
   * These are now more just typical mid combat cutscenes and changes to enemy movesets, etc (kind of where we were moving towards). They will still feature dialogue, enemies "channeling" new techniques and then changing their movesets
   * However players will no longer assign techniques in between rounds. Anything related to this, mana, etc is to be completely removed.
   * Perhaps players can get a free passive during this time too to maintain that Anime feeling.
* Typical flow of Battle
   * Players will either cast a couple Techniques to start buffing/debuffing or Magic to disable Enemy Techniques and force them to Stagger
   * At the same time, players will have to
      * Evade strong enemy attacks
      * Block fast, weak ones
      * Attack enemy casting Techniques/Magic

### Follow-up (the owner's answers, 2026-12-21)

* Also I'm thinking casting a spell basically locks that stance, let's give that shot for now. so players can max channel 3 spells. (but they wouldn't be able to do anything

1. let's do a swipe, free and instant, and keeps refilling faster then active
2. per stance, it's locked, take double damage at anytime
3. for now everything gets a place on the ring
4. everything stays including (i've changed my. mind) crits, we can remove those after if they do too much
5. each cast it's own threshold. when player attacking enemy, only the hits on the arc that the player struck gets contributed towards. when enemy attacking player, it's all casts and the cast is lost and ATB is gone. blocked damage DOES count towards it. and we will change all only blockable attacks to now be evadable as well (just really difficult)
6. until it's disabled, no limit, enemy magic hurts and disables
7. per enemy timer, with a default. they stop. and have it be fixed. the enemy is going to start with techniques, so each time they get staggered it's that same technique list over and over
8. enemies will have multiple HP bars, similar to rounds now, that get triggered when HP is fully down. so no stagger carry over. and no free passive for now. maybe we will come back to that
9. have attack and evade  in initial stance. have magic, block and a Technique.. we'll just call it buff and increases dmg by 33% with a decent cast times. yeah you could have dupes of the same action across tances.
10. deathblow will stay given crits are staying. what is the decision needed?
11. later
12. replace it
