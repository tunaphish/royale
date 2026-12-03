// Placeholder for the school sim: event "Orientation", the opening. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
// no arena background yet: it opens on the empty stage
#fade in
#wait 800
#ambience crowd 0.7
Orientation day. Eight new students, one arena, and the whole school watching.
You didn't win. But you put the thief on the ground in front of everyone.
thief: Hey.
#enter thief
~ add_history("thief", "humiliated")
thief: This isn't over.
~ add_disposition("thief", -2)
thief: I won't forget this.
#enter none
The thief glares at you across the arena floor as they're helped off it.
~ add_gold(10)
An instructor drops a purse in your hand. "Your prize. Don't get used to it."

// closing: to black, and back to school
#fade out
#wait 800
Saturday. The first week begins.
-> END
