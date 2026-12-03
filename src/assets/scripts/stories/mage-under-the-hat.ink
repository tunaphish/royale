// Placeholder for the school sim: the mage, star "Under the hat". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg pikrepo
#light dim
#fade in
#wait 800
#fx god-rays-behind infinite
#ambience crowd 0.3
Town, on a day off. A wide hat bobs through the crowd ahead of you.
#enter mage
The mage tugs it lower as you pass a shop window.
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("mage")
mage: It's not for show. It keeps the world out. Mostly.
~ add_disposition("mage", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back to campus.
-> END
