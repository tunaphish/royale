// Placeholder for the school sim: Rena, star "Spared". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg cafeteria
#foreground layers/foliage
#light dim
#fade in
#wait 800
#fx warm-light infinite
The cafeteria, the morning after the royale. Quieter than usual.
#enter rena
Rena won't quite meet your eyes.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("rena")
rena: You could have finished me. Why didn't you?
~ add_disposition("rena", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get going.
-> END
