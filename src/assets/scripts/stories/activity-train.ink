// Placeholder for the school sim: activity "Train alone". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its stat is given here, in ink, so the banner shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and its ambience
#wait 600
#bg forest
#foreground layers/forest-foreground
#light forest-day
#fade in
#wait 800
#fx dappled-light infinite
The yard is empty. Just you and a battered practice dummy.
You run the drills until your arms shake, then run them again.
~ add_stat("nerve", 2)
By the end, the next hit doesn't make you flinch.

// closing: to black, and back to school
#fade out
#wait 800
you: That's enough for today.
-> END
