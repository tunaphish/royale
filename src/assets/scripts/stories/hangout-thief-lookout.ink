// Placeholder for the school sim: a hangout with the thief. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter thief
thief: Stand at the door. If a prefect comes, cough.
* [Keep watch]
    You cough twice. Nobody comes. The thief seems pleased anyway.
    ~ add_bond("thief", 1)
* [Ask what's in the crate]
    thief: Things you didn't see.
    ~ add_disposition("thief", -1)
- -> END
