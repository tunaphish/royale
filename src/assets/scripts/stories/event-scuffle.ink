// Placeholder for the school sim: event "Scuffle". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#enter thief
The thief shoulders past you in the hall, hard.
thief: Watch where you walk.
~ add_stat("nerve", 1)
You don't back down. That took some nerve.
-> END
