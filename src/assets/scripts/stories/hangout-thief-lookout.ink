// Placeholder for the school sim: a hangout with the thief. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter thief
thief: Stand at the door. If a prefect comes, cough.
* [Keep watch]
    You cough twice. Nobody comes.
    ~ add_bond("thief", 1)
    thief: Good ears. You can stay.
* [Ask what's in the crate]
    ~ add_disposition("thief", -1)
    thief: Things you didn't see.
- -> END
