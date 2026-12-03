// Placeholder for the school sim: The witch, star "Debt". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
The library after the royale. Someone has left a bundle on your usual table.
witch: That is yours.
#enter witch
The witch sets it in your hands.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("witch")
witch: I pay my debts. Remember that.
~ add_disposition("witch", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
