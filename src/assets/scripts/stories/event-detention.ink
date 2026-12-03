// Placeholder for the school sim: event "Detention". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg classroom
#foreground layers/desks
#light dim
#fade in
#wait 800
#fx god-rays infinite
The hall is empty except for one proctor, and they're looking at you.
Your uniform is out of order. You'll be spending the day here.
Detention eats the whole day.

// closing: to black, and back to school
#fade out
#wait 800
you: So much for today.
-> END
