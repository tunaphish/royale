// Placeholder for the school sim: event "Care package". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg indoor-dorm
#light dim
#fade in
#wait 800
#fx soft-light infinite
A parcel waits on your bed: a letter from home, and a few coins folded inside.
~ add_gold(10)
You tuck the coins away somewhere safe.

// closing: to black, and back to school
#fade out
#wait 800
you: Right. The day's waiting.
-> END
