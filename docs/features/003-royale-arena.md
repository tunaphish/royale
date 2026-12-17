# Royale Arena: the Old Campus

**Status:** superseded by [004-duel-week.md](004-duel-week.md) (2026-12-17): the duel week replaced the royale, and the royale was removed from the game.
**Lives now in:** nothing current. The code, `royale.md` and the royale's stories are in git history (before the commit that removed them); Battle's inputs are in [battle.md](../living/battle.md).

Friday's royale on one hand-made arena, learned over every week's run. It supersedes the generated map in [002-royale-slice.md](002-royale-slice.md). Numbers are starting points for tuning, not decisions.

## Spec

### Why

The current royale is a tactics layer on top of a narrative game:

- **Too many choices that don't matter.** About ten verbs a turn (move fast or carefully, stay, scout, hide, investigate…), most of them bookkeeping.
- **It doesn't look like the rest of the game.** School is a stage, a line and two to four choices. The royale is a map and a menu.
- **A generated map can't be learned.** Rows of nodes that change every run never become a place.
- **Meetings are accidents,** so nothing set up early in a run pays off later.

### Goals

- **Two to four choices at any moment,** each one interesting.
- **Every place plays like a School scene:** cut to black, the stage lit for the place, narration, choices in ink.
- **One hand-made arena, learned over dozens of runs** (one run per school week). What you know about it opens new routes and new choices, as in Outer Wilds: knowledge is the progression.
- **The same place, different every time,** depending on the week, the run, who's there, what you know and where the story is.
- **The battle royale:** a closing circle, a cast that thins out where you can't see it, meetings that get likelier as the run goes on, choices that come back later in the run.
- **Threats come from students and the arena only.** The school never steps in directly; it arranges the conditions.
- **Keep what works:** the run as plain data in the save, Battle's inputs and outputs, results and ELO, School handing off to Royale and back.

### The Old Campus

The school's original grounds, sealed off decades ago (the official story: a fire, "structural concerns") and repurposed for the royale. Dark academia, gone to seed: overgrown cloisters, dust sheets, old lamps, the river through the middle.

- **The week's places have old twins.** The player spends the week in the real campus and on Friday walks through its older, darker double: the old library, the old dormitory, the refectory, the fencing hall.
- **The lamps hold the old campus together.** They run on the magic leaking up from under it, and they're fickle. Which passages are lit changes week to week, and wings go dark during the run.
- **Past cohorts left marks:** carvings, notes in desks, graffiti from earlier royale classes. They're a source of knowledge, and of clues toward the ending's reveal.

#### Places

Twelve places, in four wings. Names and roles are a starting point.

| Place | Wing | Role |
|---|---|---|
| **Cloister** | Centre | The hub. Many passages, nowhere to hide. |
| **Bell tower** | North | Landmark and lookout. One stairwell: a choke point. The bells ring from here. |
| **Chapel** | North | Quiet, central-north. Where people hide and rest. |
| **Old library** | North | Loot and knowledge: records, carvings. Twin of the library. |
| **Old dormitory** | West | Many small rooms: good for hiding, bad for being found. Twin of the dorm. |
| **Refectory** | West | A big open hall. Twin of the cafeteria. |
| **Fencing hall** | West | Fights here feel staged. Twin of training. |
| **Footbridge** | River | *The* crossing over the river. The main choke point. |
| **Boathouse** | River | The water: the boat is a secret route. |
| **Greenhouse** | River | Overgrown. Fauna and herbs (potions). |
| **Boiler room** | Under | The lamps' mechanism. Hard to find. |
| **Headmaster's house** | Under | Locked. The truth layer: traces of who runs the match. |

