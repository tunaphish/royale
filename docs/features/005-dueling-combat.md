# Dueling Combat

**Status:** building (the round-based duel is built, battle 0.3.0–0.6.0; enemy progression and AI are next, not yet designed)
**Lives now in:** [battle.md](../living/battle.md) holds the battle as it is; this doc is how it came to be and what's still to come.

The escalating duel, rebuilt as rounds won one at a time, with loadouts and cooldowns: a usable demo to showcase the battle system. Started before this workflow; this doc picks it up mid-way.

## Spec

### Why

- **A demo that shows off the battle.** The goal is a fight good enough to showcase on its own.
- **Anime fights escalate.** Both sides invest and grow stronger between rounds, then have to challenge each other: what is he going to use, and what do I have to counter?
- **Fewer decisions mid-round.** The battle was more fun without constant decisions, knowing what you're playing into, and it's more anime like that. The deciding happens between rounds.
- **Small rounds, constant wins.** Enemies have several small health bars, so you're always winning one and pushing toward the next.

### What it is

Numbers are starting points for tuning; the current ones are in [battle.md](../living/battle.md).

- **A fight is rounds.** The enemy has several rounds of HP. Each round is the ring combat, from the enemy's full HP; the player's HP carries across. A round ends when the enemy's HP hits 0. **You have to win every round;** if your HP hits 0, you lose the fight.
- **Loadouts, by limb.** Both sides open with 2 actives and 2 passives. One active per limb, any number of passives. Limb breaking still breaks the techniques on a limb.
- **Cooldowns on every action;** no stamina or ATB.
- **Basic actions,** so the player always has something to do, even at the start or with techniques broken: Punch (weak, medium cooldown), Block (blocks only, low cooldown), Kick (medium, high cooldown), Sprint (a resource that recharges slowly; speeds up the indicator). Actives go over them.
- **Between rounds:** a bit of battle dialogue, then the enemy takes up another technique (shown, for now), and the player reworks their loadout.
- **One skill in particular is dangerous,** so you need to protect against it.
- **Enemies have their own rotations** of attacks, and big attacks on long cooldowns.
- **Enemy progression and AI (to design):** how an enemy decides in a round and grows between rounds, so each one is a fun character to fight against. Ideas from the dump: temporary power-ups for a round, plays that cost temporary power, switching rotations (a less aggressive one, maybe randomized), and picks shaped by how you fought before.

### Not in it

- **Technique progression** (temporary power spikes, limited uses like "Kamui twice per combat", metascaling, potions between rounds): its own idea, in the owner's notes.
- **Picks driven by personality or a nemesis,** and hiding the enemy's pick: later.

### Done when

For the showcase demo:

- **play:** from the main menu's Battle, fight an enemy through every round: win by winning them all, lose when your HP hits 0. *(built)*
- **play:** between rounds the enemy talks, takes up a technique you can see, and you rework your loadout. *(built)*
- **play:** the enemies play differently from one another, and at least one is a fun character to fight against: its AI and how it grows over the fight make the rounds feel like an escalating anime fight. *(open: enemy progression and AI)*
- **test:** the rules are tested in `tst/model/battle/`, and Boot checks the battle data. *(built)*

## Design

**Built so far:** how the round-based duel is built is in [battle.md](../living/battle.md) ("How it's built").

**Next:** enemy progression and AI isn't designed yet: `/feature-2-design dueling-combat`.

### Open questions

- **Which enemy shows off the AI** in the demo: a new character built for it, Rena deepened, or all four?
- **Which AI ideas are in:** temporary power-ups for a round, one dangerous skill to protect against, switching rotations mid-fight, picks shaped by how you fought before?
- **Who the demo is for:** playtesters on phones, you, or a pitch or video? It decides how rough "done" can be.
- **How many rounds:** the dump says 5, then "seven rounds or whatever"; the battle has 3.
- **Deathblow:** "crit zones moved to the end of the hit zone, but doubled in size" isn't built (Deathblow needs a crit band, 3° at a limb's centre). Still wanted?
- **Is technique progression part of this feature,** or its own once this one's done?

## Plan

Built before this workflow, a battle patch at a time ([battle-changelog.md](../living/battle-changelog.md) has the details):

