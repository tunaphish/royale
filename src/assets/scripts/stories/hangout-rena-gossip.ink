// Placeholder for the school sim: a hangout with Rena. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter rena
rena: You didn't hear this from me, but the knight cried at the orientation.
* [Lean in]
    you: Tell me everything.
    ~ add_bond("rena", 1)
    rena: Finally, someone who listens.
* [Change the subject]
    ~ add_disposition("rena", -1)
    rena: Fine. Be like that.
- -> END
