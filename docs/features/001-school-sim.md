# School Sim: the vertical slice

**Status:** superseded by [004-duel-week.md](004-duel-week.md) (2026-12-17): the duel week replaced the school week, and School was removed from the game.
**Lives now in:** nothing current. The code, `school.md` and the school's stories are in git history (before the commit that removed them); `#place` looks moved to `src/data/places.ts`.

The Persona-style school week, as first specced. A record: [school.md](../living/school.md) says how it works now, and wins where they differ.

## Spec

### The vertical slice

- 5 students, one school week (6 actions), one small royale.
- The royale is designed in its own session. Until it exists, Friday is a stub that writes placeholder results (ELO, gold, history) so the loop back into school can be played.

### The school sim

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
- **Friday (stub, since replaced):** until the royale exists, it makes up a placement, ELO, gold and history with a few students.

## Design

Not written down: the school was built before this workflow. How it's built is in [school.md](../living/school.md).

## Plan

Not written down: built before this workflow.

## Decisions

- **2026-12-03:** Friday's stub was replaced by the royale ([002-royale-slice.md](002-royale-slice.md), then [003-royale-arena.md](003-royale-arena.md)).
- **Since:** the day runs as one slot (`calendar.time`), every slot starts on the campus map, and gifts and the town shop are paused ([school.md](../living/school.md), "Known gaps").
