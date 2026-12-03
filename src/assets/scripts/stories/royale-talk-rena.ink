// Placeholder for the royale: talking with Rena when you run into her.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#wait 400
#bg forest
#light dim
#fade in
#wait 600
#ambience crickets 0.3
#enter rena
rena: Hey! You're still in. Good.
rena: I'm not looking for a fight. Are you?
* [Not with you]
    you: Not with you. Not today.
    ~ add_disposition("rena", 1)
    rena: Then let's both get through this.
* [Maybe later]
    you: Ask me again in the final zone.
    rena: Charming.
-
#fade out
#wait 600
-> END
