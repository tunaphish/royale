// Placeholder for the royale: a visit to Rena's tent.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#wait 400
#bg cafeteria
#light firelit
#fade in
#wait 600
#ambience crickets 0.35
Rena has strung a blanket between two branches and somehow made it cosy.
#enter rena
rena: Welcome to the finest establishment in the arena. Tea?
* [Accept the tea]
    It's terrible. You drink all of it.
    ~ add_disposition("rena", 1)
    rena: You're a good liar. I like that.
* [Ask about the others]
    rena: The knight's camped by the river. Don't tell her I told you.
-
#fade out
#wait 600
-> END
