# Royale — Design Doc

**Living doc:** the game as it's meant to be, kept true. How each piece is built, and what's built so far, is in the feature docs (`features/`) and the systems' living docs (`battle.md`, `ink.md`, `fx.md`); see [README.md](../README.md).

- **The duel week** ([features/004-duel-week.md](../features/004-duel-week.md), building) is the game's loop. Its numbers, generation rules and proof of concept are there; this doc keeps the shape of the game.
- **The school week and Friday's royale** were the first design. They were removed from the game (2026-12-17); their feature docs ([001](../features/001-school-sim.md), [002](../features/002-royale-slice.md), [003](../features/003-royale-arena.md)) are superseded records, and their design is in this doc's git history (before 2026-12-17).
- **Combat** is the escalating duel ([battle.md](battle.md)).

## Presentation

The game has no world to walk around, so it says which layer is the world (decided 2026-12-17):

- **The world is the stage and the text.** The stage (`src/stage/`: background, characters, foreground, lit and with FX) shows where you are and who's in front of you. The text (lines, narration) says what happens there. Together they are the place the game happens.
- **Everything else is an abstraction over that world:** choices, the HUD (health, gold, potions, relics), the corner calendar (the day and slot), the menu, rewards, the week's schedule, battle controls. They show what you can do and what you hold. They are laid over the world; they don't stand in for it.
- **What follows from it:**
	- The stage stays up. A step of the week changes what's on it (a new place, a new opponent, the time of day), like a set change, rather than swapping it for a screen of UI.
	- UI sits in the same places over the stage every time, so it reads as one layer on top of the world, not as a series of screens.
	- Something you consult, like the week's schedule, is shown over the stage, with the stage still there behind it.
	- **The text box is for flavour.** What happens in game terms (a hurt, gold, a find, a technique to pick) is shown by the game's UI, the way it is in a fight, never told in the box. Choices say what they do in a line under them. No captions explaining the UI either: the UI says it.

## The look of a fight

The controls are drawn the way the stage is lit (2026-12-23), so a fight reads as one picture:

- **Solid ink** (`#140a10`), never see-through panels or thin grey lines.
- **Light in two or three flat steps with hard edges.** No blur, no soft glow, no smooth gradients. What can be used is lit; what can't is in shadow.
- **Chunky:** edges and cut corners are one 3px block; bars and strips lean.
- **Black and white is for impact:** a held slot's snap, a big hit's impact frame. Gold is for what's held or charged.

## Concept

**A week of preparation for one duel.** On Sunday you learn who you're dueling. Monday to Friday you train, fight and take what the week offers, building toward beating that one opponent. On Saturday you fight them.

It's a Slay the Spire–style run drawn as a calendar: the week's duel master posts a schedule of overlapping sessions, and what you commit to is your path. The duel is the boss.

```mermaid
flowchart LR
    SUN["<b>Sunday</b><br/>pick 1 of 3 stances<br/>the schedule, and who<br/>you're dueling"]
    subgraph WEEK["Monday–Friday: 15 slots, morning to evening"]
        direction TB
        C1["Join a session<br/>its activities play in order"]
        C2["Training, elites, events,<br/>shop, infirmary, treasure"]
        C3["The session ends:<br/>join one running now,<br/>at its start or midway"]
        C1 --> C2 --> C3 --> C1
    end
    SAT["<b>Saturday</b><br/>morning: infirmary<br/>afternoon: the duel"]
    END["Won or lost:<br/>the run ends"]
    SUN --> WEEK --> SAT --> END
    WEEK -. "lose any fight" .-> END
```

# Thesis

- **The week builds toward one fight.** Every choice is weighed against the duel: get stronger, but arrive with enough health to win. You know your opponent from Sunday, so everything you pick is picked against them.
- **Health against power.** Training and elites make you stronger and cost health; the infirmary heals and costs a slot. Healing is scarce because it's placed on the schedule, and you only reach what's in the sessions you join.
- **Commitment.** A calendar alone doesn't make choices: if you can pick the best thing each slot, nothing is at stake. Sessions lock you in for several slots and shut out the ones alongside them, so you plan ahead and live with what you picked; how one went decides the next.
- **Losing ends the run.** Every fight risks the whole week, not only health.
- **Later: relationships against power.** The game's longer tension (raising your standing against wanting good relationships with the other students) belongs to the week-over-week loop, which is set aside for now (see "Beyond one week").

# Structure

- **A run is one week and one duel.** Everything resets after it, for now.
- **Week over week** (a campaign of weeks, what carries between them, how it ends) is open. It's set aside until one week is fun.

# The Week

The numbers and rules are in [004-duel-week.md](../features/004-duel-week.md); this is the shape.

- **Sunday:** you pick 1 of 3 named stances, then the schedule comes up, Saturday's opponent on it. The duel master's introduction is off for now (`tuning.intro`), until the week has a story around it.
- **Monday–Friday:** three slots a day, every one in a session you've joined. Between slots you're back at the schedule, and go on when you choose to, even when there's one way to go.
- **Saturday:** the infirmary in the morning, always; the duel in the afternoon. There's no Saturday evening.

