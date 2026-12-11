# Battle: escalating duels

The ring battle, rebuilt around one idea: **fights escalate like an anime fight.** They open with plain blows traded back and forth. Then both sides weave in techniques, one at a time, and the power climbs.

This replaces the ATB version of `scenes/battle/`. The royale keeps calling it through `BattleData`.

## Proof of concept scope

- One enemy (the thief) with a scripted escalation, and one fixed player loadout.
- **Four techniques for the player; four for the thief, two for the beast.** No passives for now.
- No ultimates (they were a test run).
- All tuning in `data/battle.ts`; rules in plain modules under `model/battle/`.
- `BattleData` (HP, ambush, flee, `returnTo`) keeps working, so the royale still runs.
- Not in it: other enemies, loadout choice, ink hooks, new art.

## The base trade

**The ring stays.** An indicator spins around the enemy. The enemy has **4 hit zones**, one per limb at the ring's diagonals:

| Limb | Angle |
| --- | --- |
| right arm | 45° |
| right leg | 135° |
| left leg | 225° |
| left arm | 315° |

Each zone has a small crit band (3°) at its **centre**.

**One action button** sits at the bottom of the screen, as the prototype's activate button, with no text: its color says what it does (blue blocking, gold with a technique on it, red guard broken). **Stamina is the ATB gauge**, as the prototype had it: three bars under HP, filling one after another (2.5s a bar, after a 0.5s pause), lighting up when full, starting empty; what a tap paid flashes hollow.

- **Tap** to attack where the indicator is.
  - It costs a bar, hit or miss.
  - The angle is read at the moment of the *press*, so taps stay precise. Whether it was a tap or a hold is decided at release or after a threshold (~150ms).
  - A hold doesn't attack.
  - Plain blows are weak on purpose (4, 8 on a crit): the damage is in the techniques.
- **Hold** to block.
  - A blow that lands while blocking costs **stamina instead of HP**: a bar per 10 damage, paid in full even into debt. Blocking a heavy blow you can't afford leaves you **exhausted** (below), and the block drops.
  - Holding drains a quarter of a bar a second, and running dry guard-breaks you (stunned briefly).
- **Stamina** refills over time, except while blocking.
- **Exhausted (ATB debt, as the prototype had it).** A tap goes off whatever the gauge holds, even if it costs more than there is: the gauge goes below zero and you're **exhausted**. Exhausted, blows (and thorns) do **double damage**, and you can't tap or block until the gauge climbs back to zero (it refills at the same pace). The debt shows red from the left on the gauge. A tap while exhausted only plays the "short" sound.
- A **miss** costs stamina and gives no mana.

**Enemy attacks** work as before: an announced action whose hits appear on the ring as arcs with a countdown. They start out simple and get more complex as the enemy's techniques come online.

**Clash:** tapping while the indicator is inside an incoming attack's arc cancels both blows. Neither side takes damage.

- Every blow and every attack has a **weight** (light or heavy).
- A blow only cancels attacks of its own weight or lighter. A plain tap is light, so a heavy enemy technique gets through it. Answering a heavy attack takes a heavy blow (e.g. Charge) or a defensive technique.
- A clash that fails still costs the tap's stamina, and the attack lands.

**Player limbs:** enemies don't target a limb on the player. The player's technique quadrants are the parallel to the enemy's limbs.

## Mana

Every blow that connects produces mana, which goes into a **pool**:

| Blow | Mana |
| --- | --- |
| hit | 1 |
| crit | 2 |
| clash | 3 |

- The pool holds 12. A slot costs 6 to fill.
- At the prototype's pace (a tap every 2.5s or so), the first technique comes online about 15–20 seconds in.

## Techniques (the player)

Above the action button are the **technique slots**, one per quadrant (arms on top, legs below).

