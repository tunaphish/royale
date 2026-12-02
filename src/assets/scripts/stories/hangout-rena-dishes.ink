// Placeholder for the school sim: a hangout with Rena. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter rena
rena: If you're going to stand there, grab a towel.
* [Dry the dishes]
    You dry. Rena washes. It's almost peaceful.
    ~ add_bond("rena", 1)
    rena: Man, you're good at this. Thanks for staying.
* [Tell a joke]
    ~ set_mood("rena", "cheerful", 4)
    rena: That's awful. <i>Tell me another.</i>
- -> END
