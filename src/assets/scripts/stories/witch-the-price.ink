// Placeholder for the school sim: The witch, star "The price". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
The library is closing. One reader is left at the back.
#enter witch
The witch closes her book.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("witch")
witch: Everything has a price here. Even answers.
~ add_disposition("witch", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
