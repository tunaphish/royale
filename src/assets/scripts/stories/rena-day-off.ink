// Placeholder for the school sim: Rena, star "Day off". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg pikrepo
#light dim
#fade in
#wait 800
#fx god-rays-behind infinite
#ambience crowd 0.3
Town, on a day off. Stalls, smoke, someone selling buns.
rena: Over here! Come on!
#enter rena
Rena drags you from stall to stall.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("rena")
rena: No uniforms, no rankings. Just today.
~ add_disposition("rena", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back. That was a good day.
-> END
