// Placeholder for the school sim: a hangout with the witch. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter witch
The witch is mixing ink that smells of iron.
* [Hold the bottle steady]
    witch: Good. Your hands don't shake.
    ~ add_bond("witch", 1)
* [Ask whose blood it is]
    witch: <i>Mine.</i> Mostly.
    ~ add_disposition("witch", 1)
- -> END
