// Placeholder for the school sim: a hangout with the knight. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter knight
knight: Armor doesn't polish itself.
* [Help polish]
    ~ add_bond("knight", 1)
    knight: You missed a spot. Thank you, though.
* [Polish your own boots instead]
    knight: ...Fair.
- -> END
