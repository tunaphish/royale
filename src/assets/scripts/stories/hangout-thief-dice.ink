// Placeholder for the school sim: a hangout with the thief. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg dorm
#light dim
#fade in
#wait 800
#fx soft-light infinite
Something rattles behind the broom closet door.
#enter thief
The thief rattles two dice in a cupped hand.
thief: One game. Loser owes a favor.
* [Play it straight]
    you: Fine. No tricks.
    ~ add_bond("thief", 1)
    thief: Boring. But I like that you didn't try.
* [Load the dice]
    The dice come up sixes. The thief's eyes narrow, then crinkle.
    thief: Where did you learn that?
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back before a prefect comes by.
-> END
