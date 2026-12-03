// Placeholder for the royale: talking with the thief when you run into them.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale scenes are casual, like hangouts: they can shift disposition with `~ add_disposition`.

INCLUDE game.ink

#wait 400
#bg forest
#light dim
#fade in
#wait 600
#ambience crickets 0.3
#enter thief
thief: Oh, it's you. Keep your voice down.
thief: Half the arena's three trees over, and they're not friendly.
* [Thank them for the warning]
    you: Thanks. I owe you one.
    ~ add_disposition("thief", 1)
    thief: You do. I'll collect.
* [Ask what they've found]
    you: Find anything good out here?
    thief: Plenty. None of it's yours.
-
#fade out
#wait 600
-> END
