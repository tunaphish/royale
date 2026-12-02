// Placeholder for the school sim: the thief, star "Grudge". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg indoor-dorm
#light dim
#fade in
#wait 800
#fx soft-light infinite
Morning. You open your door to go out.
Someone is leaning on the wall outside it.
#enter thief
thief: You made a fool of me out there. Everyone saw.

// closing: to black, and back to school
#fade out
#wait 800
you: Great. Now I have to get on with my day.
-> END
