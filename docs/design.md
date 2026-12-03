# Royale — Design Doc

## Concept

```mermaid
flowchart LR
    subgraph School["School week: Sat–Thu, 2 actions a day"]
        direction TB
        S1["Spend actions<br/>classes, campus, students"]
        S2["Raise social stats"]
        S3["Build relationships<br/>gifts, hangouts, scenes"]
        S4["Variance interactions<br/>learn, influence, unlock"]
        S5["Events<br/>can cost time"]
        S1 --> S2 & S3 & S4
        S5 -.-> S1
    end

    subgraph Royale["Friday royale: one run"]
        direction TB
        R1["Random spawn"]
        R2["Move and act on the map<br/>the clock advances, other students act too"]
        R3["Fauna, loot, events, rest sites"]
        R4["Meet students<br/>fight, trade, quest, aid"]
        R5["Rest sites go out, zones shrink"]
        R6["Last student standing"]
        R1 --> R2 --> R3 & R4 --> R5 --> R2
        R5 --> R6
    end

    School -- "Intel on the match<br/>Dispositions and quests<br/>Unlocked variance, limiters" --> Royale
    Royale -- "ELO and respect<br/>Gold<br/>History and disposition changes<br/>Stars and scenes unlocked" --> School
```

```mermaid
flowchart TB
    P(("Player"))
    P --- D["<b>Disposition</b><br/>current mood: love, hate, embarrassed<br/>decides what they'll do with you now"]
    P --- H["<b>History</b><br/>remembers royale events: humiliated, spared, betrayed<br/>changes their traits and behaviour next time"]
    P --- C["<b>Constellation</b><br/>authored scenes you've unlocked together<br/>stars unlock new interactions, trades, cosmetics"]

    D --> DR["Royale: attack on sight, or trade, quests, diplomacy"]
    D --> DS["School: refuse you, or hang out, offer services"]
    H --> HR["Royale: new passives and intents<br/>e.g. beaten with big hits, takes max 20 damage a turn"]
    C --> CE["Complete it to open the endgame route"]
```

```mermaid
flowchart LR
    W["Weeks of school + royale"] --> E1["Highest ELO"]
    W --> E2["Defeat the faction leaders<br/>meet hidden conditions in a royale to make them appear"]
    W --> E3["Complete the constellation"]
    E1 & E2 & E3 --> END["Endgame route and decision"]
```

# Thesis

- **Relationships vs. power**
	- A mash-up of two genres, social sim and roguelite, in a battle royale combat school.
		- Players fight other students in a weekly battle royale to raise their ELO and status in the school. Between royales they attend school, where they raise social stats, build relationships with students, and prepare for the next royale.
		- The loops feed each other:
			- How you stand with a student decides how they meet you in the royale: fighting, trading, talking, asking for help.
			- What happens in the royale changes your relationships at school; what you do at school changes what happens in the next royale.
			- We want many flavorful interactions between the two loops.
	- Players build relationships and use them to gain power.
		- Early on, relationships and power grow together.
		- Over time they pull against each other:
			- **Prioritization.** Students' quests grow harder, some are timed, and some need conditions that come up rarely by chance. You can't do them all, so you choose whom to serve.
			- **Loot vs. diplomacy.** Fighting a student usually gives better loot than trading with them, but lowers their disposition if they wanted a diplomatic solution.
			- **Taking sides.** Students ask you to help them against another student.
			- And in the end, only one student wins the royale.
- **Variance**
	- Runs should differ wildly: different quests, different kinds of relationships with students.
	- This unlocks scenes, advances the main story (the requirements for challenging faction leaders) and adds variance to future runs, which adds variance to school life.
- **Combat** is being redesigned; the old card combat was removed.

# Structure

- **A run is one royale.** Relics and upgrades gained in a royale last for that royale only. Every royale starts fresh.
- **The campaign** is a series of weeks, each a school week followed by a royale on Friday.
	- Relationships, ELO, social stats and the constellation persist across weeks.