- **Infuse a slot by holding it.** Mana pours from the pool into it, and the slot's background fills as it does. A slot does nothing until it's full.
- **Once full**, it's ready to use:
  1. Tap the slot to **commit**: the action button's next tap (or hold, for Charge) is the technique.
  2. There's no timeout. Tap the committed technique's slot again to **unselect** it, or tap another ready one to **switch** to it. Either way the one given up goes on cooldown, as if it had been used.
  - **A committed technique says what tap and hold do.** Charge uses the hold; the others only the tap, so holding does nothing while they're on the button: **no blocking with a technique committed**.
  3. It costs the same stamina as the tap it overrides, unless it says otherwise (Parry costs 2).
  4. Once used, the button returns to normal and the technique goes on its own **cooldown**. It stays infused, and is ready again when the cooldown ends.
- Some techniques change the indicator's speed while they're committed, as the prototype's actions did.

### The loadout (demo)

| Technique | Quadrant | Indicator | What it does | Cooldown |
| --- | --- | --- | --- | --- |
| **Parry** | left arm | 280°/s | Costs **2 bars**. Tap inside an attack's arc: cancels it **whatever its weight**, deals no damage, gives both bars back and clash mana. Outside any arc it's a miss, and the bars are spent. | 5s |
| **Charge** | right arm | speeds up | Hold to charge (2s to full), let go to strike: a **heavy** blow of 8–40 (+10 on a crit), building **exponentially** (weak if let go early, steep at the end). The indicator speeds up the same way, 120 to 360°/s, so a big one is hard to aim. Heavy, so it clashes heavy attacks. | 6s |
| **Evade** | left leg | 200°/s | As the prototype's: tap inside an attack's arc and that blow misses, **whatever its weight**. **Costs no stamina.** No damage. Outside any arc it's a miss. | 3s |
| **Flurry** | right leg | slows to 30°/s | Tap a limb (a bar): 3 damage (6 on a crit), and the indicator slows. **Every tap while it's still in that zone hits again, free**: no stamina, no mana. It ends, and cools down, when the indicator leaves the zone. Every hit counts toward breaking that limb's technique. A miss or a ward uses it up. | 8s |

The rules also keep **Sweep** (clears every attack on the ring), out of the demo.

## Health and shattering

**The player has 60 HP**, and blows take it straight off.

**Shattering** is the player's only heal:

- **Hold a full slot** for half a second to shatter it. The slot's background shows the shatter building, so it can't happen by accident.
- A shatter **heals 20 HP** (up to the most). The slot's mana is lost, and no mana is gained.
- The slot is then **locked** (~8s) before it can be infused again.
- This is where the tension lies: healing now costs a technique, and the lockout makes you choose what to rebuild first.

**Holding a slot does two things:** an unfilled slot infuses, and a full slot shatters. A quick tap on a full slot commits it instead.

## The enemy's escalation

