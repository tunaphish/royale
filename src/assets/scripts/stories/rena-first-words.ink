// Placeholder for the school sim: Rena, star "First words". Replace with the real scene.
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
#ambience crowd 0.5
The cafeteria is packed. Every table is taken, except one.
#enter rena
Rena slides a tray across the table toward you.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("rena")
rena: You're the new one. Sit, before someone worse does.
~ add_disposition("rena", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
