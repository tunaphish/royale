// Placeholder for the school sim: the knight, star "Vigil". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg forest
#foreground layers/forest-foreground
#light forest-day
#fade in
#wait 800
#fx dappled-light infinite
The training grounds are empty. Somewhere, a blade cuts the air, again and again.
#enter knight
The knight is alone, running the same cut over and over.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("knight")
knight: If you're here to watch, stand where I can see you.
~ add_disposition("knight", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back and let them train.
-> END
