# Royale Loop — Feature Doc (vertical slice)

> **Superseded** by [royale-arena.md](royale-arena.md): the royale now runs on the hand-made Old Campus. This doc describes the earlier generated-map slice.

Friday's royale: one run on a generated map, played in turns, ending when one student is left. It replaces the stub (`model/royaleStub.ts`) and connects the school week to the battle prototype.

This doc covers the **vertical slice**. Numbers are starting points for tuning, not decisions.

## Goals

- Play a full royale between two school weeks: School (Thursday) → Royale → results → School (the weekend reacts).
- Connect the loops in both directions:
	- **In:** dispositions, intel from the week.
	- **Out:** ELO, gold, disposition and history, stars, injuries.
- Use the real Battle scene for every fight.
- Learn what a run feels like, and tune its length, by playing it.

## Not in the slice

- Rewards that change combat. Cards are gone, and what replaces them (and what relics do) is undecided. The slice reserves the slots: relics and **the new reward** can be picked up and are shown, but do nothing yet.
- Quests (from school or during the run), trades, requests for help, traps.
- Match variations: biomes, sponsors, teachers, match rules.
- Being spared, humiliated or crippled and staying in the match. Only the injury that ends your run is in.
- Students with their own movesets in Battle. They use the prototype enemy, dressed as them.
- Faction leaders.
- Off-screen students fighting fauna, looting or having goals.

## Flow

1. Thursday afternoon ends the week, as it does now.
2. **Friday** starts the royale instead of the stub: the map is generated, everyone spawns, and intel from the week reveals what it reveals.
3. **The run:** each turn you pick an action, then the world takes one tick.
4. **The end:**
	- You're the last one standing, or you're out. When you're out, the rest of the match is simulated instantly.
	- A results screen shows your placement and what carries over.
5. **Back to School:** the weekend starts with the results applied, and students react, as they do now.

## Participants

- **6 students:** you and the 5 slice students (Rena, the witch, the thief, the knight, the mage).
- **HP:**
	- You: `PLAYER_HEALTH` (60), carried between fights.
	- Other students: 100 too, abstract outside fights.
- **Spawns:** each student starts on a random quiet node (empty or cache), never on the same node as another student.

## The map

- **Generated each run,** about one Slay the Spire act:
	- around **30 nodes** in ~13 rows, each node joined to 2–3 neighbours in the rows next to it, plus a few links within a row;
	- unlike Slay the Spire, you move both ways along links.
- **Node kinds**

| Kind | Share | What's there |
|---|---|---|
| Fauna | ~35% | A fight (Battle) against a creature. Gold and the new reward. |
| Cache | ~15% | Loot, found by investigating. |
| Event | ~15% | A short ink story that can give or take HP, gold or loot. 2–3 in the slice. |
| Rest site | 5 nodes | The safe zones. Rest and a shop. |
| Empty | the rest | Can still be investigated, at low odds. |

- **Visibility**
	- The layout (nodes and links) and rest sites are visible from the start.
	- What's on a node shows once you've scouted or visited it.
	- Students show only on your node, and on nodes you scouted that tick.

## Time

- **Turn-based.** You pick an action, it resolves, then the world takes one tick: other students move and act, zones advance, zone damage lands.
- **Actions**

| Action | Ticks | What it does |
|---|---|---|
| Move (fast) | 1 | Go to a linked node. Anyone hiding there can ambush you. |
| Move (carefully) | 2 | Go to a linked node. You spot students hiding there, so they can't ambush you. |
| Stay | 1 | Wait where you are. |
| Investigate | 1 | Roll for loot on this node. The odds drop each time you investigate the same node. |
| Hide | 1 | You're skipped by students passing through. A student who moves onto your node can be ambushed. |
| Scout | 1 | Reveals what's on linked nodes, and who's there this tick. |
| Fight | 1 | A Battle, fauna or student. |
| Meet a student | 1 | One of the options drawn for that student (below). |
| Rest | 1 | Heal at a rest site. |
| Use a potion | 0 | Heal. Usable on the map, not in Battle. |

- **Expected length:** about 45–50 ticks if you survive, roughly 15–20 moves plus actions.

## Zones

- **Safe zone:** each rest site plus its linked nodes.
- **Schedule:**
	- Starting at **tick 7**, every 7 ticks one rest site is **marked**.
	- It **goes out** 7 ticks after being marked.
	- With 5 rest sites, 4 go out (ticks 14, 21, 28, 35). The last one is the final zone.
	- At **tick 42** the final zone shrinks to the rest site node alone.
- **Which site is marked** is random, never the final one. The final zone is picked at the start (seeded) and stays hidden until it's the only one left.
- **Zone damage:** a student outside every safe zone at the end of a tick takes damage.
	- 3 per tick, plus 3 for each rest site that has gone out.
	- It applies to everyone: you and the simulated students.
- **Notices:** when a rest site goes out, a notice lists everyone who has fallen since the last notice. This is the only news about off-screen fights.
- **Endgame:** once only the final zone is left, hiding no longer avoids anyone.

## Other students (simple simulation)

Kept simple on purpose; it's a slot for something deeper later.

- **Moving, each tick:**
	- if they're outside the safe zone, or their rest site is marked, they move one step toward the nearest safe zone;
	- otherwise they wander or stay, at random (seeded).
- **Fighting:** two simulated students on the same node fight.
	- A roll weighted by their HP picks the winner.
	- The loser is out. The winner loses HP.
- **Zone damage** applies to them too. One who drops to 0 is out.
- **Off screen:** they don't fight fauna, loot or pursue goals.

## Encounters

### Fauna

