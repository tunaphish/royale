# Battle: escalating duels

The ring battle, rebuilt around one idea: **fights escalate like an anime fight.** They open with plain blows traded back and forth. Then both sides weave in techniques, one at a time, and the power climbs.

This replaces the ATB version of `scenes/battle/`. The royale keeps calling it through `BattleData`.

## Proof of concept scope

- Two test enemies (the thief and the knight) with scripted escalations, and one fixed player loadout.
- **Four techniques for the player; four each for the thief and the knight, two for the beast.** No player passives for now.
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

**One action button** sits at the very bottom of the screen, with no text: its border says what it does (blue blocking, gold with a technique on it). **Stamina is the ATB gauge, and it's the button's background**, as the prototype's gauge: three segments filling one after another (2.5s a bar, after a 0.5s pause), lighting up when full, starting empty; what a tap paid flashes hollow.

- **Tap** to attack where the indicator is.
  - It costs a bar, hit or miss.
  - The angle is read at the moment of the *press*, so taps stay precise. Whether it was a tap or a hold is decided at release or after a threshold (~150ms).
  - A hold doesn't attack.
  - Plain blows are weak on purpose (4, 8 on a crit): the damage is in the techniques.
- **Hold** to block.
  - A blow that lands while blocking costs **stamina instead of HP**: a bar per 10 damage, paid in full even into debt. Blocking a big blow you can't afford leaves you **exhausted** (below), and the block drops.
  - **Blocking costs progress:** while you hold, the Skill timer stops filling and drains half a second a second, and each blow blocked takes a second off it. Holding costs no stamina, but it pauses the ATB refill. Blocking is safe, and costs both stamina and Skill.
- **Stamina** refills over time, except while blocking.
- **Exhausted (ATB debt, as the prototype had it).** A tap goes off whatever the gauge holds, even if it costs more than there is: the gauge goes below zero and you're **exhausted**. Exhausted, blows (and thorns) do **double damage**, and you can't tap or block until the gauge climbs back to zero (it refills at the same pace). The debt shows red from the left on the gauge. A tap while exhausted only plays the "short" sound.
- A **miss** costs stamina.

**Enemy attacks** work as before: an announced action whose hits appear on the ring as arcs with a countdown. They start out simple and get more complex as the enemy's techniques come online.

**Clash:** tapping while the indicator is inside an incoming attack's arc meets it: the attack is cancelled, and **what your blow didn't cover spills over as stamina**: the attack's damage less your blow's (× a clash factor: 1 for a plain tap), at a bar per 10, as blocking costs, into debt if need be.

- A tap (4) into Needle Jab (10): 0.6 of a bar spills over. Into Crescent Cleave (30): 2.6. A full Charge (40) into the Cleave: nothing.
- **There are no weights:** a blow's damage is what makes it big. Big blows cost more to clash or block; they're drawn thicker and darker (`BIG_HIT`, 20 damage or more).
- **Crit zones:** every enemy hit has one, a pale gold band down the middle of its arc, 3° wide like a limb's crit band (`attackCritWidth`). A defensive tap there is a **crit**, and it cancels the downside: a crit clash spills nothing, however big the attack; a crit evade gives its bar back. (Later, crits can add positive effects too.) Blocking isn't aimed, so it can't crit.
- **Clash vs block:** a clash takes aim, can meet a blow early in its wind-up, leaves your thumb free and the refill running, and pushes the Skill timer forward; a block takes no aim, covers every blow while it's held, and costs Skill.

**Player limbs:** enemies don't target a limb on the player. The player's technique quadrants are the parallel to the enemy's limbs.

## Techniques (the player)

Above the action button are the **technique slots**, one per quadrant (arms on top, legs below).

