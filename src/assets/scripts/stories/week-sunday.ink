// Duel week: Sunday, with Lorn as the week's duel master (`DUEL_MASTERS` in `data/week/content.ts`).
// Who you're dueling on Saturday (`them`), before the boon; the schedule is posted after it.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md
// Placeholder: replace with the real scene.

INCLUDE game.ink

#place classroom
The academy has assigned this week's duel master. He doesn't wait for the room to settle.
#enter lorn
lorn: Lorn. I'll be running your week. Learn the name; you'll be cursing it by Thursday.
lorn: Every one of you has a duel on Saturday. I don't care who wins. I care that it's worth watching.
lorn: Your pairing.
#enter them
Saturday afternoon: {name_of(them)}.
#enter lorn
lorn: The instructors are back from the front, and I've put them on the calendar. Pick your sessions. You can't be in two rooms at once.
-> END
