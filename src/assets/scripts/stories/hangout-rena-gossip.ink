// Placeholder for the school sim: a hangout with Rena. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter rena
rena: You didn't hear this from me, but the knight cried at the orientation.
* [Lean in]
    you: Tell me everything.
    ~ add_bond("rena", 1)
* [Change the subject]
    rena: Fine. Be like that.
    ~ add_disposition("rena", -1)
- -> END
