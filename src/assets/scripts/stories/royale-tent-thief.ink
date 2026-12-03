// Placeholder for the royale: a visit to the thief's tent.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#wait 400
#bg dorm
#light firelit
#fade in
#wait 600
#ambience crickets 0.35
A lean-to of stolen tarps, lit by one stub of candle. Loot is piled everywhere.
#enter thief
thief: Wipe your feet. Then don't touch anything.
* [Sit and share their rations]
    The thief tosses you half a stale roll. It's the best thing you've eaten all day.
    ~ add_disposition("thief", 1)
    thief: Don't get used to it.
* [Eye the loot]
    thief: I said don't touch.
    ~ add_disposition("thief", -1)
-
#fade out
#wait 600
-> END
