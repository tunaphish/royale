// Placeholder for the school sim: activity "Research Friday's match rules". Replace with the real scene.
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
The archive shelves go back further than you thought.
You dig through old match ledgers, one dusty folder at a time.
There: the rules for Friday's match, buried under ten years of paperwork.

// closing: to black, and back to school
#fade out
#wait 800
you: Good to know what I'm walking into.
-> END