- Moving onto a fauna node starts the fight; its contents show then.
- Winning gives gold and the new reward, and empties the node.
- Losing a fauna fight puts you out of the royale.

### Meeting a student

- **When:** you share a node with a student, by moving onto theirs or them moving onto yours.
- **What can happen:**
	- **Hostile** students always fight.
	- Otherwise **fight** is always offered, plus one or two **drawn at random** (seeded) from **talk, tent, bet**. Each talk and tent happens once per run, a bet once per student. *To revisit: disposition, history and goals should decide the options.*
- **The options:**
	- **Fight:** a Battle against them.
	- **Talk:** a short ink scene that can shift disposition.
	- **Tent:** an ink cutscene, the visit to their tent.
	- **Bet:** you bet you'll place above them. If you do, you get extra ELO at the end; if you don't, you lose ELO. Later, bets can pay out in other ways.
	- **Leave:** always offered, unless they're Hostile or they ambushed you.
- **Ambushes**
	- **You ambush them** (you were hiding and they moved onto your node): you start the fight with **an unlock ready**: a technique can be enabled at once.
	- **They ambush you** (they were hiding and you moved fast onto their node): they attack from the first moment instead of waiting.
- **Fleeing** is open in any student fight. It costs:
	- ELO at the end of the run (−5);
	- a quarter of your gold;
	- 10% of max HP.

  You end up on a random linked node.
- **Winning against a student:**
	- they're out;
	- you loot them: a relic, their gold, and the new reward;
	- it's added to history ("beat them").
- **Losing to a student:** you're out. If the final blow was big (over a threshold), or the winner chooses to (a seeded roll for now), you're **injured**.

## Fights (Battle)

Every fight uses the existing Battle scene, which takes new inputs and reports back.

- **In:**
	- your current HP;
	- the enemy: a creature, or a student dressed in the prototype enemy;
	- who ambushed whom: an unlock ready at the start, or the enemy attacking from the start.
- **Out:**
	- won, lost or fled;
	- your HP at the end;
	- the size of the last blow you took, which decides injury.
- **Time:** a fight takes one tick, whatever its length.

## Loot and gold

- **Gold:** one pool. You spend it in the run (rest site shops), and whatever's left goes to school.
- **Healing potions:** used on the map.
- **Intel:** reveals nodes or where students are.
- **Relics and the new reward:** picked up and listed. No effect in the slice.
- **Investigating:**
	- the first try on a node succeeds 60% of the time, and each repeat halves the odds;
	- caches have better odds and better loot.

## Rest sites

- **Rest:** heals 30% of max HP, for 1 tick.
- **Shop:** spend gold on healing potions, for 0 ticks.
- Upgrading and removing things waits for the new reward system.
- Students can be met here like anywhere else.

## Coming in from school

- **Disposition:** Hostile students always fight. Bands above that will shape the drawn options later.
- **Intel:** the week's intel ("research the match") reveals things at the start:
	- what's on some nodes,
	- or where some students spawned.

  The intel is cleared after the royale, as now.

## Going back to school

The results screen shows what carries over. `RoyaleResult` replaces the stub's made-up one.

- **Placement and ELO:**
	- ELO for 6 places: +30, +18, +8, −5, −15, −25;
	- plus bet results;
	- minus flee penalties.
- **Gold:** what's left of your run's gold.
- **History:** events with students:
	- beat them, lost to them, fled from them;
	- visited their tent, bet against them.
- **Disposition:** changes from talk and tent scenes, and from fights.
- **Stars:** none during the royale in the slice; its scenes are casual, like hangouts. History it writes (`beaten`, `beat-you`, `fled`, `talked`, `tent`, `bet`) can gate stars afterwards with `when.history`.
- **Injury:** costs **two days** (4 slots) at the start of the next week, crossed out on the calendar. School has no lost slots yet, so this adds them.

## Saving

- The run is saved **at the end of every action** as plain data: the map, positions, HP, loot, the zone schedule and the seed.
- Never inside a fight or a story. Reloading during one starts it over from before.
- The run is cleared when its results are applied.

## Presentation

- **Same screen as School and stories:** the stage on top, the message box below.
- **The stage** shows the map: nodes, links, rest sites (marked ones flagged), safe zones, what you know about nodes, and visible students.
- **The message box** lists actions as a `ChoiceList`, using `Choice` for notes and asides (such as the tick cost).
- **Your HP, gold and the tick** show on the stage, like School's status.
- **Notices** play as message box lines.
- **Scenes** (talk, tent, events) play through the StoryPlayer, cutting to black like school scenes.
- **Fights** go to the Battle scene and come back.
- **All wording** goes in one text file, as with `SCHOOL_TEXT`.

## Tuning (starting numbers)

| What | Value |
|---|---|
| Students | 6 (you + 5) |
| Nodes | ~30, in ~13 rows |
| Rest sites | 5 |
| Ticks between marks, and mark to out | 7 |
| Zone damage | 3, +3 per rest site gone |
| Expected run | 45–50 ticks |
| Ambush start | an unlock ready |
| Flee | −5 ELO, −25% gold, −10% max HP |
| Rest | +30% max HP |
| Investigate | 60%, halved per repeat |
| Injury | 2 days (4 slots) |

## Later

- **Encounter options** come from disposition, history and goals, not chance.
- **Losing without being out:** spared (and sparing), humiliated, crippled.
- **Rewards:** relics with effects, the reward that replaces cards, upgrades and removals at rest sites.
- **More meetings:** trades, requests for help, quests (from school and during the run), traps.
- **Bets** that pay out in other ways.
- **Off-screen students** with goals, fauna fights and looting; notices with more detail.
- **Variety:** match variations, biomes, sponsors, faction leaders.
- **Battle:** per-student movesets.
