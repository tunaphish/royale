// Placeholder for the school sim: hanging out with the knight once their hangout scenes are used up. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Plays every time, so keep it short. Its bond is given here: 2 when they're Warm or better, else 1.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg forest
#foreground layers/forest-foreground
#light forest-day
#fade in
#wait 800
#fx dappled-light infinite
#enter knight
You run drills with the knight until your arms give out. A good afternoon.
{ disposition("knight") >= 2:
    ~ add_bond("knight", 2)
- else:
    ~ add_bond("knight", 1)
}
A good time, all told.

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
