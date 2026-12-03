// Placeholder for the school sim: the mage, star "Spilled ink". Replace with the real scene.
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
An inkpot tips over a stack of notes. Nobody moves to catch it.
#enter mage
The mage just stares at it.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("mage")
mage: ...That was three weeks of work. Don't laugh.
~ add_disposition("mage", 1)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