- **Goals**, which together open an endgame route and decision:
	- Reach the highest ELO.
	- Defeat all the faction leaders.
	- Complete the constellation.

# Setting

- Modern dark academia.
- Clans and factions who wield magic, vying for power, send their children to a military school.
	- Family clans are mostly narrative flavor, not a mechanic players deal with directly.
- The school holds a weekly battle royale that sets each student's ELO ranking and status.
- You are a poor student with no allegiance, set on becoming the most powerful. You stay unaligned.
- BDSM-style personalities and progression.
- Platform: web only for now.

# Students

- Students are the main relationships the player develops.
	- 3 factions × 6 students = 18 students.
		- Per faction: 1 leader, 2 lieutenants, 3 soldiers.
	- 8 students per royale, the player included.
- **The world moves on its own.** Students' ranks, relationships and moods are simulated in the background, whether or not the player is involved.
- **Rankings**
	- **ELO:** a student's overall standing in the school.
	- **Faction rank:** standing within their faction. *Undecided whether this system stays.*
	- As students rise in their factions they're more likely to be the final student in a royale, where they have more interesting movesets, passives and gimmicks.
- **Dimensions**
	- Clan
	- Magic archetype (their primary ability)
	- Faction, and rank within it
	- Combat
		- Relics (passives)
		- Traits
			- Passives: "takes max 20 damage a turn", "intangible every other turn"
			- Intents: "aggressive: only attacks"
- **Relationship with the player** — three parts, all describing how this student stands with you:
	- **Disposition:** their current mood toward you (love, hate, embarrassed…). Temporary.
		- Shapes both loops. If they hate you, they refuse to deal with you and attack on sight. If they like you, they offer services, hang out, and are more likely to offer diplomatic options in royales.
		- You can shift it: gifts, actions together. A student you humiliated may come for revenge next royale, but their favorite pie can calm them and make that less likely.
		- It changes which encounters you get in royales: a friendly student is more likely to show up to trade, or to ask you to defeat another student.
	- **History:** a nemesis-style memory of royale events with you: humiliated them, spared them, traded with or refused them, beat them with poison, beat you with multi-hits.
		- It changes how they fight. A student beaten with big attacks may equip "takes max 20 damage a turn", making you wear them down.
	- **Constellation:** the web of authored scenes you've unlocked together. See below.
- **Manipulating hierarchies.** Players work the factions' hierarchies to gather information and unlock the requirements for fighting faction leaders.
- Students have triggers that unlock all kinds of content: scenes, quests, variance.

# The Constellation

- Relationships aren't linear, as in most dating sims. They're dynamic and explore many different situations.
- Progress is a **constellation**: a web of stars, each an authored narrative moment the player and a student have been through.
	- One constellation holds every relationship: the player in the center, each major relationship branching out to its situations and outcomes.
	- It is both the relationship tracker and the quest tracker.
- You reach a star by meeting its conditions: "meet in combat for the first time", "defeat them with fire after spending a night together". Conditions grow more complex and niche as the relationship deepens.
- Reaching a star unlocks:
	- New stars to reach, with their own requirements
	- New interactions and trading options with that student (advantages, but never numerical ones)
	- Cosmetics: outfits, student actions, etc.
- Completing the constellation opens the endgame route.

# Royale Loop

- **One run.** You spawn at a random place on the map. The goal is to be the last student standing.
- **Time.** Moving and acting advance a clock; the other students move and act at the same time.
	- A combat takes one action slot.
	- Fights between other students are simulated off screen. Notices go out periodically saying who lost.
- **Zones.** The areas around rest sites are safe. As the match goes on, rest sites are marked to go out; students outside the safe zones take damage, which forces them into small zones and into each other.
- **The map** is a node graph, like Slay the Spire's, except you can move to any adjacent node, including ones you've visited.
	- Students fight fauna, gather resources and information, and fight each other for bigger power spikes at higher risk.
