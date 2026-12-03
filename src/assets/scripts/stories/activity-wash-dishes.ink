// Placeholder for the school sim: activity "Wash dishes". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its pay is given here, in ink, so the pop-up shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg cafeteria
#foreground layers/foliage
#light dim
#fade in
#wait 800
#fx warm-light infinite
#ambience crowd 0.25
The lunch rush leaves a mountain of pans behind.
You scrub until your fingers prune.
rena: Not bad, new kid.
#enter rena
~ add_gold(8)
rena: Here's your pay. Don't spend it all on buns.

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back before my hands fall off.
-> END
