// Placeholder for the school sim: The witch, star "Cold fire". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
Past the restricted stacks, one candle burns. Blue.
#enter witch
The witch doesn't look up from it.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("witch")
witch: Sit if you like. Don't touch the flame.
~ add_disposition("witch", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
