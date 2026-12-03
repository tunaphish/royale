// Placeholder for the school sim: event "Rumor". Replace with the real scene.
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
#ambience crowd 0.4
Breakfast, and the whole table is leaning in.
Someone swears they've heard Friday's match rules.
By the time the bell rings, half the school knows them. Now you do too.

// closing: to black, and back to school
#fade out
#wait 800
you: I should get going.
-> END
