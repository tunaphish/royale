// Placeholder for the school sim: the thief, star "Rematch". Replace with the real scene.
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
The training grounds, after the recruits leave. Someone has been waiting.
#enter thief
The thief tosses you a practice blade.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("thief")
thief: Again. And don't hold back this time.
~ add_disposition("thief", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back before I can't walk.
-> END
