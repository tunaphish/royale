// Placeholder for the school sim: activity "Research Friday's arena". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// What it learns about Friday is a data effect (data/school/activities.ts), applied after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and its ambience
#wait 600
#bg library
#light dim
#fade in
#wait 800
#fx candlelight infinite
You unroll map after map across the reading table.
One has Friday's date pencilled in the corner.
An old map shows you where Friday's match will be fought.

// closing: to black, and back to school
#fade out
#wait 800
you: Now I know the ground, at least.
-> END