- **Length.** About 60–70 minutes for a full royale, like a Slay the Spire run. Players will often lose earlier, even in the early rounds.
	- About 3 student fights, more or fewer depending on your actions, and about as many fauna fights as a Slay the Spire run.
- **Map actions** (each costs time)
	- Investigate: yields resources. Can repeat at lower odds; traits affect the odds or find rare resources.
	- Hide: ambush students, or avoid them.
	- Scout: reveal what's at neighboring nodes.
	- Set a trap?
- **Combat:** being redesigned.
- **Events and rest sites**
	- Meet students
		- Trade: relics, potions
		- Quests: "kill this student", "get these potions". Some are timed or have rare conditions.
		- Requests for help against another student
		- Visit their tent
		- Make a bet
	- Caches: potions, gold, etc.
	- Mini-games? (like Slay the Spire's wheel or tile reveal)
	- Rest; lose or heal HP
	- Spend gold
- **Faction leaders** *(undecided)*: probably revealed like a boss when you meet certain conditions during a royale. How to make them appear may be one of the mysteries the game unveils.
- **Match variations** (differ from run to run; see Variance)
- **Losing:** your ELO drops and other students respect you less.
- **What carries to the School Loop**
	- Leftover gold
	- ELO change (win, placement or loss)
	- Relationship changes: disposition and history
		- Who won or lost against whom
		- Which moves or effects stood out in fights
		- Events, collaborations, quests
	- Stars unlocked
	- Injuries (see Time)

# School Loop

- **Meta-progression is only variance, cosmetics, indirect royale advantages (information, manipulation), or things exclusive to the school.**
	- No stat upgrades for the royale; no numerical advantage from meta-progression.
	- Unlocked variance drives unlocks, and unlocks drive more variance.
		- A student asks you to win with a certain pair of archetypes; doing so unlocks moves that fit both, which may unlock a quest that uses those moves, and so on.
- **Time**
	- A week between royales. The royale takes all of Friday, leaving 6 days × 2 actions = 12 actions.
	- Events, injuries and the infirmary can take actions away. You can cripple a student, or be crippled, and lose time.
	- Campus areas have availability; students are always at their own place, like Persona's social links, with the odd day off.
		- Mon–Thu: classes and campus activities.
		- Weekend: weekend-only actions while campus is closed, and fresh reactions to Friday's royale.
	- A slot goes to one thing: a relationship (hang out), stats, a job, or something else.
	- Events are random.
	- Players choose which variance interactions and events to prioritize.
	- (Could auto-plan the week and summarize it for players who'd rather skip it.)
- **Social stats**, in the style of Persona 4. They gate dialogue options, star requirements and actions.
- **Relationships:** hangouts earn bond toward a student's next star scene; gifts, hangout choices and scenes shift disposition.
- **Manipulating hierarchies and relationships:** lateral changes to the variance.
- **Gold:** earned in royales; spent on gifts, some school actions, and cosmetics at a shop.
- **Events**
	- Cutscenes: student scenes (relationship, sex), main story
	- Random events that shake things up
- **Variance interactions**: ways to work on the next match's makeup. *An ongoing list.*
	- Through campus activities, student interactions, and events, you can:
		- Gather information on it
		- Influence it directly
		- Unlock more of it
	- Limiters and delimiters:
		- Limiters: take curses in exchange for more ELO.
		- Delimiters: make the other students or the map deadlier.

# Variance

The pieces that make up each royale. Royale runs are built from these; the school loop is where you learn about and change them.

- **Students**
	- Who's taking part, each with their own variations
	- Where they're landing, where they're going
	- Weaknesses
	- Goals: "kill this student", "survive until round 5", "become clan lieutenant"
	- Relationships
	- Students recovering in the infirmary
- **Map**
	- Biome (like Slay the Spire's acts): loot, fauna, events, relics, and where they are
	- Archetype availability
	- Match rules: "shielded fauna"
	- End zones
- **Watchers**
	- Clan sponsors: high-ranking clan members who watch the match and grant boons (like boss relics) and quests
	- Teacher (starting relics?)
- **Quests** from sponsors, teachers and students

# Cosmetics (Dorm Room)

- Outfits
- Rewatch cutscenes
- Titles (achievements)
- Trophies (achievements)
	- Perhaps a cutscene viewer — Phia's panties
- View the constellation

# Open Questions

- Does faction rank stay as a system?
- How are faction leaders revealed and fought?
- What does losing mean beyond ELO and respect?
- Can the player spend gold during a royale, and on what?
- How the crippling mechanic works.
- Saving in the middle of a 60–70 minute royale on phones.
- How the off-screen simulation of students works, and how much of it the player sees.

# Vertical Slice

- 5 students, one school week (6 actions), one small royale.
- The royale is designed in its own session. Until it exists, Friday is a stub that writes placeholder results (ELO, gold, history) so the loop back into school can be played.

## School Sim (slice)

- **Scope:** 5 students (Rena, the witch, the thief, the knight, the mage), one week, 6 locations, 3 social stats, about 4 stars per student.
- **One screen:** the school uses the same screen as stories (and, later, battle): the stage on top shows where you are, the message box below holds what you can do there, and Friday. Every day starts on a **campus map** with each place marked and the faces of who's there: pick a place (on the map or in the list), the map zooms to it and its story says what it is, ending "Go here" / "Not now"; going takes you there. Every line in the box is an ink story: scenes, greetings, place descriptions and the briefing, so they can all react to the game. Status, the bag and intel are tabs in the menu, opened and closed with a button in the bottom-right corner. No modals. The constellation is drawn on the stage.
- **Scenes cut to black:** anything with a story (a star, a hangout scene, an activity or event with a scene) leaves the location through black, and comes back the same way. Every activity and hangout is a scene, built the same way: the choice, the cut to black, the place (`#place`), narration ("The lesson seems to go on forever. You feel yourself getting smarter."), room for choices or games, and its rewards in ink. Free activities (the shop) bring you back to the place afterwards instead of using the day.
	- **In:** the student asks to hang out, you say yes, the location fades to black. The scene's song starts in the black: every scene has music, work and stat activities included. Each kind of scene has a default song (activity, hangout, star, event); a scene can name its own.
	- **The opening order** builds tension toward the character, who is what the player is waiting for: song (in black) → the place (`#place`: background in its mood, its lights, its ambience) → narration setting the scene → a cue that someone's coming (a sound, their voice off stage) → the character.
	- **Out:** the last beat, then fade to black; in the black, the player says something like "I should get back." The rewards have played during the scene; nothing more shows. The next day's card, or the location, fades in.
	- The order is a **writing convention**, not enforced by the engine, so a scene can break it on purpose. The engine only does the black before and after.
- **Opening:** the game starts on Saturday, after an orientation royale told as a cutscene, so the first weekend has history to react to.
- **The week**
	- Sat–Thu, **one action a day** for the demo (two, morning and afternoon, may come back): 6 actions.
	- Each day opens on a card: "Six days until the royale." The day's event (and any scene that plays on its own) follows, then one more card ("Afternoon", placeholder) if anything happened. Cards play by themselves, with a sound and no music; the school's music starts when you get control. Then: the map → go to a location → hang out with the student there, or do an activity → its scene plays, says what happened and gives its rewards → next day.
	- Classes are one activity among others, open in any slot.
	- Weekends: students react to Friday's royale.
	- Events and injuries can take days away.
	- Thursday ends with a **pre-royale briefing**: everything learned about Friday's match.
- **Locations**

| Location | Open | Student | Activities |
|---|---|---|---|
| Classroom | Always | The mage, grading papers | Attend class (stat) |
| Training grounds | Always | The knight, drilling recruits | Train (stat) |
| Library | Always | The witch, keeping the stacks | Study (stat), research the match (intel on rules, biome) |
| Cafeteria | Always | Rena, at the counter | Work the room (stat), wash dishes (gold, weekdays) |
| Town | Weekends | — | Shop for gifts, part-time job (gold) |
| Dorm | Always | The thief, running a black market | Write letters (stats), rest (heals injuries, later) |
| Your room | Always | — | Nothing yet |

- **Students stay put,** like Persona's social links: each is always at one place, usually one they look after, unless it's closed or it's their day off. Shown in the list of places and on their profile.
- **Hanging out** uses the slot and earns **bond**, points toward the student's next star: given in the hangout scene's ink, by its choices. What plays:
	1. Their next star, if its conditions and bond are met.
	2. Otherwise a hangout scene from their pool they haven't seen: a short scene whose choices can change their disposition or bond, or teach you something (watching the knight spar teaches you their deck).
	3. Otherwise their hangout that repeats, which plays every time ("You go fishing with them. A good time.").
- **Going up to them:** nothing tells you beforehand that a star is ready. You go up to the student and their greeting story plays ("Oh, hey. Want to hang out?"), ending "Hang out" / "Not now"; you find out a star was ready when its scene plays. Lighting a star resets bond to 0, and (unless it played on its own) its scene plays a Persona-style rank-up as it goes: a burst of sparkles on the student and a banner, with one of their lines.
- Cold students won't hang out, and Hostile ones turn away, unless a star is ready. You find out when you go up to them; it doesn't use the slot.
- **Rewards show, like Persona:** bond going up is music notes rising from the student, with a sound and their reaction ("Man, you're right. Thanks for listening."). Gold pops up in the corner as whoever pays says "Here's your pay." A social stat is notes and a banner ("Wit up!"), and a new rank gets its own banner. The message box never shows the numbers, only the scene's own lines ("You feel yourself getting smarter.", "I won't forget this."). The data has no effects: everything a scene does (rewards, disposition, history, intel, lost days) is in its ink, said as it happens. The player's gold shows in the corner, in the pop-up's box, while the menu is open. Placeholder sound, visuals and wording, to refine.
- **Social stats:** Persona-style ranks 1–5 with points to the next rank. They gate activities, dialogue choices and stars. Placeholder names: **Nerve**, **Wit**, **Charm**.
- **Disposition:** a number in named bands.

| Band | Royale | School |
|---|---|---|
| Hostile | Attacks on sight | Avoids you |
| Cold | — | Refuses hangouts |
| Neutral | — | — |
| Warm | Trades | Hangouts (more bond) |
| Close | Quests, asks for help | Hangouts (more bond) |

- **History:** a log of royale events (`humiliated`, `spared`, `refused-trade`, `beaten-with: fire`). School reads it for weekend reactions and star conditions.
- **Gifts (paused for the demo, to revisit):** free during a hangout (not an action). Each student has loved and hated gifts that move disposition. Bought with gold in town.
- **Gold** replaces the old `spirits` currency.
- **Constellation:** a star has conditions and unlocks, and one scene lights it: a hangout with its student, or an event.
	- Conditions combine stat ranks, disposition band, other stars, history, flags and time, plus bond from hanging out.
	- Unlit stars show as dim outlines with a hint, so the constellation is also the quest tracker. A ready star looks dim too: you find out by going up to the student.
	- When a star's conditions are met, the next hangout with its student plays it (or, if an event lights it, it plays on its own at the start of a day). Playing it lights the star.
- **Events:** a small weighted pool, each with conditions and an ink scene, checked at the start of each day. Scripted events (the opening, events that light a star) happen as soon as their conditions hold.
- **Thursday night briefing:** an ink story of everything learned about Friday's match. Intel is forgotten after the royale.
- **Friday (stub):** until the royale exists, it makes up a placement, ELO, gold and history with a few students.
