// Placeholder for the school sim: a hangout with the mage. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter mage
mage: Have you seen a toad? About this big. Answers to Professor.
* [Help look]
    You find the toad in a drawer.
    ~ add_bond("mage", 2)
    mage: You found him! I owe you. I really owe you.
* [Say you haven't]
    mage: Right. Of course. Never mind.
- -> END
