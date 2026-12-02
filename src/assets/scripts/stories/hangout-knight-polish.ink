// Placeholder for the school sim: a hangout with the knight. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg forest
#foreground layers/forest-foreground
#light forest-day
#fade in
#wait 800
#fx dappled-light infinite
A rack of armor waits by the fence, dull from the week.
#enter knight
knight: Armor doesn't polish itself.
* [Help polish]
    ~ add_bond("knight", 1)
    knight: You missed a spot. Thank you, though.
* [Polish your own boots instead]
    knight: ...Fair.
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back. My arms smell like oil.
-> END
