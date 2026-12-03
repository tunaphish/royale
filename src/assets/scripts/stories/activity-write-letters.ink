// Placeholder for the school sim: activity "Write letters home". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its stat is given here, in ink, so the banner shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and its ambience
#wait 600
#bg dorm
#light dim
#fade in
#wait 800
#fx soft-light infinite
You sit at the desk with a blank page and the week to tell.
~ add_stat("charm", 1)
Writing home warmly comes easier than you expected.
~ add_stat("wit", 1)
Putting the week into words helps you make sense of it.

// closing: to black, and back to school
#fade out
#wait 800
you: I'll send it in the morning.
-> END
