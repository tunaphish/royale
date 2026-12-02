// Placeholder for the school sim: a hangout with the mage. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg classroom
#foreground layers/desks
#light dim
#fade in
#wait 800
#fx god-rays infinite
The classroom smells of chalk dust. Every inch of the blackboard is covered in runes.
#enter mage
The mage steps back to look at it, chalk still in hand.
* [Admire the work]
    ~ add_bond("mage", 1)
    mage: It's nothing. It's three weeks of nothing. ...Thanks.
* [Point out a mistake]
    mage: Where? ...Oh. Oh no.
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
