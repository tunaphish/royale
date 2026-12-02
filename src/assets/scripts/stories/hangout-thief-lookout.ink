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
The dorm hall is quiet. Too quiet, for the thief.
thief: In here. Quick.
#enter thief
thief: Stand at the door. If a prefect comes, cough.
* [Keep watch]
    You cough twice. Nobody comes.
    ~ add_bond("thief", 1)
    thief: Good ears. You can stay.
* [Ask what's in the crate]
    ~ add_disposition("thief", -1)
    thief: Things you didn't see.
-

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