1. ✓ **0.3.0–0.3.6 (2026-12-14–15):** rounds, the opening pick, preparing between rounds, player passives, cooldowns on every active; stamina, ATB and the base action removed; the enemy talks and reveals its pick between rounds.
2. ✓ **0.4.0–0.4.3 (2026-12-15):** basic actions on every quadrant; passives back in the pick; any technique between rounds; one file and a behaviour block per enemy; every enemy effect its own module.
3. ✓ **0.5.0–0.5.1 (2026-12-15):** the first enemy AI: moves by condition and weight, aim, picks by pool, weights and counter; heals; narrowed fights for the duel week.
4. ✓ **0.6.0 (2026-12-15):** mana fields techniques a round at a time.
5. **Enemy progression and AI:** not planned yet; after its design.

## Playtests

Earlier findings from play, before `/feature-5-playtest`, are under Decisions.

### 2026-12-17: the thief, before playing

- **Played:** nothing yet. Picked up to tune the thief's fight, battle 0.6.4.
- **Notes:**
  - The testing values (rounds of 1 HP, Punch 0.3s) make the AI impossible to judge.
  - "She should be frenetic. Lots of attacks."
  - Enemies shouldn't deal with costs: "they just add whatever they wanna add or do", one technique each time; decision making for what they pick comes later.
  - She starts with Thousand Cuts, Needle Jab and one passive; the cuts bunched closer together, not spread at random.
  - A scripted progression: Momentum to start; round 2 a basic technique that narrows her hit zones, so clashes and blocks are harder; round 3 Thousand Cuts grows (renamed: Hundred Cuts, 3 cuts → Thousand Cuts, 5).
  - "I actually hate Frenzy, remove it."
- **So:**
  - Tuning: test values reverted (0.6.5).
  - Rule: enemy mana removed; Narrow, Razor Edge, Hundred and Thousand Cuts, the thief's set picks; Frenzy stored (0.7.0). The upgrade needed no new rule: an active already replaces the one on its limb.
  - Narrowing makes clashes, Evade and Parry harder; Block and Shield don't depend on where a blow is, so it doesn't touch them.
  - Next: the owner plays the thief through all three rounds.

## Decisions

- **2026-12-14 (0.3.0):** 5 rounds of 80 HP; the opening pick is 2 actives and 2 passives; between rounds the player takes one of three offered at random, and can shatter a limb to heal, as the dump says.
- **2026-12-14 (0.3.3):** rounds 5 → 3.
- **2026-12-15 (0.4.0):** basic actions as the dump's Basic Actions: Punch, Block, Kick, Sprint, one per quadrant; actives go over them.
- **2026-12-15 (0.4.1):** between rounds, any technique can be taken, instead of a random three.
- **2026-12-15 (0.5.0):** the enemy picks from its own pool, by weight or by countering the player's loadout, instead of from every technique; Rena always takes Iai before round 3.
- **2026-12-15 (0.6.0):** mana replaces taking one technique a round: each side gets an income before every round and fields what it can afford, carrying the rest over. Shattering a limb to heal is gone; Second Wind is the only heal between rounds.
- **2026-12-16:** this doc started mid-feature, from the brain dump below; the built part is recorded above, not re-specced.
- **2026-12-17 (0.7.0):** enemies have no mana: they field everything they own and add one technique between rounds; how they choose is for the enemy progression and AI design. The thief's progression is scripted (Momentum, then Razor Edge, then Thousand Cuts). Frenzy is out (stored).
- **2026-12-17 (0.10.0):** Limbs, breaking and cooldowns are replaced by [006 Open Guard](006-open-guard.md): dynamic hit zones, one ATB bar, whittling clashes, enemies that spend.

## Brain dump

> **Not current.** The raw idea this feature started from, as the owner wrote it, kept for the owner to look back on. The sections above replace it: don't build from it or keep it in step.


