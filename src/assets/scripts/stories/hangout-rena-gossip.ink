// Placeholder for the school sim: a hangout with Rena. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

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
The cafeteria has emptied out. Someone waves you over to the counter.
rena: Psst. Over here.
#enter rena
rena: You didn't hear this from me, but the knight cried at the orientation.
* [Lean in]
    you: Tell me everything.
    ~ add_bond("rena", 1)
    rena: Finally, someone who listens.
* [Change the subject]
    ~ add_disposition("rena", -1)
    rena: Fine. Be like that.
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
