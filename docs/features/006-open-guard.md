# Open Guard

**Status:** building
**Lives now in:** <!-- once shipped: the living docs that hold its rules -->

The duel without limbs: an enemy's attacks open hit zones on it, so its biggest blows are also its biggest openings; clashes whittle attacks down; and every technique is paid for from one ATB bar again, by the player and, in their own way, by enemies.

## Spec

### Why

- **Limbs don't earn their place anymore.**
  - On enemies they're a sub-goal: break a limb to knock out its techniques. By the time you break one, the round is already almost over.
  - On the player they're left over from shattering a limb for health, which is gone. All they do now is cap the player at 4 techniques.
  - On the ring they're only how hit zones get placed: the four corners.
- **Attacking should expose you.** An enemy that winds up a haymaker leaves itself wide open. Tying where you can hit to what the enemy is doing makes offense and defense one read: answer the blow, or punish the opening.
- **Enemies need more variety than how they hit.** How an enemy exposes itself is a second axis: a careful fighter shows small openings, a brawler huge ones.
- **ATB read best, but Charge took over** (battle 0.9.1, `battle.md`, "Design decisions"): with one resource, the strongest damage was the one answer, used over and over. Dynamic hit zones are the forcing function against that: a big charged blow only pays off when there's a big opening to land it in.
- **Cooldowns alone don't give enemies a character.** With ATB, how an enemy spends is its personality.

### What it is

Numbers are starting points for tuning.

**Hit zones come from the enemy's actions, not its limbs.**

- No limbs, on either side. The ring has no fixed corners.
- **An enemy announces an attack, its hit zones appear, then its attack's arcs.** Each attack says what it exposes, and where: its zones' place relative to its arcs (beside, behind, opposite, even under them).
  - A normal attack opens a hit zone nearby.
  - A big attack opens a large hit zone with a large crit zone: the haymaker that leaves it wide open.
- **Every zone has a crit band, sized by the action that opened it.** A haymaker's is wide enough to hit on purpose; a jab's is a sliver.
- **Old hit zones go when the next action appears.** Every action says what it opens, arcs or not: a rest might open a big one (it's vulnerable), a stance none (it's guarding).
- **Before it's done anything,** an enemy has 2–3 small hit zones of its own, defined per enemy, the same every round (and they can be flavourful: the thief's open flank).
- **No breaking.** Nothing to break, so nothing goes offline mid-round.
- **The ring stays:** the indicator still spins round it.

**Clashes whittle attacks down.**

