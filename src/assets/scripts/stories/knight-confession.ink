// Placeholder for the school sim: the knight, star "Confession". Replace with the real scene.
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
The recruits have gone. One figure is still at the fence.
#enter knight
The knight turns the cross at their collar between two fingers.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("knight")
knight: I swore I'd never fight for something I didn't believe in. I'm breaking that every Friday.
~ add_disposition("knight", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back. I'll think about what they said.
-> END