- **Techniques start disabled. A timer enables them, one at a time:** the **Skill** bar under HP fills over 25s on its own, and **good plays push it forward**: a hit +1s, a crit +2.5s, a clash +2.5s, an answer (a parry, an evade, a sweep) +3s, breaking an enemy technique +4s. Every blow counts, free follow-ups and counters included. At an average pace that's about one every 19s, level with the enemy; playing well gets them sooner. When it's full, the techniques that can be enabled pulse, and a tap on one enables it. The timer then starts over. Unlocks don't stack: a full timer waits.
- **Once enabled**, it's ready to use:
  1. Tap the slot to **commit**: the action button's next tap (or hold, for Charge) is the technique. **Committing pays its cost in ATB bars, there and then** (into debt if need be, as the prototype's ATB did); using it costs nothing more. Nothing can be committed while exhausted, but one already committed still goes off.
  2. There's no timeout. Tap the committed technique's slot again to **unselect** it, or tap another ready one to **switch** to it. Either way the one given up is just dropped, with nothing refunded.
  - **A committed technique says what tap and hold do.** Charge uses the hold; the others only the tap, so holding does nothing while they're on the button: **no blocking with a technique committed**.
  4. Once used, the button returns to normal, and the technique stays enabled. **There are no cooldowns:** stamina is the price, so it can be committed again as soon as there's the stamina. Switching pays again; unselecting refunds nothing.
- Some techniques change the indicator's speed while they're committed, as the prototype's actions did.

### The loadout (demo)

