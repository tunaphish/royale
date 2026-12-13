# Battle changelog

Patch notes for the battle (`docs/battle.md`). Every change to the battle bumps the patch number in `BATTLE_VERSION` (`data/battle.ts`) and adds its notes here, newest first.

## 0.2.5 (2026-12-13)

How a fight ends is told like the rest of the game; it plays the same.

**Changed**
- **The result is a story** (`battle-result.ink`, a knot for won, lost and fled), typed out in the box with voices, instead of a plain line; the way on shows once it's told. `BATTLE_TEXT.result` is gone.
- **Battle has a story player** like every story scene: it owns what's on the stage, so the CRT setting now applies in fights too.
- **Shared pieces:** the HP bars are the game's `HpBar`, the song is a `SceneSong`, leaving is the one 500ms fade (`SceneExit`), and hovering a choice plays its sound by itself.

## 0.2.4 (2026-12-13)

Where a fight happens; it plays the same.

**Changed**
- **A fight can take a place** (`BattleData.place`, `dark`): its background, foreground, mood and lights, as `#place` shows them, instead of the enemy's own background and the dim test mood. The royale fights where the player met them.
- **A royale student with a fight of their own plays it** (the knight); anyone else is still the thief, dressed as them.

## 0.2.3 (2026-12-12)

More restructuring; it plays the same.

**Changed**
- **How the duel looks is a pure, tested module** (`model/battle/view.ts`): countdown and badge places, the announcement, the limbs' look. The scene only copies it to the store.
- **Fewer allocations per frame:** crit bands worked out once, the limbs' look changed in place (the ring redraws on a version number), countdowns rebuilt only when the hits change.
- **The enemy's shake runs on Phaser's clock:** it plays through hit-stops like popups and stops when the game does.
- **Every word is in `BATTLE_TEXT`** (`data/battleText.ts`). Popups use `x2` and `-` (the font draws `×` as a heart and has no `−`).
- **The HUD reads only the store:** the loadout is put there when a fight starts.

## 0.2.2 (2026-12-12)

A restructuring of how the battle is shown; it plays the same.

**Changed**
- **Popups are drawn in Phaser** (`BattleStage`), on top of the stage and unlit. Same words, colours and motions.
- **The scene only orchestrates:** `BattleStage` draws the ring, FX, shakes, sounds, the pose and popups; the store holds state only; countdowns and the announcement are worked out from the duel each frame.
- **Data split:** how it looks (`data/battleLook.ts`) apart from what it is (`data/battle.ts`); hit-stop lengths are timing (`HIT_STOP_MS`).

## 0.2.1 (2026-12-12)

**Added**
- **The knight** (120 HP), a second test enemy, on the main menu as "Battle: Knight": Pommel Strike (10) and Shield Bash (14) in rotation, then a technique every 19s, Plate Armor first and the rest in a random order.
- **Plate Armor** (left arm, breaks at 24): two limbs at random, each cast, take 3 less from every blow, toward breaking too.
- **Oathblade** (right arm, breaks at 30): a 24-damage signature every 11s with **super armor**: blows into it don't clash, they go through at half damage, and it still lands.
- **Vigil** (right leg, breaks at 24): a 3s counter stance every 14s: blows on limbs are parried, and Riposte (12, 0.9s wind-up) strikes back there, one at a time. A full Charge breaks it.
- **Momentum** (left leg, breaks at 24): every blow not clashed or answered is a stack (up to 3), each 10% faster wind-ups and rests; a clash, an answer or a break clears them.
- **Script stages:** an enemy's techniques can be given stages, cast stage by stage in a random order within each.

## 0.2.0 (2026-12-12)

A restructuring, ahead of technique tiers: the rules play the same, except for the Skill rule below.

