// Placeholder for the school sim: a hangout with the knight. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter knight
knight: Watch the footwork, not the blade.
* [Watch closely]
    You learn more about how the knight fights than you expected to.
    ~ add_bond("knight", 1)
    knight: You see it now. Good.
* [Ask for a turn]
    The knight sends you sprawling, then offers a hand.
    ~ set_mood("knight", "amused", 4)
    knight: Again, when you can stand.
- -> END