| Technique | Quadrant | Indicator | What it does | Cost (bars) |
| --- | --- | --- | --- | --- |
| **Charge** | right arm | speeds up | Hold to charge (2s to full; no drain, it's paid for), let go to strike: a big blow of 8–40 (+10 on a crit), building **exponentially** (weak if let go early, steep at the end). The indicator speeds up the same way, 120 to 360°/s, so a big one is hard to aim. Into an arc it's a clash, and a big one spills nothing. | 1 |
| **Shield** | left arm | normal | Hold: shield, the moment the button goes down. Like a block, but a blow blocked costs **half the stamina** (a bar per 20 damage: Crescent Cleave 1.5 instead of 3), and the Skill timer keeps filling (no drain). Ends when let go. | 1 |
| **Evade** | left leg | 200°/s | As the prototype's: tap inside an attack's arc and that blow misses, **however hard it hits**; in its crit zone, the bar comes back. A flat bar, where blocking costs a bar per 10 damage: the answer to big blows. No damage. Outside any arc it's a miss. | 1 |
| **Triple Strike** | right leg | normal | Commit for 3 free taps, anywhere: each lands where the indicator is, a light blow on a limb (3, 6 on a crit) or a clash at **three times** its damage in an attack's arc (a cut of Thousand Cuts barely spills). Unselected when the three are spent. | 1 |

### Stored techniques

**Techniques are never deleted when new ones are tried: they're stored** (`STORED_TECHNIQUES` in `data/battle.ts`). They still work, Boot still checks them, and the tests still cover them; moving one into `TECHNIQUES` (on a free quadrant) equips it.

| Technique | Quadrant | Indicator | What it does | Cost (bars) |
| --- | --- | --- | --- | --- |
| **Sunder** | right leg | normal | Tap a limb: a light blow, 4 (8 on a crit), that counts **triple toward breaking** the limb's technique. Weak for HP, strong for undoing her escalation. | 1 |
| **Parry** | left arm | 280°/s | Tap inside an attack's arc: cancels it **outright, however hard it hits**, deals no damage, gives its 2 bars back. Outside any arc it's a miss, and the bars are spent. | 2 (back if it lands) |
| **Flurry** | right leg | slows to 30°/s | Tap a limb: 3 damage (6 on a crit), and the indicator slows. **Every tap while it's still in that zone hits again, free**: no stamina. It ends, and cools down, when the indicator leaves the zone. Every hit counts toward breaking that limb's technique. A miss or a ward uses it up. | 1 |
| **Deathblow** | right leg | slows to 80°/s | Tap on a crit band: 28. Anywhere else, even on a limb, is a miss. | 1 |
| **Sweep** | left leg | normal | Tap: clears every attack on the ring. | 2 |
| **Riposte** | right leg | normal | Hold: block as usual, and every blow blocked strikes back at the limb nearest it for that blow's damage. Ends when let go. | 1 |

## Health and shattering

**The player has 60 HP**, and blows take it straight off.

**Shattering** is the player's only heal:

- **Hold an enabled technique's slot** for half a second to shatter it. The slot's background shows the shatter building, so it can't happen by accident.
- A shatter **heals 20 HP** (up to the most), and the technique is disabled.
- It takes an unlock to enable it again (no lockout on top: the unlock is the cost).
- This is where the tension lies: healing now costs a technique, and the next unlock makes you choose what to rebuild first.

**A slot's taps and holds:** a tap enables a disabled technique (with an unlock ready) or commits an enabled one; holding an enabled one shatters it.

## The enemy's escalation

- **The enemy's techniques come on a simple timer** (`techniqueMs`: the thief's 19s, about the player's pace at average play). Each time it fills, the enemy casts the **next technique in its script**; the timer starts over at the cast. So they come a tick apart, never bunched. This is the timer the player races against: playing better than average gets the player's techniques sooner.
- **A script can have some chance in it:** give its techniques a `stage`, and they're cast stage by stage, lowest first, in a random order within a stage (the knight: armor first, then the other three shuffled). Without stages, the order they're listed in.
- **Online techniques show as icons** beside their limbs (`icon` in the data), with no fill or cooldown shown; nothing shows before they're cast.
- Each technique belongs to a limb.
- **Casting:** once the timer is full, the enemy casts as soon as the ring is clear (resting or not):
  - Its name is announced at the top like an attack, typed in its voice, in a purple box.
  - The enemy strikes a **pose** for the cast, fading in and out in 180ms (quicker than a story's still) (a still in `images/stills/`, set per technique). The thief's both use `thief-pose` for now. Without a pose (the beast), or when the enemy is dressed as a royale student, it keeps its art.
  - No attacks during the cast. When it ends, the technique comes online with a burst on its limb, and the next attack waits a breath.
- **Like the player's, an enemy's attack technique has a cooldown.** Its attacks come in a **rotation**; once a **signature attack** is cast, she uses it whenever it's off cooldown, woven into the rotation. Its icon doesn't show the cooldown.
- What techniques can do: **ward** another limb (it takes no damage), **thorns** (you take damage while holding the button), a **signature attack** (big ones cost more to clash or block; one with **super armor** can't be clashed), **haste** (faster wind-ups and rests), **armor** (limbs take less from every blow), a **stance** (blows are parried and countered while it's up), or **momentum** (it speeds up with every blow you don't answer).

**Breaking:** damage dealt to a limb counts toward the enemy's HP as usual. Once that limb's technique is online, enough damage to that limb breaks it. Damage dealt before the technique is online counts only toward HP. A broken technique goes offline, to the **back of the queue**: it's cast again on a later tick of the timer.

### The enemies (demo)

**Thief** (120 HP): Needle Jab from the start, then a technique every 19s, in this order, one per limb:

| Technique | Limb | Cast at (about) | Does | Breaks at |
| --- | --- | --- | --- | --- |
| **Thousand Cuts** | left leg | 19s | A signature: three quick 10-damage cuts around the ring, used whenever it's off its 8s cooldown. | 24 damage to the left leg |
| **Iron Ward** | left arm | 38s | Wards the **right arm**: it takes no damage. | 24 damage to the left arm |
| **Crescent Cleave** | right arm | 57s | Her signature: a big 30-damage blow, used whenever it's off its 10s cooldown. Clashing it with a tap spills 2.6 bars, blocking it costs 3; Evade (a bar), a full Charge, or Parry answer it cheaply. | 30 damage to the right arm |
| **Bramble Skin** | right leg | 76s | Her defence: **thorns**, 6 damage a second while you hold the button (blocking or charging). | 24 damage to the right leg |

The two work together: the cleave comes from the arm the ward protects, so breaking the cleave means breaking the ward first.

**Knight** (120 HP): Pommel Strike (10) and Shield Bash (14) in rotation, fewer and heavier than the thief's, with longer gaps. Then a technique every 19s: **Plate Armor** first, then the other three in a random order. Her techniques all use `knight-pose`.

| Technique | Limb | Does | Breaks at |
| --- | --- | --- | --- |
| **Plate Armor** | left arm | **Armor** on two limbs, picked at random each time it's cast (a steel band inside them on the ring): every blow on them does 3 less, never below 0, and only what gets through counts toward breaking. A plain tap does 1, a Triple Strike cut 0; a Charge barely notices. | 24 damage to the left arm |
| **Oathblade** | right arm | Her signature, a 24-damage blow every 11s with **super armor**: a blow into its arc doesn't clash, it goes through to the limb under it at **half damage** (before armor), and the Oathblade still lands. A Charge too. Evade, a block or Shield answer it. | 30 damage to the right arm |
| **Vigil** | right leg | A **counter stance**, taken in place of an attack whenever it's off its 14s cooldown: announced like an attack (blows land as usual until it's up), then up for 3s, its name held at the top and a steel-blue ring around the ring. Every blow on a limb is **parried** (no damage) and she strikes back where it landed: **Riposte**, 12 damage, 0.9s wind-up; one on the ring at a time. A **full Charge breaks the stance** and lands. Breaking Vigil ends it too. | 24 damage to the right leg |
| **Momentum** | left leg | Every blow of hers you don't clash or answer (it hurts, or you block it) is a stack, up to 3, shown on its badge: each makes her wind-ups and rests 10% shorter. A clash, an answer or breaking any of her techniques takes them all away. | 24 damage to the left leg |

She's a wall: light blows and clashing don't work on her, big blows and answers do. Armor makes taps useless, super armor makes clashing useless, Vigil punishes swinging blind, and Momentum punishes sitting behind a block.

**Beast** (70 HP, royale fauna): Snap and Swipe in rotation from the start, then a technique every 22s:

| Technique | Limb | Cast at (about) | Does | Breaks at |
| --- | --- | --- | --- | --- |
| **Maul** | right arm | 22s | Its signature: an 18-damage blow, every 12s. | 24 damage to the right arm |
| **Bristle** | right leg | 44s | Thorns: 4 damage a second while you hold the button (blocking or charging). | 24 damage to the right leg |

Kept in the rules but out of the demo: haste.

The main menu has a **Battle** (the thief) and a **Battle: Knight**; `?scene=Battle&enemy=knight` in dev.

## The royale's inputs

- **HP:** carried in and out.
- **`ambush: 'you'`:** start with an unlock ready: a technique can be enabled at once.
- **`ambush: 'them'`:** they attack from the first moment, as now.
- **`fleeable`:** a small Flee button in a corner, as now.
- **`FightOutcome`:** unchanged.

## How it's built

**One shape for every action.** The base action and every technique are `ActionDef`s (`model/battle/types.ts`):
- **A tap:** a **blow** (`damage`, `critDamage`, `clashFactor` (0 passes through arcs), `breakMultiplier`, `critOnly`) or an **answer** (cancel one attack or `all`; `refund` its cost `always`, on a `crit`, or `never`; `look` is only presentation).
- **A hold:** a **guard** (`cost` × the stamina per damage, `drainsSkill`, `counter`) or a **charge**.
- **An optional `indicatorSpeed`.**
- **Rules for a press:** with only a hold, it starts the moment the button goes down; with a tap, a press held `holdMs` is the hold, or nothing if there's no hold.

The base action is `PLAYER.action` (tap: a blow that clashes; hold: a block). A technique is an action plus a `limb`, a `cost` (paid on commit) and `uses`:
- **`once`:** one tap or one hold.
- **`taps`:** a number of taps.
- **`zone`:** the first blow must land on a limb; then free taps while the indicator stays in that zone.

Committed, a technique's tap and hold replace the base action's, and anything it leaves out does nothing. Every technique, stored or equipped, is built from these parts. A technique tier would be data that changes these fields.

**One rule each:**
- **Skill:** every blow that lands (crit instead of hit), clash, answer and break pushes the Skill timer, free follow-ups and counters included.
- **Crits on attacks:** a clash in the crit zone spills nothing; an answer refunds on a crit if it says `crit`.
- **Exhaustion:** the base action can't start (tap or guard), and nothing can be committed; whatever is already on the button still works; a guard drops when a blow leaves you exhausted (a technique's is spent).

**Where things are:**
- **`data/battle.ts`** holds what the game is: `PLAYER` (health, indicator speed, the base `action`, `stamina`, `skill`, `attackCritWidth`, `shatter`), `LIMBS`, `TECHNIQUES` (the loadout) and `STORED_TECHNIQUES`, `ENEMIES`, and `HIT_STOP_MS` (how long each kind of moment freezes the battle: timing, not a look). Every field is documented in `model/battle/types.ts`.
- **`data/battleLook.ts`** holds how it looks and sounds: the juice of each moment (FX, sound, shake), one-off `SOUNDS`, colours, ring flashes, and popup styles.
- **`data/battleText.ts`** holds every word on screen (`BATTLE_TEXT`), popups included. The font draws `·` and `×` as hearts and has no `−`.
- **`model/battle/`** holds the rules, as plain modules tested in `tst/model/battle/`:
  - `ring`: where a tap lands.
  - `vitals`: stamina refilling, and the gauge's segments.
  - `enemy`: the enemy's side (`Enemy`).
  - `duel`: the player's side and the fight (`Duel`). It takes input and time and returns `DuelEvent`s, and says how the screen looks (`slotView`, `buttonMode`, `loadout`).
  - `view`: how the duel looks, worked out from it (`BattleViewModel`): the ring's geometry, where countdowns and badges sit, which announcement shows and how much has typed, the limbs' look. It keeps its objects and changes them in place, so a frame where nothing changed allocates nothing.
- **`scenes/battle/`**, one job each:
  - **`Battle`** (the scene) orchestrates. It judges where the indicator was at each pointer event and feeds the duel input and time, holding still through hit-stops. It hands the duel's events (moments) to the stage, copies the duel's state and its view model to the store every frame, and handles the fight's start and end.
  - **`battleStore`** holds state only. React's part is observable and rounded; the ring's per-frame values are plain. Moments aren't stored.
  - **`battleStage`** (`BattleStage`) is all the Phaser presentation, and it's dumb. Each frame it draws what the store says: the ring (`Ring`), the indicator's light, the enemy's shake, the announcement's voice blips. It plays the moments it's handed: FX, flashes, sounds, the enemy's pose, and **popups, drawn in Phaser**. It decides only how things look, and writes nothing back.
  - **`BattleView`** (React) is the HUD, and it's dumb too: it reads the store (never the duel).

**Clocks:** a hit-stop freezes the duel, so everything drawn from battle time (the ring, its flashes, the countdowns, the announcement) holds still. Impact feedback (popups, the enemy's shake, FX) plays through it, on Phaser's clock, which stops when the game does. The hit-stop's end is on `performance.now()`, the clock pointer events use, so a tap during one is judged where the ring froze.

```
pointer/keys → Battle (scene) ⇄ Duel + Enemy (rules)
Battle → state each frame (Duel + BattleViewModel) → BattleStore → BattleView (React) · BattleStage (Phaser)
Battle → moments (events) → BattleStage
```
- **`battleValidate.ts`** checks the data at Boot, every technique's parts included.
- **Desktop keys:** space is the action button, 1–4 the technique slots, in the loadout's order (Charge, Shield, Evade, Triple Strike).

### Design decisions

- **Crits are luck for now, on purpose.** The 3° band at the centre of a limb is too small to hit by skill at the normal speed; builds will bring skill into it later.
- **Techniques changing the indicator's speed is the point:** each one is its own rhythm (Parry 280°/s, Evade 200, Charge ramping up, Flurry 30, Deathblow 80). Don't flatten them.
- **No guard break and no shatter lockout:** exhaustion already punishes running out of stamina, and an unlock already costs a shattered technique.
- **No technique cooldowns:** stamina, paid on commit, is the one price; each action is built for its own situation instead (Evade's flat bar beats blocking a big blow, which costs a bar per 10 damage). High damage is earned by difficulty, as with Charge.

### Details settled while building

- Committing doesn't cost anything; the stamina is paid when the button uses it.
- **Switching and unselecting** drop the one given up, refunding nothing. Neither while a charge is being held.
- A technique whose active is committed can't be shattered.
- A tap still waiting to be told from a hold goes off as a tap the moment an attack is about to land, so a fast tap is never lost to the hold delay.
- Thorns hurt while the button is held as a block or a charge (not during the short wait before a hold is recognised).