## Your build

You build toward beating one opponent:

- **Stances:** things you own, of four slots each; three are equipped, changed in the menu's Stances tab between fights. They start plain; a named one has a passive (Counter, Flow, Reckless…). The first is picked on Sunday, another midweek.
- **Actions:** won as rewards and shown as cards, the same one again and again. **Each is committed to the slot it's put in:** it stays until something empties the slot, and a full slot can't be filled over. (Slots can swap places inside their stance.) You start with six, half the slots. Each can be upgraded once.
- **Injuries:** events' curses. Each fills a slot of an equipped stance, empty or not, and weakens that stance until it's treated.
- **Relics:** always on, varied effects.
- **Potions:** at most 3, used between fights.
- **Health:** 100 at most, 80 on Sunday; carries from fight to fight across the week; what you bring into the duel.
- **Gold:** won in fights, spent at shops.

## Activities

Every slot is one activity:

- **Training:** a quick fight against a beast, one HP bar. Gold and a pick of techniques.
- **Sparring** (an elite): a harder fight against another student, two HP bars. As training, plus a relic.
- **Event:** a situation with choices (ink). Anything can come of it. There are 22, each a parallel of one of Slay the Spire's Act 1 events.
- **Treasure:** another named stance, 1 of 3, with one random action in it: midweek, always.
- **Shop:** three in the whole schedule. Spend gold on techniques, relics, potions.
- **Infirmary:** heal, treat an injury, or upgrade an action. One of the three, Saturday's too.
- **The duel:** three HP bars against the opponent.

## The schedule

- **It's a war academy.** Each week the school is assigned a **duel master** (they rotate; Lorn for now), who runs the week and posts the schedule on Sunday.
- **Sessions:** the schedule is a set of sessions on the calendar, each just a run of activities over several slots. Nobody is signed up for them; the calendar alone says what's in them.
- **Sessions overlap,** so joining one shuts out the others running alongside it. Where one ends you join another running right then, just starting or midway: what's left of each is how long you'd be committed. The whole week is in view, so a pick is also about where it leaves you.
- **No choices inside.** Once you join, its activities play in order until it ends.
- **No free slots:** wherever a session ends there are others to join, so there's never a slot to pick on its own.
- **Who you fight:** training is against beasts; sparring is against other students (never your opponent). Later, the duel master may set the schedule's rules.

# Setting

- Modern dark academia: a war academy.
- Clans and factions who wield magic, vying for power, send their children to it.
	- Family clans are mostly narrative flavor, not a mechanic players deal with directly.
- Instructors come and go from the front lines and hold camps when they're back.
- Each week a duel master is assigned to the school, and you're assigned a duel against another student.
- You are a poor student with no allegiance, set on becoming the most powerful. You stay unaligned.
- BDSM-style personalities and progression.
- Platform: web only for now, played mostly on phones.

# Students

- Students are who you duel, who sign up for sessions with you, and (later) the relationships you develop.
	- 3 factions × 6 students = 18 students.
		- Per faction: 1 leader, 2 lieutenants, 3 soldiers.
- **Dimensions**
	- Clan
	- Magic archetype (their primary ability)
	- Faction, and rank within it
	- Combat: relics (passives) and traits
		- Passives: "takes max 20 damage a turn", "intangible every other turn"
		- Intents: "aggressive: only attacks"
- Students have triggers that unlock all kinds of content: scenes, events, variance.

# Beyond One Week (set aside)

Meta-progression is set aside until the week itself is fun (004's scope). These ideas from the first design still stand as direction, not decisions:

- **Meta-progression is never numerical.** It gives variance, cosmetics, indirect advantages (information, manipulation) or things of its own, never stat upgrades for fights.
- **Rankings:** ELO, a student's overall standing in the school; maybe faction rank within their faction.
- **Relationships with the player:**
	- **Disposition:** their current mood toward you (love, hate, embarrassed…). Temporary; shifted by gifts and time together. It changes what they'll do with you.
	- **History:** a nemesis-style memory of what happened between you (humiliated them, spared them, beat them with poison). It changes how they fight: a student beaten with big attacks may take "max 20 damage a turn".
	- **The constellation:** a web of authored scenes you've been through together, one web for every relationship. Each star has conditions ("defeat them with fire after spending a night together") and unlocks new stars, interactions and cosmetics. Completing it opens the endgame route.
- **Social stats,** in the style of Persona 4, gating dialogue, stars and actions.
- **Manipulating hierarchies:** working the factions to gather information and unlock fighting their leaders.
- **Goals,** which together open an endgame route: the highest ELO, the faction leaders defeated, the constellation complete.
- **Cosmetics (dorm room):** outfits, rewatching cutscenes, titles and trophies, viewing the constellation.

# Open Questions

- What carries from one week to the next, and what a campaign of weeks looks like.
- What losing a duel means beyond the run ending.
- Scouting and intel on the opponent during the week.
- Sparring's flavour beyond who it's against.
- Does faction rank stay as a system? How are faction leaders revealed and fought?
