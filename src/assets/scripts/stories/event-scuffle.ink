// Placeholder for the school sim: event "Scuffle". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg classroom
#foreground layers/desks
#light dim
#fade in
#wait 800
#fx god-rays infinite
#ambience crowd 0.45
The hall between classes, shoulder to shoulder.
Someone shoves through the crowd behind you.
#enter thief
The thief shoulders past you, hard.
thief: Watch where you walk.
~ add_disposition("thief", -1)
thief: Next time, I won't miss.
~ add_stat("nerve", 1)
You don't back down. That took some nerve.

// closing: to black, and back to school
#fade out
#wait 800
you: I should get to class.
-> END
