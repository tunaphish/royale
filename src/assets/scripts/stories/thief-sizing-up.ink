// Placeholder for the school sim: the thief, star "Sizing up". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg dorm
#light dim
#fade in
#wait 800
#fx soft-light infinite
The dorm hall. A broom closet door that never seems to close.
thief: Buying, or just looking?
#enter thief
The thief looks up from a crate of things that don't belong to anyone here.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("thief")
thief: You again. Buying, or just getting in the way?
~ add_disposition("thief", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
