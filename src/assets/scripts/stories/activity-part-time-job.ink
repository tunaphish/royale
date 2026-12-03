// Placeholder for the school sim: activity "Part-time job". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Its pay is given here, in ink, so the pop-up shows with the line after it.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg pikrepo
#light dim
#fade in
#wait 800
#fx god-rays-behind infinite
#ambience crowd 0.4
The market is loud and the crates are heavy.
You stack them until the stalls close.
~ add_gold(12)
The shopkeeper counts coins into your hand. "Here's your pay. Same time next weekend?"

// closing: to black, and back to school
#fade out
#wait 800
you: My arms are done. I should get back.
-> END
