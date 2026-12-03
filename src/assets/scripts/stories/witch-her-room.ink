// Placeholder for the school sim: The witch, star "Her room". Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

// opening: the song plays in the black, then the place, its lights, and whoever you came for last
#wait 600
#bg forest
// the fire is still far off: quiet crackling through the trees
#ambience fire 0.15
#light night
#fade in
#wait 800
#ambience crickets 0.35
#fx moon-behind
#fx campfire at bottom
The witch's room smells of smoke and dried herbs.
witch: Shut the door. The walls listen.
#enter witch
witch: Come in, then.
#still witch-2
She steps close enough that you can count her lashes.
witch: You came. I wondered if you would.
#still none
// the star lights: sparkles on them and a banner, with their next line
~ rank_up("witch")
witch: Well. Sit, before I change my mind.
~ add_disposition("witch", 2)

// closing: to black, and back to school
#fade out
#wait 800
you: I should get back. My heart's still going.
-> END