> Goal is to get a usable demo to showcase the battle system
### Power
#### Highdeation
- Some kind of system where you have to decide where to invest into. You both invest and grow stronger in some way and the. You have to challenge each other. Issue is finding natural rounds?  Okay so abilities are on cooldown you could temp if you need to win a round for some reason. Use a potion for this next set of health. 
- Each limb can take one active action. On cooldown. But how long are fucking rounds. What’s he gunna use and what am I Finn have to try and counter. Do I switch what active actions I have. He is going in a certain build. 
- Behavior from before will effect how they spec. You gotta fight him multiple times. 
- You’ll have to go multiple rounds with the same student. And then it starts to seriously effect your build. Mid fight it gives you options for fighting him. And then these become things you invest into. 
- The issue is still natural rounds. Perhaps just seconds? I want some kind of goal to pursue. 
- Actually you have to win every single fucking round?  They have small health bars so you’re constantly winning and gaining experience. 
- Because battle was more fun when I wasn’t making those fucking Decisions and I know what I’m playing into and it’s way more anime like. 
- ==Okay so they might straight up make plays that cost temp power.== Perhaps rounds really do all need to be won. 
- It changes goals per round. Perhaps health is just held in rounds. 
- ==One skill in particular is dangerous so you need to protect against it. ==
- I can think about body limbs later. 
	- You can sack limbs in between rounds but it leads to the fear that you aren’t scaling fast enough. You can select your ulterior and shit. 
- Okay so enemies and you work on the basis of a countdown. And you gotta watch for all that shit. Then you gotta just remember what techniques are on which limbs. Anyways your shit are all just on countdowns for whenever you need them. Evade is good and quick. And block. Maybe you get more lmao. Cuz what the fuck does block do. It last until you let go I suppose. So no universal. 
	- Okay so there’s some kind of economy. Okay there is limited mana. Okay so your progressively shitting out just like one technique? 
- Perhaps she switches to a less aggressive rotation. So you have a rotation as well. Of attacks. Or they can be used for both. Okay so what about big ass attacks from the enemy. Ok your big ass attacks have high cooldown. And you gotta commit to triple strike but it’s straight up just weak as fuck. But you can continue to empower it as rounds go on. Would you want to stall? I don’t think so. 
	- Anyways. I think intrinsically you’re going to get pinged. 
- ==Death blow. Moved crit zones to the end of the hit zone but doubles their size. ==
- You get a pick 3 in the middle of battle. 
	- Perhaps I’ll randomize what rotation she gets. 
	- Fuck this fighting system is mad cool. Gotta keep thinking it through. Make it more anime like. 
- Seven rounds or whatever. 
- temp actions (enemy gunna do a temp power up for this round) 


#### Rule Breakdown 
- Combat is going to go under a significant refactor 
- Enemies now have several "rounds" of HP.
	- At the beginning of combat the enemy and player will select 2 passives and 2 actives to start combat.
		- They're all associated with limbs still
		- Players and enemies can have one active action per limb 
		- You can have multiple passives though
	- Each round is the combat we have now with signficant changes
	- Add cooldowns on all actions
	- Remove Stamina/ATB 
	- Remove the basic action (attacking and blocking)
	- A round ends when the player brings enemy health to 0
	- If player health goes to 0 they lose combat
	- I think we'll still have limb breaking to break techniques associated with limbs
- After each round there will be a bit of battle dialogue
	- The enemy will select another technique (from a variety of techniques)
		- (this may be motivated in the future by a variety of things like the character's personality, or some kind of nemesis )
		- (also debating on having this be hidden but let's show it for now)
	- Players will also select another technique 
		- Right now we will do from a random select 3 from all available actions
	- Players will also have the option at this point to shatter a limb's techniques to heal
- Players must win all rounds to win combat 
	- 5 rounds to start

### current issues
- next steps for required combat ideation
- [x] descriptions of actions
- [x] review existing actions and movesets in context of current battle system
- [x] Player Progression and Passives
- [ ] Enemy Progression and AI
- [ ] Design Technique Progression
	- Temporary Power Spikes
	- Limited Usages "I can use Kamui Twice"
	- Metascaling 

#### Basic Actions
- Thinking about giving player 4 basic actions so they always have something to do. 
	- Even if limbs get shattered and they don't have techniques or at beginning of combat
	- Go ahead and give these actions to players in beginning of combat
	- They can then select two active techniques to replace two of the basic actions
- Players should have 4 basic actions
	- Punch - Weak Attack, Medium cooldown
	- Block - Only blocks attacks, no damage, low cooldown
	- Kick - Medium Attack, High Cooldown
	- Sprint - Resource based instead of cooldown, low recharge rate, speeds indicator

### Enemy AI and Modeling
- First I need to understand how enemies are even modeled in the first place... 
- Create a fun character to fight against... Let's 
