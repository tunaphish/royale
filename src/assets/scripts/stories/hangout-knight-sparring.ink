// Placeholder for the school sim: a hangout with the knight. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#place training
#fade in
#wait 800
Steel rings across the yard: the knight is drilling the recruits.
#enter knight
knight: Watch the footwork, not the blade.
* [Watch closely]
    You learn more about how the knight fights than you expected to.
    ~ add_bond("knight", 1)
    knight: You see it now. Good.
* [Ask for a turn]
    The knight sends you sprawling, then offers a hand.
    knight: Again, when you can stand.
-
// either way, you've seen how the knight fights: their deck, for Friday
~ learn_intel("deck:knight")

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back while I can still walk.
-> END
