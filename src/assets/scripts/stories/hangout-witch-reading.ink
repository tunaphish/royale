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
The library is silent but for pages turning, one candle burning in the restricted stacks.
#enter witch
witch: You're in my light.
* [Move aside and read too]
    You read in silence. The witch turns a page when you do.
    ~ add_bond("witch", 1)
    witch: ...You can come back tomorrow.
* [Ask about the book]
    witch: It's about people who ask questions. It ends badly.
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