- A blow into an attack's arc **reduces its damage and its arc's size**: the arc shrinks toward its centre by the share of damage taken off (a blow taking half its damage halves its width).
- **A blow that does more damage than the attack cancels it out.**
- **A crit clash** (in the attack's crit band) counts the blow's damage twice.
- A whittled arc is smaller to Evade or Parry too: clash or answer, pick one.

**One ATB bar pays for everything.**

- **No cooldowns.** The player has one ATB bar, drawn as the background of the action button: **3 bars, refilling 1 every 2.5s**. Every technique costs ATB to use, **1–3 bars**, the basics included: Block, Punch and Kick cost a little, and Sprint and other holds cost by the second held.
- **Overspending locks you out:** use more ATB than you have and the bar goes below empty; the action button is locked, and you **take double damage**, until it refills back to empty. Overspend more, wait longer.
- **A clean answer gives its ATB back** (Parry landing, Evade on a crit), as skipping a cooldown does now.
- Techniques are priced against the dynamic zones. For example, Charge builds wildly fast and is hard to land in a small zone, draining ATB the whole time it's held. Something else might give plenty of uses for little ATB. These are examples of what the system makes possible, not techniques to build.
- **Enemies have their own version of ATB** (not a real bar, and not shown) and a **weighted rotation of active techniques** in place of cooldowns. It **replaces bursts and rests** (`pacing`): it refills, and its spending style decides when it acts and on what. How they spend is who they are:

| Enemy | How it spends |
|---|---|
| Thief | Steadily: actions on a fairly regular cadence |
| Rena | Stocks up, then does moves back to back |
| Knight | Saves it for a big attack |

**The controls: six slots and a plain button.**

- **6 slots** for actives, in place of the four quadrants. Nothing ties a slot to a limb. **The basics (Block, Punch, Sprint, Kick) fill four of them by default,** ready to be replaced like any active.
- **Passives show as a row of icons** by the ATB bar, not on slots.
- **The action button moves back to the bottom as a regular button.** The circle goes.
- **Mana stays:** it fields the loadout between rounds, as now. ATB pays for using techniques inside a round.

**Between rounds, enemies add and drop.**

- An enemy **adds** a technique to its rotation between rounds, shown as now.
- It can also **drop** one. A drop isn't announced: it just stops using it. (No more replacing on a limb: Thousand Cuts would be added, and Hundred Cuts dropped.)

### Not in it

- **The knight as a baseline enemy.** The baseline knight (battle 0.9.2, uncommitted) is on hold until this settles, since nearly everything that defines her changes.
- **New player techniques** beyond re-pricing and reworking the existing ones for ATB and zones. The examples above aren't a list to build.
- **Enemy picks by personality or a nemesis** (still later, as in 005).
- **Technique progression** (005's "Not in it").

### Clashes with the game as it is

- **005 (Dueling Combat, building)** specs "Loadouts, by limb", "Limb breaking" and "Cooldowns on every action; no stamina or ATB". This feature replaces all three. 005's rounds, mana, between-round talk and picks stay.
- **`battle.md`** settles "Cooldowns, not resources" (0.9.1) and "Breaking is by limb". Both are undone here: the first deliberately, with zones as the fix for Charge.
- **Every enemy technique has a limb** (`EnemyTechniqueDef.limb`, `breakDamage`), and some passives work by limb:
  - **Mind's Eye** (the same limb twice) goes.
  - **Plate Armor** armors some places on the ring instead of two limbs: a blow that lands inside one does less.
  - **Thorns** already work by angle (bands on the ring), so they stay as they are.
  - **Iron Ward** goes, for now.
- **Sunder** (counts triple toward breaking) has nothing to break: it goes.
- **Player passives sit on quadrants** (Iron Skin, Quick Hands, Focus, Second Wind): they move to a row of icons by the ATB bar.
- **Quick Hands** shortens cooldowns, which no longer exist: it makes ATB refill 20% faster instead.
- **The enemy's picks replace an active on the same limb** (Hundred Cuts to Thousand Cuts). With no limbs, enemies add, and drop silently, instead.

### Done when

For the first playable version:

- **play:** from the main menu's Battle, fight the thief through every round with no limbs: her attacks open hit zones before their arcs, her big blows open big zones, and old zones go when she acts again.
- **play:** a blow into an attack's arc shrinks it and takes off damage; a bigger blow cancels it.
- **play:** every technique costs ATB from one bar behind the action button; overspending locks the button and you take double damage until it's back.
- **play:** six slots (the basics in four by default) and a plain action button at the bottom; no circle. The ring stays.
- **play:** between rounds an enemy adds a technique (shown), and can stop using one without saying so.
- **play:** the thief and one other enemy spend differently (the thief steady, the other stocking up or saving for a big attack), and it shows in how they fight.
- **play:** Charge isn't the one answer: holding it for a big opening is worth it; spamming it isn't.
- **test:** hit zones come from the enemy's actions (opened by an announced attack, replaced by the next); clashes shrink and cancel by damage; ATB costs, refills, lockout and double damage; the enemy's spending and weighted rotation. In `tst/model/battle/`.
- **test:** Boot checks every enemy attack's zones, every technique's ATB cost, and every enemy's spending.

## Design

How it fits the code. The main review point: written and approved before any code.

The battle keeps its shape: `Match` runs the rounds, `Duel` is the player's side of one, `Enemy` the enemy's, effects are modules, and the scene only orchestrates. What changes is what the ring holds (zones from actions, not limbs), what pays for techniques (one bar, not cooldowns), and how the enemy decides when to act (spending, not bursts).

### Where it lives

**New, plain and tested:**
- `model/battle/zones.ts`: the enemy's open hit zones. An action opens its zones (placed from where it aims), replacing the last; before any action, its resting zones. `strikeAt` (in `ring.ts`) already finds the zone and the crit a tap lands in, so blows land on these instead of limbs.
- `model/battle/atb.ts`: the player's bar. Spend (it can go below empty), refill (Quick Hands speeds it up), locked while below empty, refunds.
- `model/battle/spending.ts`: the enemy's hidden bar and how its style spends it: when it acts, and which affordable entry of its rotation it takes.

**Changed:**
- `model/battle/types.ts`: limbs go (`LimbId`, `LimbDef`, `LIMB_ORDER`). Techniques get an ATB cost in place of `cooldownMs`. Enemy attacks get the zones they open. Enemies get resting zones and a spending style (sketch below).
- `model/battle/duel.ts`:
  - Slots by index (0–5), not by limb.
  - The bar in place of cooldowns and Sprint's gauge.
  - The lockout and its double damage.
  - Blows land on open zones (`strikeZone` in place of `strikeLimb`).
  - Clashes whittle (below), with no spill.
  - Riposte strikes back at the nearest open zone.
- `model/battle/enemy.ts`:
  - The zones it has open.
  - Spending in place of `pacing`.
  - Weighted rotation entries in place of `rotation` and `moves`.
  - No limbs, breaking or `limbDamage`.
  - `aim: 'last'` becomes the zone last struck.
- `model/battle/match.ts`:
  - The loadout is six slots, the basics in four by default (`OPENING_LOADOUT`).
  - Between rounds the enemy adds a technique (shown, as now) and can drop one (silent), by its `picks`.
- `model/battle/effects/`:
  - `armor` becomes bands on the ring, placed each round like `thorns`: a blow landing inside one does 3 less.
  - `stance` parries blows on any zone.
  - `rest` opens the zones its data says.
  - `haste` and `momentum` shorten wind-ups and speed up the hidden bar's refill.
  - `thorns` and `narrow` are unchanged.
- `model/battle/view.ts`:
  - Zone markers (hit band and crit band) in place of limb looks.
  - Armor bands.
  - No technique badges on the ring during a round: the enemy's techniques show only while preparing.
  - The bar's fill and lockout.
  - Six slots.
- `data/battle.ts`:
  - `PLAYER.atb` (3 bars, 1 every 2.5s).
  - Every technique's cost in bars, holds by the second.
  - The basics join `TECHNIQUES`, free to field.
  - `LIMBS` goes.
- `data/enemies/`:
  - Each attack's zones.
  - Each enemy's resting zones and spending.
  - Rotations as weighted entries.
  - Picks with adds and drops.
- `scenes/battle/`:
  - `Ring.ts` draws open zones and armor bands, not limbs.
  - `BattleView`:
    - Six slots in two rows of three.
    - The action button below them: a plain wide button with the bar as its background, three segments, red while locked.
    - Passives as a row of icons beside the button.
    - Keys 1–6.
  - `battleValidate.ts` checks the new shapes.
- `model/glossary.ts` and `scenes/glossary/`: no quadrant; ATB costs shown.
- `data/battleText.ts`, `data/battleLook.ts`: words and looks for zones, the bar and the lockout.

### Rules worth pinning down

- **Zones:**
  - An action's zones open when it's announced, before its arcs, and stay until the next action is announced.
  - A zone is `{ offset, width, critWidth }` from where the action aims, so a zone can sit beside, behind or under its arcs.
  - Focus widens zones' crits as it does hits'.
- **Clash:**
  - A blow into an arc takes off its damage × `clashFactor` (×2 on a crit).
  - If that covers the attack's damage left, the attack is cancelled.
  - If not, its damage drops by that much, and its width scales by the share left, about its centre. What's left lands as usual.
  - `clashFactor` stays as the blow's weight in a clash (Triple Strike 3×), and 0 still passes through to the zones under the arc.
- **Paying:**
  - A technique is paid for when it's first used: its first tap, or the start of its hold. Taps and zone uses that follow are part of the same use (Triple Strike's three taps, Flurry's zone).
  - Holds also drain by the second: Charge, the guards, Sprint.
  - Paying more than the bar holds takes it below empty: locked, with double damage, until it refills to empty.
- **Enemy spending:**
  - The enemy acts only when the ring is clear, as now.
  - When it acts, it picks by weight among the rotation entries it can afford whose `when` holds.
  - Its style decides whether it acts now:
    - **Steady:** whenever it can afford something, at least `gapMs` after its last action.
    - **Stock up:** waits for a full bar, then acts back to back until it can't afford anything.
    - **Save:** keeps `reserve` bars for the techniques it names. Anything else is only bought from what's above the reserve.
- **A round starts with both bars empty** (the player's ATB and the enemy's hidden one). In an ambush:
  - `you`: the player's bar starts full.
  - `them`: the enemy's starts full and it acts at once.

### Data shapes (sketch)

```ts
/** A hit zone an action opens, from where it aims. */
interface ZoneDef { offset: number; width: number; critWidth: number }

interface EnemyAttackDef { /* …as now… */ opens: ZoneDef[] }

interface TechniqueDef extends ActionDef {
  description: string;
  cost: number;          // mana to field it
  atb: number;           // bars to use it
  atbPerSecond?: number; // a hold's drain
  uses: UsesDef;         // 'once' | 'taps' | 'zone' (no 'gauge')
}

/** One entry of an enemy's rotation: a plain attack, or one of its actives. */
type RotationEntry =
  | { attack: EnemyAttackDef; atb: number; weight?: number; when?: MoveCondition }
  | { use: string; weight?: number; when?: MoveCondition }; // the technique's own `atb`

interface EnemyBehavior {
  openingMs: [number, number];
  spending: {
    bars: number; refillMs: number; gapMs: [number, number];
    style: 'steady' | 'stock' | { save: { reserve: number; for: string[] } };
  };
  rotation: RotationEntry[];
  aim?: Aim;
  picks: PickRule & { rounds?: Record<number, { add?: string; drop?: string }> };
}

interface EnemyDef { /* …as now… */ restingZones: { angle: number; width: number; critWidth: number }[] }

interface EnemyTechniqueDef { name; description; icon; effect; counters?; atb?: number } // no limb, no breakDamage
```

### What changes

| Keep | Change | Remove |
|---|---|---|
| Rounds, HP carried, mana and its income, preparing, the enemy's talk and reveal between rounds | Limbs → zones opened by actions, and resting zones | Limbs, breaking, `breakDamage`, `limbDamage` |
| The ring, the indicator, techniques' indicator speeds | Cooldowns → one ATB bar, the lockout and double damage | Cooldowns, Sprint's own gauge (`uses: 'gauge'`) |
| Every active but Sunder, re-priced in bars; Iron Skin, Focus, Second Wind | Clashes whittle; no spill | Spill |
| Answers, `refund` (now ATB back) | Quick Hands → ATB refills 20% faster | Sunder |
| Super armor, draws, turning cuts, staggers, heals | Four quadrants → six slots, basics in four by default; the button at the bottom, plain; passives in a row | The button's circle |
| Thorns, Narrow, Momentum, Quickstep, stance, rest | Bursts and rests, `moves` → spending and a weighted rotation | `pacing`, `moves`, Frenzy and `rush`, the stored lists |
| Reading the enemy's techniques while preparing | Plate Armor → armor bands on the ring | Iron Ward, Mind's Eye (`ward`, `read` modules) |
| `BattleData`, `FightOutcome`, the duel week's calls | Enemy picks replace on a limb → add, and drop silently | Replacing an active on its limb |
| | | Badges on the ring during a round (techniques show only while preparing) |

- **Removing:** the Remove column follows from the spec's decisions. The stored lists (`STORED_TECHNIQUES`, `STORED_ENEMY_TECHNIQUES`) and Frenzy (the `rush` module, built on bursts) go too: removed techniques are deleted, not stored (`battle.md`'s rule changed 2026-12-17).
- **Save:** no change. Saves hold technique IDs only. A run that owns Sunder keeps an ID nobody offers, so it's dropped when the run loads (`owned` filtered to known IDs, no version bump).
- **Ink:** none.
- **Boot checks:**
  - Zones' widths are positive, and their crits are no wider than they are.
  - Every attack (and stance and rest) says what it opens; every enemy has 2–3 resting zones.
  - Every technique has an ATB cost (≥ 0).
  - Every enemy's bar can afford every entry of its rotation, and its reserve can afford what it's saved for.
  - Rotation entries and picks name techniques that exist; a drop names one the enemy has by then.
  - The opening loadout is six slots, with no technique twice.
- **Docs:** every slice ships a battle patch (0.10.x), keeping `battle.md` and the changelog true as it goes. 005 (Dueling Combat) gets a dated note that its limbs, breaking and cooldowns were replaced here.
- **The knight's 0.9.2 changes** (uncommitted) stay as they are. She gets her spending style with everyone else, and her "plain attacks never come out" problem goes with cooldowns.

### Open questions

- None left. Numbers (zone sizes, ATB costs, spending) are tuned in the slices.

## Plan

Thin slices. Each one plays end to end, ends green (`npm run typecheck`, `npm test`, `npm run lint`) and is played in the browser where it shows. The owner commits between slices. Every slice is a battle patch (0.10.x): `BATTLE_VERSION`, the changelog, and `battle.md` kept true in the same slice.

Ordered riskiest first: zones (slice 1) and ATB (slice 2) together are the bet that Charge stops being the one answer, so they come first and get played before the rest.

1. ✓ (2026-12-17) **Zones in place of limbs.** Every enemy attack opens its zones when it's announced, replacing the last ones; before acting, an enemy has its resting zones. Blows land on open zones, with a crit band in each.
   - **What goes:** limbs on the enemy side, breaking, `breakDamage`, Iron Ward, Mind's Eye (the `ward` and `read` modules), and Sunder.
   - **Plate Armor** becomes bands on the ring, placed like thorns.
   - **Badges** come off the ring: the enemy's techniques show only while preparing.
   - **Riposte** strikes back at the nearest open zone, Flurry's zone is an open zone, and `aim: 'last'` aims at the zone last struck.
   - **The player's side stays as it is** (four quadrants, cooldowns, spill). Its quadrants keep their names until slice 5.
   - **Data:** the thief's zones are tuned (a jab opens a small one beside it, the cuts a run, the cleave a wide one with a wide crit); the other enemies get simple placeholder zones.
   - **Docs:** a dated note in 005 that its limbs and breaking were replaced here.
   - **Checked by:** `tst/model/battle/zones.test.ts` (opening, replacing, resting zones, placing from the aim, crits), and the enemy and duel tests updated (blows on zones, no breaking, armor bands). Boot checks every action's zones and every enemy's resting zones. **Play:** the thief from Battle. Zones open before her arcs, her big blows open big zones, old zones go when she acts again, and there are no badges mid-round.
2. ✓ (2026-12-17) **One ATB bar for the player.** Cooldowns go.
   - **The bar:** 3 bars refilling 1 every 2.5s, drawn behind the action button.
   - **Costs:** every technique, the basics included, has a cost in bars, paid on its first use. Holds (Charge, the guards, Sprint) also drain by the second.
   - **Overspending** takes the bar below empty. The button locks, and you take double damage, until it refills to empty.
   - **Refunds:** clean answers give their cost back.
   - **Quick Hands** makes the bar refill 20% faster.
   - **What goes:** Sprint's gauge and `uses: 'gauge'`.
   - **Ambush** fills your bar. A round starts it empty.
   - **The glossary** shows ATB costs.
   - **Checked by:** `tst/model/battle/atb.test.ts` (spending, refill, going below empty, the lockout ending at empty, refunds, Quick Hands), and duel tests for paying on the first use, drain while held, and double damage while locked. **Play:** against the thief, Charge is worth holding for a big opening and spamming it locks you out. **Playtest zones and ATB together here before going on.**
3. ✓ (2026-12-17) **Clashes whittle.** A blow into an arc takes off its damage × `clashFactor` (×2 on a crit). Covering what's left cancels the attack; otherwise the attack's damage drops and its arc shrinks about its centre by the same share, and what's left lands. Spill goes.
   - **Checked by:** duel tests for partial clashes (damage and width), cancelling, crit clashes, Triple Strike whittling over three taps, and a whittled arc being smaller to Evade. **Play:** a Punch into the Cleave shrinks it, and a full Charge cancels it.
4. ✓ (2026-12-17) **Enemies spend.** Each enemy's hidden bar and spending style (`model/battle/spending.ts`) replace bursts and rests (`pacing`). A weighted rotation of plain attacks and its actives replaces `rotation` and `moves`. Enemy actives lose their cooldowns. Haste and momentum speed up the refill and shorten wind-ups.
   - **Styles:** the thief steady, Rena stocking up, the knight saving for Crescent Cleave, the beast steady.
   - **What goes:** Frenzy, the `rush` module and both stored lists.
   - **Ambush** fills the enemy's bar.
   - **Checked by:** `tst/model/battle/spending.test.ts` (each style: when it acts, what it can afford, the reserve), and enemy tests for the weighted rotation and `when`. Boot checks that every enemy can afford its rotation and its reserve. **Play:** the thief acts on a steady beat, Rena chains moves after a wait, and the knight's plain attacks come out between her big blows.
5. ✓ (2026-12-17) **Six slots and a plain button.**
   - **The loadout:** slots by index (0–5), the basics in four by default and replaceable, and keys 1–6.
   - **The controls:** two rows of three slots above a wide plain action button with the bar behind it, and passives as a row of icons beside it.
   - **The picker** works per slot.
   - **What goes:** the circle, and the last of the limbs (the player's quadrants).
   - **Loading a run** filters `owned` to known IDs (Sunder).
   - **Checked by:** match and view tests for slots (placing, swapping, basics by default, no technique twice, mana), and Boot checking the opening loadout. **Play:** prepare and fight on a phone-sized window, then a duel-week fight.
6. ✓ (2026-12-17) **Enemies add and drop.** Between rounds an enemy adds a technique to its rotation (shown, as now) and can drop one (not shown: it's just no longer listed while preparing). Both are set in its `picks.rounds`, and a break can do both. Nothing is replaced anymore: the thief adds Thousand Cuts and drops Hundred Cuts.
   - **Checked by:** match tests for adding, dropping, both in one break, and random adds from the pool. Boot checks that a drop names a technique the enemy has by then. **Play:** the thief's round 3 has five cuts and not three, and preparing doesn't list Hundred Cuts.

**Side by side:** slices 1–3 and 6 all change `duel.ts` or `match.ts`, so they go in order. Slices 4 (the enemy: `enemy.ts`, `spending.ts`, `data/enemies/`) and 5 (the player's controls: `match.ts`'s loadout, `BattleView`, `view.ts`) could run side by side after slice 3. Both touch `types.ts` and `battleValidate.ts`, so one rebases on the other.

Each slice is built in passes: **works** (with its tests), **habitable** (cleaned up, reviewed), **fast** (only if the slice needs it). Once a slice is playable, the owner plays it (Playtests) before the next.

## Playtests

Dated, newest last. The owner plays; `/feature-5-playtest` logs it and iterates.

### 2026-12-17

- **Played:** all six slices, battle 0.10.0, against the thief.
- **Notes:**
  - The buttons should be the other way: 2×3, not 3×2.
  - The thief attacks a bit too fast.
  - Block and Shield do the same thing: remove one.
  - Block should cost 0 to tap, and just drain while the button is held.
- **So:** (0.10.1)
  - Feel: the slots are three rows of two.
  - Tuning: the thief's bar refills a bar every 5.5s (from 4s), with 2–2.6s gaps (from 1.2–1.6s): about 12 actions and 119 damage a minute, from 14 and 158.
  - Rule, the owner's call: Shield deleted; Block stays as the basic.
  - Tuning: Block costs 0 to start and drains 1 bar a second while held, with no time limit but the bar (guards' `maxMs` is now optional).

### 2026-12-18

- **Played:** battle 0.10.1, against the thief.
- **Notes:**
  - Revert the dynamic hit zones.
  - Revert clashes taking damage and arc off attacks.
  - Keep ATB.
  - Remove the Passives button for now.
  - Block should cost ATB whenever it blocks something. Move Block onto the button, as what it does when no technique is on it, away from the techniques.
- **So:** (0.11.0, the owner's calls on each, asked in chat)
  - Rule: four fixed zones at the diagonals, the same for every enemy, with no limbs and nothing breaking. Every action's `opens` and the enemy's resting zones are gone.
  - Rule: clashes cancel and spill again, as in 0.9.1.
  - Rule: enemies act in bursts and rests again (`pacing`, 0.9.1's numbers), with no cooldowns. Their hidden bar and spending styles are gone; adding and dropping techniques between rounds stays.
  - Rule: Block is the action button held with nothing on it. Every blow it blocks costs its damage / 20 in bars; one that overspends drops the block and locks the player out.
  - Rule: four slots, two rows of two. Punch is renamed Attack, Kick is deleted, and Evade, Charge and Parry are free basics: the default four are Attack, Evade, Charge, Parry. Sprint stays a basic, offered but not in the four.
  - Feel: the Passives button is gone, and passives can't be fielded for now. Their data and rules stay.

## Decisions

Dated, newest last, never rewritten. What was decided, and why; what was built differently from the doc above.

- **2026-12-17:** One feature for all three changes (hit zones, clashes, ATB): ATB's fix for Charge depends on the zones, so they're tested together.
- **2026-12-17:** Six slots for actives, not tied to anything; the action button goes back to the bottom as a regular button, and its circle goes.
- **2026-12-17:** Mana stays: it fields the loadout between rounds; ATB pays for techniques inside a round.
- **2026-12-17:** The baseline knight (battle 0.9.2) is on hold until this settles.
- **2026-12-17:** Hit zones: every zone has a crit band sized by the action that opened it; each attack sets where its zones open relative to its arcs; every action says what it opens, arcs or not; an enemy's resting zones are 2–3 small ones, fixed per enemy, the same every round.
- **2026-12-17:** Clashes: an arc shrinks toward its centre by the share of damage taken off; a crit clash counts the blow's damage twice; whittled arcs are smaller to answers too.
- **2026-12-17:** ATB: 3 bars, 1 every 2.5s; everything costs ATB, basics and Sprint included (holds by the second); overspending locks the button, with double damage, until the bar is back to empty; clean answers refund their cost.
- **2026-12-17:** Enemy ATB replaces bursts and rests (`pacing`).
- **2026-12-17:** Enemies add techniques between rounds, and can drop one silently: they just stop using it. No replacing.
- **2026-12-17:** Mind's Eye goes; Plate Armor covers arbitrary zones; Thorns stay as they are.
- **2026-12-17:** Passives show as a row by the ATB bar; Quick Hands makes ATB refill 20% faster.
- **2026-12-17:** The ring stays. The basics fill four of the six slots by default, ready to be replaced.
- **2026-12-17 (design):** Iron Ward goes, for now. Sunder is deleted. Plate Armor becomes armor bands on the ring, placed each round like thorns. An enemy's drops are set in its data (`picks.rounds`), and a break can add and drop.
- **2026-12-17 (design):** No enemy technique badges on the ring during a round: the enemy's techniques show only while preparing, so a dropped one is simply not listed.
- **2026-12-17 (design):** The stored lists and Frenzy (`rush`) are deleted, and `battle.md`'s rule to store removed techniques is gone: they're deleted. Both bars start a round empty. Multi-tap techniques pay on their first tap. Six slots in two rows of three above a plain button.
- **2026-12-17 (design):** Three new plain modules (`zones`, `atb`, `spending`); `Duel`, `Enemy` and `Match` keep their jobs. Clashes keep `clashFactor` as a blow's weight. A technique is paid for on its first use, holds by the second too. An enemy's rotation is weighted entries (plain attacks with a cost, or its actives), and its style is steady, stock up or save. No save change.
- **2026-12-17 (plan):** Six slices, riskiest first: zones, then the player's ATB, with a playtest of the two together before clashes, enemy spending, six slots, and adds and drops. The player's quadrants keep their names until slice 5.
- **2026-12-17 (build):** All six slices built at once, on the owner's word, as battle 0.10.0; the playtest after slice 2 becomes a playtest of the whole.
- **2026-12-17 (build):** The basics stay in their own table (`BASICS`, keyed by ID), so a duel week never offers them as rewards; the picker lists them after the owner's actives.
- **2026-12-17 (build):** Vigil opens one small zone, so a full charge has somewhere to land when it breaks the stance.
- **2026-12-17 (build):** The enemy's techniques show as a row of badges under its name while preparing.
- **2026-12-17 (build):** Passives have their own picker, opened from a button beside the action button, where their icons sit during a round.
- **2026-12-17 (build):** In its rotation's order an enemy's actives come before its plain attacks (it only matters to a fixed roll).
- **2026-12-17 (build):** ATB costs, enemy bars, zones and the knight's 3-bar reserve for Oathblade are starting numbers for tuning.
- **2026-12-18 (playtest):** Dynamic hit zones and whittling are taken out, and so is enemy spending; ATB stays. This undoes slices 1, 3 and 4's rules (four fixed zones in place of limbs, spill clashes, bursts and rests with no cooldowns) and most of slice 5's six slots (four now). The Design and Plan above are what was built for 0.10.x; `battle.md` holds the rules as they are.
- **2026-12-18 (playtest):** Block is the empty button, paid per blow by its damage (`blockAtbPerDamage` 0.05). Attack (once Punch), Evade, Charge, Parry and Sprint are the free basics; Kick is deleted. Passives are off for now.

## Brain dump

> **Not current.** The brain dump this feature started from, as the owner wrote it, kept for the owner to look back on. The sections above replace it: don't build from it or keep it in step.

Limb Removal in Favor of Dynamic Hit Zones

* Right now limbs serve a few purposes.
   * On enemies they serve as a sub goal during rounds to knock out a portion of their techniques
   * On players you also attach techniques to limbs. This used to be because of an old mechanic where you'd shatter a limb for health to set yourself back but that's been removed. It also limits players to 4 techniques.
   * Finally they serve as an abstraction for how we place our hit zones being on the four corners of the circle
* What if we just removed limbs.
   * Obviously the player limit is arbitrary..
   * On the enemy side there's that sub goal... but I don't think it adds a lot of value. By the time you destroy the limb the round is already almost over.
* Instead of limbs what if we had dynamic hit zones determined by enemy actions...
   * The flavor being exposing your weak points by attacking
   * So an enemy declares their attack
   * Some hit zones appear
   * Then their attack zones appear
* For example an enemy does a normal attack and a hit zone appears nearby
   * An enemy does a big attack,
   * This exposes a large hit zone with a large crit zone representing the enemy doing a haymaker leaving themselves wide open
* This also gives another dimension for enemy action variety
* This would also be the forcing function for different kinds of attacks if we went back to an ATB system?
   * Because hit zones are dynamic and can be fairly small at times, charge should go wildly fast and be difficult to hit (whilst draining ATB the whole time)
   * Perhaps you want a Technique that provides plenty of uses, for minimal ATB use.
   * Perhaps getting a crit allows you to cancel their attack (or maybe this can be a trait of certain attacks)
   * (Also whenever I ideate examples don't take that to mean you have to implement that Technique, it's meant to be a potential thing for systems)
* A little hazy here but I'm thinking that old hit zones disappear when the next action appears.
   * As for what hit zones they have before taking any action maybe some defined by the enemy that are fairly small (but can be flavorful)

Redesign Clashes

* Instead of clashes
   * Attacks will reduce the dmg and hit arc size
   * If your attack does more dmg it cancels it out

Move Back to ATB

* Remove cooldowns in favor of a single ATB bar again that's represented in the background of the Action Button.
   * We'd bring back if you use more ATB then you have, your action button gets locked out and you take double damage during this time
   * With this move we'd move enemies back towards a weighted rotation of Active Techniques
   * They'd have an allegory for ATB as well (but not an actual ATB bar)
   * So someone like Thief might do actions on a fairly regular cadence vs someone like Rena who stocks up ATB and does moves back to back or Knight who will save it for a big attack.
