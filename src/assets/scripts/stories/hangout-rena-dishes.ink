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
#ambience crowd 0.25
The lunch rush is over. Water runs somewhere behind the counter.
#enter rena
rena: If you're going to stand there, grab a towel.
* [Dry the dishes]
    You dry. Rena washes. It's almost peaceful.
    ~ add_bond("rena", 1)
    rena: Man, you're good at this. Thanks for staying.
* [Tell a joke]
    rena: That's awful. <i>Tell me another.</i>
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