- Enemy technique slots **fill over time**, in a **scripted order per enemy**. This is the timer the player races against.
- Each technique belongs to a limb.
- **Casting:** once a slot is full, the enemy casts it as soon as the ring is clear (resting or not):
  - Its name is announced at the top like an attack, typed in its voice, in a purple box.
  - The enemy strikes a **pose** for the cast, fading in and out in 180ms (quicker than a story's still) (a still in `images/stills/`, set per technique). The thief's both use `thief-pose` for now. Without a pose (the beast), or when the enemy is dressed as a royale student, it keeps its art.
  - No attacks during the cast. When it ends, the technique comes online with a burst on its limb, and the next attack waits a breath.
- **Like the player's, an enemy's attack technique has a cooldown.** Its attacks come in a **rotation**; once a **signature attack** is cast, she uses it whenever it's off cooldown, woven into the rotation. Its badge darkens when it's used and drains until it's ready again, so you can see it coming.
- What techniques can do: **ward** another limb (it takes no damage), **thorns** (you take damage while holding the button), a **signature attack** (heavy ones can't be clashed by a tap), or **haste** (faster wind-ups and rests).

**Breaking:** damage dealt to a limb counts toward the enemy's HP as usual. Once that limb's technique is online, enough damage to that limb breaks it. Damage dealt before the technique is online counts only toward HP. A broken technique starts refilling from empty after a delay, and is cast again when full.

### The enemies (demo)

**Thief** (120 HP): Needle Jab from the start, then four techniques, one per limb:

| Technique | Limb | Fills | Does | Breaks at |
| --- | --- | --- | --- | --- |
| **Thousand Cuts** | left leg | 5s in, over 10s | A signature: three quick 10-damage cuts around the ring, used whenever it's off its 8s cooldown. | 24 damage to the left leg |
| **Iron Ward** | left arm | 10s in, over 10s | Wards the **right arm**: it takes no damage. | 24 damage to the left arm |
| **Crescent Cleave** | right arm | 20s in, over 12s | Her signature: a **heavy** 30-damage blow, used whenever it's off its 10s cooldown. A tap can't clash it; Evade or Parry it (or Charge into it). Blocking it costs three bars: with less, you're exhausted. | 30 damage to the right arm |
| **Bramble Skin** | right leg | 26s in, over 12s | Her defence: **thorns**, 6 damage a second while you hold the button (blocking or charging). | 24 damage to the right leg |

The two work together: the cleave comes from the arm the ward protects, so breaking the cleave means breaking the ward first.

**Beast** (70 HP, royale fauna): Snap and Swipe in rotation from the start, then:

| Technique | Limb | Fills | Does | Breaks at |
| --- | --- | --- | --- | --- |
| **Maul** | right arm | 10s in, over 12s | Its signature: a **heavy** 18-damage blow, every 12s. | 24 damage to the right arm |
| **Bristle** | right leg | 22s in, over 12s | Thorns: 4 damage a second while you hold the button (blocking or charging). | 24 damage to the right leg |

Kept in the rules but out of the demo: haste.

## The royale's inputs

- **HP:** carried in and out.
- **`ambush: 'you'`:** start with full stamina and some mana in the pool.
- **`ambush: 'them'`:** they attack from the first moment, as now.
- **`fleeable`:** a small Flee button in a corner, as now.
- **`FightOutcome`:** unchanged.

## How it's built

- **`data/battle.ts`** holds the tuning:
  - `PLAYER`: health, stamina, mana and the shatter's heal.
  - `LIMBS`.
  - `TECHNIQUES`: the loadout.
  - `ENEMIES`: each with its `techniques` script (poses included) and `castMs`.
  - The juice and `SOUNDS`.

  Every field is documented in `model/battle/types.ts`.
- **`model/battle/`** holds the rules, as plain modules tested in `tst/model/battle/`:
  - `ring`: where a tap lands.
  - `vitals`: stamina (refilling, and the gauge's segments).
  - `enemy`: technique filling, casting, wards, breaking, the attack pool, haste and thorns.
  - `duel`: the whole fight. `Duel` takes input (`pressButton`, `releaseButton`, `pressSlot`, `releaseSlot`, `flee`) and time (`tick`), and returns `DuelEvent`s.
- **`scenes/battle/`**:
  - `Battle` judges where the indicator was at each pointer event, feeds the duel, and plays its events (juice, sounds, popups, the announcements, poses and countdowns).
  - The store holds what the view shows, rounded each frame.
  - `Ring` draws the limbs, wards, hits (heavy ones thicker and darker) and a charge building.
- **`battleValidate.ts`** checks the data at Boot.
- **Desktop keys:** space is the action button, 1–4 the technique slots (Charge, Parry, Evade, Flurry).

### Details settled while building

- Committing doesn't cost anything; the stamina is paid when the button uses it.
- **Switching and unselecting** both put the one given up on its cooldown, as if it had been used. Neither while a charge is being held.
- A technique whose active is committed can't be shattered.
- Shattering also clears the active's cooldown, since it has to be infused again anyway.
- A tap still waiting to be told from a hold goes off as a tap the moment an attack is about to land, so a fast tap is never lost to the hold delay.
- Thorns hurt while the button is held as a block or a charge (not during the short wait before a hold is recognised).
