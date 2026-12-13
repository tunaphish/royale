// A day lost to an injury from the royale, in the infirmary. Plays after the day's card, for each day lost.
// The first day starts at the top; the days after it start at `again`.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#wait 600
#bg indoor-dorm
#light dim
#fx soft-light
#fade in 1200
#wait 800
White sheets. The smell of antiseptic. The infirmary.
You try to sit up, and your whole body answers at once.
you: Ah—
You can't even move.
The nurse says you'll be here a while. Friday's fight cost you more than the fight.
-> sleep

=== again ===
#wait 600
#bg indoor-dorm
#light dim
#fx soft-light
#fade in 1200
#wait 800
{~The same white ceiling.|Another morning in the infirmary.|You wake to the same sheets.}
{~You manage to turn your head. That's all.|Everything still hurts, a little less.|You can sit up, almost.}
-> sleep

=== sleep ===
Outside, the school goes on without you.
#fade out 1500
#wait 800
The day slips by.
-> END
