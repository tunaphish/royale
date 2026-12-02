// Placeholder for the school sim: a hangout with the mage. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter mage
mage: Have you seen a toad? About this big. Answers to Professor.
* [Help look]
    You find the toad in a drawer. The mage looks at you like you hung the moon.
    ~ add_bond("mage", 2)
* [Say you haven't]
    mage: Right. Of course. Never mind.
- -> END
