// Placeholder for the school sim: activity "Work the room". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its stat is given here, in ink, so the banner shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and its ambience
#wait 600
#bg cafeteria
#foreground layers/foliage
#light dim
#fade in
#wait 800
#fx warm-light infinite
#ambience crowd 0.5
Lunch. You pick a table you don't usually sit at.
A joke lands. Then another. Someone pulls up a chair to hear the rest.
~ add_stat("charm", 2)
You leave a few tables laughing. People are starting to like you.

// closing: to black, and back to school
#fade out
#wait 800
you: Not bad. I should get going.
-> END
