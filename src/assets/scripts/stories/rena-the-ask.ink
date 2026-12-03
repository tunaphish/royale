// Placeholder for the school sim: Rena, star "The ask". Replace with the real scene.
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
The counter is empty. Rena is wiping the same spot for the third time.
rena: Hey. You got a minute?
#enter rena
Rena leans in close.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("rena")
rena: I need a favor, and you owe me lunch.
~ add_disposition("rena", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
