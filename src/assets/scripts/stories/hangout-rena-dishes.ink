// Placeholder for the school sim: a hangout with Rena. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter rena
rena: If you're going to stand there, grab a towel.
* [Dry the dishes]
    You dry. Rena washes. It's almost peaceful.
    ~ add_bond("rena", 1)
* [Tell a joke]
    rena: That's awful. <i>Tell me another.</i>
    ~ set_mood("rena", "cheerful", 4)
- -> END
