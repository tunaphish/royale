// Placeholder for the school sim: a hangout with the witch. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter witch
witch: You're in my light.
* [Move aside and read too]
    You read in silence. The witch turns a page when you do.
    ~ add_bond("witch", 1)
* [Ask about the book]
    witch: It's about people who ask questions. It ends badly.
    ~ set_mood("witch", "irritated", 2)
- -> END