**Changed**
- **One shape for every action:** the base action (tap: strike or clash; hold: block) and every technique are defined the same way, as a tap (a blow or an answer), a hold (a guard or a charge), an indicator speed, and, for a technique, a cost and its uses (once, a number of taps, or a zone).
- **Skill:** every blow that lands, clash, answer and break pushes the timer, free follow-ups (Flurry) and counters (Riposte) included; Sweep counts as an answer.
- **Tuning** grouped by part of the fight (`stamina`, `skill`, `shatter`, the base `action`); the enemy's side has its own module.

## 0.1.12 (2026-12-12)

**Added**
- **Shield** (left arm, 1 bar): hold to shield, the moment the button goes down. Like a block, but a blow costs half the stamina (a bar per 20 damage), and the Skill timer keeps filling. Ends when let go.

**Removed**
- **Brace**, completely (not stored).

## 0.1.11 (2026-12-12)

**Nerf**
- **Attack crit zones:** half the arc → a fixed 3°, the size of a limb's crit band (Crescent Cleave's 20° → 3°).

## 0.1.10 (2026-12-12)

**Added**
- **Crit zones on enemy attacks:** a pale gold band down the middle of every hit's arc, half its width for now. A defensive tap there is a crit: a crit clash spills nothing (plain taps, Triple Strike, Charge), a crit evade gives its bar back. Blocking isn't aimed, so it can't crit.

## 0.1.9 (2026-12-12)

**Added**
- **Triple Strike** (right leg, replacing Sunder): commit for a bar, then 3 free taps anywhere: each a light blow (3, 6 on a crit) on a limb, or a clash at three times its damage. Unselected when the three are spent.
- **Clash spill:** a clash cancels the attack, and what the blow didn't cover (the attack's damage less the blow's × its clash factor, 1 for a plain tap) spills over as stamina, a bar per 10.
- **Blocking costs Skill:** while held, the Skill timer stops filling and drains 0.5s a second; each blow blocked takes 1s off.

**Removed**
- **Weights** (light/heavy) and "too heavy": any blow can clash any attack, paying the spill. Big blows (20+ damage) are still drawn thicker.
- **Block's stamina drain** while held (it now costs Skill instead).
- **Sunder** from the loadout (stored).

