# Battle changelog

Patch notes for the battle (`docs/battle.md`). Every change to the battle bumps the patch number in `BATTLE_VERSION` (`data/battle.ts`) and adds its notes here, newest first.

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
