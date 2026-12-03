// Placeholder for the school sim: activity "Attend class". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its stat is given here, in ink, so the banner shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and its ambience
#wait 600
#bg classroom
#foreground layers/desks
#light dim
#fade in
#wait 800
#fx god-rays infinite
The lecturer drones on about ward theory.
The lesson seems to go on forever.
Somewhere around the third diagram, it starts to make sense.
~ add_stat("wit", 2)
You feel yourself getting smarter.

// closing: to black, and back to school
#fade out
#wait 800
you: My head's full. Time to go.
-> END
