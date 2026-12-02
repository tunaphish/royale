// Placeholder for the school sim: a hangout with the knight. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter knight
knight: Armor doesn't polish itself.
* [Help polish]
    knight: You missed a spot. Thank you, though.
    ~ add_bond("knight", 1)
* [Polish your own boots instead]
    knight: ...Fair.
- -> END