**Changed**
- **Charge** into an arc is a clash: a big charge spills little or nothing.
- **Loadout:** Charge, Brace, Evade, Triple Strike.
- **HP:** the player 100 → 60, the thief 100 → 120 (back to 0.1.3's).

## 0.1.8 (2026-12-12)

**Removed**
- **Technique cooldowns, entirely:** stamina paid on commit is the one price. The countdown on the slots is gone too. (The enemy's signature attacks keep theirs.)

## 0.1.7 (2026-12-12)

**Removed**
- **Technique cooldowns** (all set to 0; the code is kept, to bring them back as data if the trial doesn't hold).
- **Charge's stamina drain** while held: it's paid for on commit.

**Changed**
- **Techniques are paid for on commit,** in ATB bars, as the prototype's actions were; using one then costs nothing more. Switching pays again, unselecting refunds nothing. Committing into debt is allowed; nothing can be committed while exhausted, but one already committed still goes off.
- **Costs:** Charge 1, Brace 2, Evade 1, Sunder 1; stored Parry 2 (back if it lands), Flurry 1, Deathblow 1, Sweep 2, Riposte 1.

**Nerf**
- **Evade:** free → 1 bar.

**Buff**
- **Charge** no longer pauses the ATB refill while held.

## 0.1.6 (2026-12-12)

**Removed**
- **Guard break:** a block that runs out of stamina just drops, with no stun.
- **Shatter lockout:** a shattered technique can be enabled again with the next unlock, without the 8s lock.

## 0.1.5 (2026-12-11)

**Nerf**
- **Skill timer on its own:** 20s → 25s (about every 19s at an average pace).
- **Enemy technique timers:** thief 15s → 19s, beast 18s → 22s.

**Changed**
- **Technique cooldowns** show as a countdown of the seconds left on the slot, in place of a draining bar.

## 0.1.4 (2026-12-11)

**Added**
- **Brace** (left arm, replacing Parry): tap, and for 3s every blow that lands does 8 less. All but stops weak blows (Thousand Cuts 10 → 2 a cut), barely dents heavy ones (Crescent Cleave 30 → 22). 8s cooldown.
- **Sunder** (right leg, replacing Flurry): a light blow, 4 (8 on a crit), that counts triple toward breaking the limb's technique. 6s cooldown.
- **Stored techniques:** techniques out of the loadout are kept, still working and checked, to swap back in. Stored now: Parry, Flurry, Deathblow (back from 0.1.1), Sweep, and Riposte (a hold-to-block counter, never equipped).

**Changed**
- **Loadout:** Charge, Brace, Evade, Sunder (was Charge, Parry, Evade, Flurry).
- **The action button** sits at the very bottom of the screen.
- **HP:** the player 60 → 100, the thief 120 → 100.

## 0.1.3 (2026-12-11)

**Added**
- **Good plays speed up the Skill timer:** a hit +1s, a crit +2.5s, a clash +2.5s, a parry or evade that lands +3s, breaking an enemy technique +4s. A flurry's free hits don't count.

**Nerf**
- **Skill timer on its own:** 15s → 20s. At an average pace it's about 15s again, and playing well beats that.

**Changed**
- **Enemy techniques come on one simple timer:** the next technique in the script each time it fills (thief every 15s, beast every 18s), instead of each technique filling on its own schedule. They no longer bunch up.
- **Thief's script order:** Thousand Cuts, Iron Ward, Crescent Cleave, Bramble Skin (about 15s, 30s, 45s, 60s).
- **Broken enemy techniques** go to the back of the queue, cast again on a later tick, instead of refilling after a delay.

## 0.1.2 (2026-12-11)

**Added**
- **Skill timer:** every 15s, one technique can be enabled; tap one to enable it, and the timer starts over. Unlocks don't stack. (Timer to revisit.)
- **Enemy technique icons:** online techniques show as an icon beside their limb (Thousand Cuts 🗡️, Iron Ward 🛡️, Crescent Cleave 🌙, Bramble Skin 🌿; the beast's Maul 🐾, Bristle 🌵).

**Removed**
- **Mana:** no mana from blows, no pool, no infusing slots.
- **Enemy technique fill and cooldown:** no longer shown on the stage; nothing shows before a technique is cast.

**Changed**
- **The ATB gauge** is the action button's background, in place of its own bar under HP.
- **Shattering** disables the technique (healing 20 as before); it's locked 8s, then needs an unlock to enable again.
- **Ambush:** starts with an unlock ready, in place of 6 mana.

## 0.1.1 (2026-12-11)

**Added**
- **Flurry** (player, right leg): tap a limb for 3 damage (6 on a crit), and the indicator slows to 30°/s. Every tap while it's still in that zone hits again, free: no stamina, no mana. Ends when the indicator leaves the zone, then cools down (8s). A miss or a ward uses it up. Every hit counts toward breaking that limb's technique.
- **Bramble Skin** (thief, right leg): her defensive technique. Thorns: 6 damage a second while you hold the button (blocking or charging). Fills from 26s, cast around 38s.

**Removed**
- **Deathblow:** replaced by Flurry.

**Buff**
- **Thousand Cuts** (thief): 6 → 10 damage per cut.
- **Charge:** 24 → 40 max damage, 8 → 10 crit bonus.

**Nerf**
- **Charge:** 10 → 8 damage if let go at once; 1.2s → 2s to full charge.
- **Crits:** band 6° → 3°.

**Changed**
- **Charge** builds exponentially: weak if let go early, steep at the end. The indicator speeds up the same way, 120 → 360°/s, so a big charge is hard to aim.
- **Crits** sit at the centre of each limb's zone, not its clockwise end.

## 0.1.0

The escalating duel as it stood before versioning: one action button (tap to strike or clash, hold to block), the ATB gauge with exhaustion, four player techniques (Charge, Parry, Evade, Deathblow), technique slots infused with mana and shattered to heal, and the thief's scripted escalation (Thousand Cuts, Iron Ward, Crescent Cleave). See `docs/battle.md`.
