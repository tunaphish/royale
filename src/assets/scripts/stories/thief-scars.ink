// Placeholder for the school sim: the thief, star "Scars". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg dorm
#light dim
#fade in
#wait 800
#fx soft-light infinite
The broom closet door is half open. Inside, someone hisses through their teeth.
#enter thief
The thief tugs the bandages tighter over an old burn.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("thief")
thief: Don't ask. Not yet.
~ add_disposition("thief", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
