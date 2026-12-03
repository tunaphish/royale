// Placeholder for the school sim: the mage, star "Study group". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
A long table in the library, covered in someone else's notes.
#enter mage
The mage slides a stack of them across to you.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("mage")
mage: You actually read the last ones. Fine. These too.
~ add_disposition("mage", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back before my eyes cross.
-> END
