// Placeholder for the school sim: hanging out with the rena once their hangout scenes are used up. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Plays every time, so keep it short. Its bond is given here: 2 when they're Warm or better, else 1.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg cafeteria
#foreground layers/foliage
#light dim
#fade in
#wait 800
#fx warm-light infinite
#ambience crowd 0.3
#enter rena
You keep Rena company through the lunch rush. It goes by fast.
{ disposition("rena") >= 2:
    ~ add_bond("rena", 2)
- else:
    ~ add_bond("rena", 1)
}
A good time, all told.

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
