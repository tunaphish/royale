// Placeholder for the school sim: a hangout with the witch. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
Deep in the stacks, something smells of iron.
#enter witch
The witch is mixing ink in a little glass bottle.
* [Hold the bottle steady]
    ~ add_bond("witch", 1)
    witch: Good. Your hands don't shake.
* [Ask whose blood it is]
    ~ add_disposition("witch", 1)
    witch: <i>Mine.</i> Mostly.
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
