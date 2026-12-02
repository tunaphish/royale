// Placeholder for the school sim: a hangout with the witch. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter witch
The witch is mixing ink that smells of iron.
* [Hold the bottle steady]
    ~ add_bond("witch", 1)
    witch: Good. Your hands don't shake.
* [Ask whose blood it is]
    ~ add_disposition("witch", 1)
    witch: <i>Mine.</i> Mostly.
- -> END
