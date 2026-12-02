// Placeholder for the school sim: a hangout with the witch. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter witch
witch: You're in my light.
* [Move aside and read too]
    You read in silence. The witch turns a page when you do.
    ~ add_bond("witch", 1)
    witch: ...You can come back tomorrow.
* [Ask about the book]
    ~ set_mood("witch", "irritated", 2)
    witch: It's about people who ask questions. It ends badly.
- -> END
