// Placeholder for the school sim: activity "Study". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its stat is given here, in ink, so the banner shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and its ambience
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
You pull a stack of books toward you and start reading.
The candle burns down a finger's width. Then another.
~ add_stat("wit", 2)
Hours with the books sharpen your mind.

// closing: to black, and back to school
#fade out
#wait 800
you: My eyes are done. Time to go.
-> END
