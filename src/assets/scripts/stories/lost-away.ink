// A day lost (`lose_days`), played after the day's card for each day lost.
// The first day starts at the top; the days after it start at `again`.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#wait 600
#bg indoor-dorm
#light dim
#fade in 1200
#wait 800
This day isn't yours.
-> gone

=== again ===
#wait 600
#bg indoor-dorm
#light dim
#fade in 1200
#wait 800
Another day that isn't yours.
-> gone

=== gone ===
#fade out 1500
#wait 800
It passes without you.
-> END
