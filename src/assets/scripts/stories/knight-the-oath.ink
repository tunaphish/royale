// Placeholder for the school sim: the knight, star "The oath". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg forest
#foreground layers/forest-foreground
#light forest-day
#fade in
#wait 800
#fx dappled-light infinite
The drills stop when you walk up. The recruits part.
#enter knight
The knight bows, stiffly, before speaking to you.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("knight")
knight: You were polite to me. Few here bother.
~ add_disposition("knight", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