- **Passages** join places: about 18, so each place has 2–3 exits.
- **Choke points** (the footbridge, the bell tower's stair) are the only way across or up, so they force meetings.
- **Secret passages** (the steam tunnels, the old drain, the roof walk, the boat) are hidden until learned. They're always dark, but other students don't know them either.
- **Mechanisms** change other places: the boiler room relights or cuts a wing; opening the sluice floods the boathouse passage; ringing the bell early draws everyone toward the tower.

### The lights

The lights are the map's variety and the closing circle at once.

- **This week's lights:** each week, a seeded pattern lights about two thirds of the passages. Lit passages are the open routes; dark ones are still usable, at a cost. The same places make a different network every Friday.
- **The bells (the circle):** every few beats the bell tower rings, and a voice announces which wing goes dark **at the next bell**. When a wing goes dark, its places and passages go dark. The order is seeded and different each week.
- **The final place:** one place, picked by seed and hidden until the last bell, stays lit at the end. Everyone left converges on it.
- **On screen:** the stage really darkens as a wing goes out, using the moods and light FX that already exist (`#light`, lamps and lanterns as light FX).

#### What the dark does

- **You're blind.** No lookout, and you don't see who's at a dark place until it's too late. Ambushes go both ways: you can lie in wait, or walk into someone who is.
- **Raw magic wears you down.** Outside the lamps' light the leaking magic eats at you: HP each beat spent in the dark, and once for crossing a dark passage.
- **Things live there.** Fauna come out in the dark, drawn to noise.

So darkness is something to weigh: cut through the dark to save a beat, or go the long way through the light.

#### Indirect manipulation

The orchestrator never steps in. What they arrange, and what players can eventually notice:

- the week's pattern of lights and the order wings go dark;
- bait: a rare drop placed where two rivals both have reasons to go;
- the landing options offered;
- what each student is told during the week.

And what players and students can tamper with: the boiler room, a carried lantern, a lamp lit or put out, the sluice, the bell.

### Time

- **Beats.** Each thing you do at a place costs a beat (a storylet, a search, dealing with a beast). Moving through a passage costs a beat. After every beat the world moves: students act, the bells keep time, the dark wears at whoever's in it.
- **No other costs.** No ticks, no action menu.
- **A run is about 20 beats:** four bells, about four beats apart, then the final.

### A run

1. **During the week:** intel, quests and relationships shape your plan (below).
2. **Landing:** two or three landing places are offered (more with the right preparation). Every student lands somewhere.
3. **The run:** at your place, pick what to do (the place's storylets), or leave through an exit. Two to four choices at a time.
4. **Bells:** each one announces the next wing to go dark and reads out who has fallen since the last one (the kill feed, and the only news of off-screen fights).
5. **The final:** at the last lit place, against whoever is left.
6. **Back to school:** the results, then the weekend, as now.

#### Example

> Intel from the week: the thief lands at the chapel, and the footbridge is lit. Rena asked you to bring back her locket from the chapel.
>
> You land at the **old library** (next to the chapel). Beat 1: the arrival scene. Beat 2: you search the stacks and find a potion and a carving: *"the drain under the boathouse runs to the cloister."* Now you know a secret passage, for this run and every run after.
>
> First bell: the **west wing** goes dark next. You head to the **chapel**: the thief is caught in a snare. Cut them loose, take the bribe, or rob them? You cut them loose (thread: *owes you*), then open the vestry for the locket.
>
> Footsteps: the knight is coming to cross the **footbridge**. You leave by the dark passage to the greenhouse, losing some HP but avoiding them.
>
> Second bell: "Fighting in the refectory. The mage is out."
>
> Later, the knight is holding the footbridge. A fight starts; the noise draws the thief, who steps in, or betrays you if their disposition says so.

### Places are piles of storylets

A place isn't one event. It holds:

- **A signature storylet,** always there: what the place is for (the bell tower's bell, the boiler room's switches, the library's records).
- **A pool dealt by seed** each run: loot, beasts, situations with students.
- **Conditional storylets,** shown only when their condition holds: a thread, a piece of knowledge, the beat, who's present, the week, the story so far.
- **Depletion:** what's taken is gone, for students too ("someone's been here").

You choose which storylets to play and in what order, and can leave whenever you like.

#### Situations

A **situation** is a storylet with a student in it, written for any student who fits, with lines just for particular students where it matters.

- **Examples:** *caught in a snare*, *camp in the chapel* (share the fire = the tent visit; talk; rob them while they sleep), *looting a body*, *hurt and hiding*, *lying in wait*, *holding the bridge*, *a standoff with a third student*.
- **Fits:** each has a `when` with School's conditions (`when.band`, `when.history`, alive and HP).
- **One file per situation,** `royale-<situation>.ink`. The host sets `who` before it plays; lines use it as the speaker (`{who}: Help me out of this!` reaches `parseSpeaker` as `thief: Help me out of this!`). Knots for one student (`=== snare_thief`) are used when they exist, with the generic version as the fallback.
- **Once each per run.**

Talk, tent and bet aren't options on a menu any more. They're choices inside situations that suit them.

### Students

- **They land** like you, and work through their place for a few beats (storylets, loot and beasts, off screen).
- **Then they follow a plan** written by the director: a goal (a rare drop, a quest, the last lit wing, you if they hold a grudge) and a route to it through lit passages. Students who know the arena use dark and secret passages too.
- **Meetings happen two ways:**
	- **You walk into theirs:** you arrive, and they're halfway through the place.
	- **They walk into yours:** "footsteps on the stairs" while you're mid-search. Grab the last thing or slip out?
- **Off screen:** two students at the same place fight; a roll weighted by HP picks the winner, and the loser is out. Students in the dark take its toll too. Who fell is read out at the next bell.
- **The director** writes plans so that meetings have reasons: it sends students toward bait, quests and threads, more of them toward each other as the lit area shrinks, and holds back a student with an open thread from falling until their payoff has had a chance (or has them fall in a way that names it).
- **Every roll is `seededRoll`** on the run's seed and the beat.

### Threads

What you do to a student opens a **thread** with them, held for the run: `owes-you`, `grudge`, `ally`, `wary`. Ink sets it (`set_thread(who, "owes-you")`) and reads it (`thread(who)`); the newest replaces the old one.

- **Setups** are the choices that open threads (cut them loose → `owes-you`, rob them → `grudge`).
- **Payoffs** are situations whose `when` asks for a thread: *someone steps in during your fight*, *the one you robbed is waiting*, *an offer to team up until the final*, *a warning about a dark passage*. The director changes a student's plan to make a payoff likely, never on the very next beat.
- **Betrayal** is written in the payoff's ink, not rolled by the system: it reads `thread`, `band` and `disposition`.
- **Threads end with the run.** What should last is written to history as usual: `spared`, `aided`, `humiliated` become real events, so stars waiting on them can light.

### Knowledge

What you learn about the arena is **kept across weeks**, unlike the week's intel, which is cleared after each royale.

- **Nothing is locked by items or stats, only by knowing.** Know the drain, and "take the drain" appears as an exit. Know the bell's pattern, and you know which wing goes dark next before it's announced.
- **Kinds:**
	- **Routes:** the steam tunnels, the drain, the roof walk, the boat.
	- **Mechanisms:** the boiler room, the sluice, the rotten planks on the footbridge, a beast that follows noise.
	- **People:** the thief always loots first, the knight never leaves the bridge.
	- **The truth:** clues toward the ending's reveal, in the headmaster's house, the carvings and the places under the campus.
- **Where it's learned:** royale storylets (carvings, lookouts, records), and school hangouts and activities.
- **How it shows:** as extra exits, and extra choices in storylets, marked as coming from what you know (like FTL's blue options): "[You know the planks] Lure them onto the bridge."
- **Paced over the whole game:** dozens of weeks, so the reveals can come slowly, and story progress can change places along the way (the footbridge after the humiliation isn't the same footbridge).

### Going in with a plan

The school week turns into goals for the royale:

- **Intel (this week only):** which passages are lit, which wing goes dark first, where a student will land, where and when a rare drop happens.
- **Quests:** from hangouts and events. Rena asks for her locket from the chapel; the knight wants to settle things at the footbridge. Each gives a reason to go somewhere.
- **Landing:** more landing options with preparation (gold, a stat, an ally who lands with you, or lands with *them* on purpose).
- **Disposition and history:** decide which situations fit a student and how they play.

### Fights

- **They come from choices** (*finish them*, *rob them*, refusing a Hostile student, a beast you didn't avoid), and from ambushes in the dark. Ink calls `fight(who)` or `fight(who, "you")` for an ambush you set up; the story ends there, and the scene goes to Battle with its current inputs.
- **After the fight:** the situation's `after` knot plays with the result (`fight_result()`), or a stock line. *Finish them or let them go* happens here.
- **Fights are loud.** Students one passage away hear it, and their plans may bring them in: a third party arriving as the fight ends.
- **Fleeing, losing, injury and looting a student** work as they do now.
- **An ally stepping in** is, for now, a scene before the fight that changes its terms (the enemy starts hurt, or you start with an unlock ready). A real Battle input can come later.

### Rewards

- **Everything a storylet gives is in its ink,** as in School: `add_gold`, `add_hp`, `add_loot("potion")`, `add_loot("relic:…")`, `learn("drain")`. The data effects on royale events move into their stories.
- **Rest:** the chapel (or wherever it's dealt) lets you rest; the shop moves into a storylet.
- **Relics and the new reward** stay placeholders.

### Going back to school

Unchanged: placement, ELO, bets, flee penalties, gold, injury, history and disposition (`applyRoyaleResult`). Placement counts the students still standing when you fall, then the rest is played out instantly. Arena knowledge stays; the week's intel is cleared.

### Presentation

- **The map screen:** the Old Campus as a drawing over the stage (SVG, like now): places, lit and dark passages, the dark wings, the wing going dark next, you, and secret passages you know. The box lists the exits and this place's storylets as a `ChoiceList`. HP, gold and the beat are in the corner.
- **Places** play through the StoryPlayer like School scenes, opening with `#place`-style looks for each Old Campus place (background, mood, lamps as light FX, ambience). A dark place plays with a dark mood.
- **Bells** are a short sequence: the bell, the announcement, the names of the fallen.
- **Screens:** `map`, `scene`, `bell`, `results`, plus `fight` while a fight is waiting. The `meeting` screen goes away: meetings are scenes.
- **Wording** stays in `ROYALE_TEXT`.

### The proof of concept

The first build proves the loop on the Old Campus: the arena, the lights, the bells, beats, storylets, threads and a little knowledge. Students' plans and the week's intel and quests come in a second pass.

**In:**

- **The arena:** 12 places in 4 wings of 3 (North: bell tower, chapel, old library; West: old dormitory, refectory, fencing hall; River: footbridge, boathouse, greenhouse; Centre: cloister, boiler room, headmaster's house), about 18 passages.
- **The lights:** this week's lit passages (seeded by the week), four bells darkening wings in a seeded order (the final place's wing last), the dark's toll on the player, the final place.
- **Beats:** going through a passage or playing a storylet costs a beat; the bells keep time.
- **Storylets:** per place, a signature storylet for a few places (bell tower lookout, old library carvings, footbridge planks, boiler room switch), a dealt pool (searching for loot, a beast's den), and situations dealt to about four places each run.
- **Situations and threads:** 4 situations written for any student (*caught in a snare*, *camp in the chapel*, *looting a body*, *lying in wait*) and 2 payoffs (*someone steps in*, *waiting for you*), with the thread functions.
- **Knowledge:** 4 pieces (the drain: a secret passage from the boathouse to the cloister; the roof walk: the bell tower to the old dormitory; the rotten planks on the footbridge; the boiler room's switch, which keeps a wing lit one bell longer), kept in `GameState` across weeks.
- **Fights** through Battle as now, from ink (`fight(who)`), with the `after` knot.
- **Results and the return to school** as now.

**Students in the PoC, without plans:** students don't have places yet. When you play a situation, the director draws who's in it from the students still standing who fit, preferring students you haven't met and, once a thread is open, its payoff. At each bell, a seeded roll knocks students out off screen along a curve (students with open threads held back), and the bell reads out their names. At the final, whoever is still standing is there, and the strongest is your fight. Plans, landings and meetings both ways come with the second pass.

**Art:** placeholders. Old Campus places reuse the school's backgrounds (library, cafeteria, dorm, classroom, forest, indoor-dorm) with darker moods and lamps as light FX, until the old twins are drawn.

### Not in it (the proof of concept)

students' plans and positions, landings, meetings both ways, noise drawing third parties, the week's intel and quests, landing options, the shop, the humiliation run.

### Done when

For the proof of concept, from its build order:

- **test:** a scripted test plays whole runs across many seeds and weeks: every step offers 2–4 choices, runs end around 20 beats, and the final has a rival.
- **test:** `checkRoyaleData` passes at Boot and in `tst/` (the arena's exits and reach, storylets' stories, secrets and payoff threads learned and opened by some story).
- **play:** a whole run from School's Friday: the intro, places, bells, a fight through Battle and back, the final, the results, and back to School.

## Design

### What changes in the code

| Keep | Change | Remove |
|---|---|---|
| `RunState` in the save, saved after every beat | `map.ts`: the arena from data, this week's lit passages, dark wings | Generated maps |
| Battle's inputs and outputs, `resolveFight` | `zones.ts`: bells and wings going dark, the final place | Rest-site zones and zone damage by tick |
| `results.ts`, `applyRoyaleResult` | `run.ts`: `act` becomes `go(passage)` and `play(storylet)`; the world's beat runs the director | Move fast or carefully, stay, scout, hide, investigate |
| School's hand-off, dev hooks | Students: place, HP, plan, `outAt` | Random wandering |
| `ROYALE_TEXT`, `checkRoyaleData` | `narrate.ts`: bells and notices | The `meeting` screen and drawn options |
| | `data/royale/`: places, passages, wings, storylets and situations | Event data effects (they move into ink) |

**New:** `model/royale/director.ts` (students' plans), `data/royale/arena.ts` (places, passages, wings, secret passages), `data/royale/storylets.ts` (per place: signature, pool, conditions).

**`RunState` (sketch):**

```ts
type RunState = {
  week: number;
  beat: number;
  lit: string[];                        // passages lit this week
  dark: string[];                       // wings gone dark
  finalPlace: string;                   // hidden until the last bell
  you: { place: string; hp: number };
  students: Record<string, { place: string; hp: number; plan: Plan; outAt?: number }>;
  threads: Record<string, Thread>;
  dealt: Record<string, string[]>;      // storylets dealt to each place this run
  played: string[];                     // storylets played (once each)
  taken: string[];                      // loot and beasts gone
  loot: { potions: number; relics: string[]; rewards: string[] };
  bets: string[];
  fled: number;
  fallen: string[];                     // out since the last bell
  pending: Pending | null;
};
```

**Kept in `GameState`:** gold, history and disposition (as now), and the new `knowledge: string[]`, kept across weeks.

**New ink functions** (declared in `game.ink` with fallbacks, bound in `inkBindings.ts`, documented in AUTHORING.md):

| Function | Kind | What it does |
|---|---|---|
| `thread(who)` / `set_thread(who, kind)` | reads / changes | The thread with a student. |
| `hp()` / `add_hp(n)` | reads / changes | Your run HP. |
| `add_loot(id)` | changes | A potion, relic or the new reward. |
| `knows(key)` / `learn(key)` | reads / changes | Arena knowledge, kept across weeks. |
| `alive(who)`, `beat()`, `lit(place)` | reads | Who's standing, the time, whether a place is lit. |
| `fight(who)` / `fight(who, ambush)` | answer | Ends the story and starts Battle (through `StoryPlayer.onAnswer`, like `hang_out`). |
| `fight_result()` | reads | In an `after` knot: `won`, `lost` or `fled`. |

**Checks:** `checkRoyaleData` checks the arena (every place reachable when all passages are lit, 2–3 exits each, wings cover every place), every storylet's story exists, every payoff's thread is opened by a setup, every `learn` key is read somewhere and every `knows` key is learnable, every `fight` names a known enemy or student, and that each place has enough storylets to deal a run.

**Save:** `RunState` and `GameState` change shape, so `SAVE_VERSION` goes up. The migration adds `knowledge: []` and drops a run in progress (`royale: null`), which restarts it from Friday's briefing.

### Tuning (starting numbers)

| What | Value |
|---|---|
| Students | 6 (you + 5) |
| Places | 12, in 4 wings |
| Passages | ~18, plus 3–4 secret |
| Lit each week | ~2/3 of passages |
| Bells | 4, every ~4 beats, then the final |
| Run | ~20 beats |
| Dark toll | 4 HP a beat in the dark, 4 to cross a dark passage |
| Landing options | 2–3, more with preparation |
| Flee | −5 ELO, −25% gold, −10% max HP |
| Injury | 2 days (4 slots) |

## Plan

Each step ends green (typecheck, lint, tests) and played in the browser where it shows.

1. **Model:** the arena data (`data/royale/arena.ts`), lights and bells, beats, storylet dealing, the PoC director (who's in a situation, who falls at a bell), threads and knowledge, the final; with tests. A scripted test plays whole runs across many seeds and weeks and checks that every step offers 2–4 choices, runs end around 20 beats, and the final has a rival. The generated map, zones and simulation are replaced, with their tests.
2. **State and save:** the new `RunState`, `knowledge` in `GameState`, `SAVE_VERSION` 10 and its migration.
3. **Ink:** the new functions (declared in `game.ink`, bound in `inkBindings.ts` through hooks the Royale scene gives), `who` set before a situation plays, `checkRoyaleData` for storylets.
4. **Stories:** placeholder storylets: the signature ones, search and den, 4 situations, 2 payoffs, the final. Checked by `tst/stories.test.ts`.
5. **Scene:** the Old Campus map view (lit and dark passages, dark wings, the next wing to go, known secret passages), the box (exits and this place's storylets), bells, the final, results. Played in the browser.
6. **Docs:** `royale.md` and `royale-architecture.md` rewritten to what was built, CLAUDE.md's Royale section, AUTHORING.md (situations, `who`, the new functions), `devHook` commands.

After the PoC: students' plans, intel and quests, Old Campus art, per-student knots.

## Playtests

None logged yet with `/feature-5-playtest`; earlier findings from play are under Decisions.

## Decisions

- **2026-12-13, before building:**
  1. **Landings:** hidden; only intel reveals where a student lands.
  2. **The dark's toll:** blind, plus 4 HP a beat in the dark and 4 to cross a dark passage.
  3. **Final place:** any of the twelve, picked by seed and hidden until the last bell. Its wing is always the last to go dark.
  4. **Fauna:** both: dealt to places as storylets (a den in the greenhouse), and likely in the dark.
  5. **Knowledge pacing:** a few pieces, learnable in any run, kept across weeks. No story gating yet.
  6. **Run length:** about 20 beats, four bells.
  7. **The humiliation run:** not in the PoC. A scripted run (fixed seed, fixed plans) can be layered on once the systems exist.
- **2026-12-13, as built, differing from the sketches above:** ink's student variable is `them` (not `who`, which a story already uses as a knot name), with `name_of(them)` for their name; fights are `start_fight(...)` and `start_ambush(...)` (a story already has a `fight` knot); the boiler room's switch is `keep_lit()`, and the knowledge it needs is `boiler`. Situations are one file each, and per-student lines are written in ink with conditions on `them` rather than automatic `<situation>_<student>` knots. Each place plays like a School scene: arriving lights it and plays a line (`royale-arrive`), one storylet there plays at once, then bells (`royale-bell`, a toll per fallen student) and maybe a student walking in (`arrival`, after a storylet's beat, with who was caught off guard), then the player picks what's left or leaves; leaving opens the travel menu (map, HP, gold, potions, finds, the ways out). Storylets bring their student on with `#enter them` when they say `enters`.
- **2026-12-16:** build order step 6 went differently: `royale.md` and `royale-architecture.md` weren't rewritten; they were marked superseded and are now one record, [002-royale-slice.md](002-royale-slice.md).
