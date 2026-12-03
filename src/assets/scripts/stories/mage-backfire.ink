// Placeholder for the school sim: the mage, star "Backfire". Replace with the real scene.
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
The classroom still smells of smoke from Friday.
mage: Hey. Wait.
#enter mage
The mage is singed at the edges.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("mage")
mage: That spell would've hit me too. You pulled me out. I owe you.
~ add_disposition("mage", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back.
-> END
