// Duel week event. Slay the Spire's Lab: potions.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place classroom
The alchemy lab is unlocked, and the shelves are labelled in a hand you can't read.
* {potions() < 3} [Help yourself<outcome>Fill your empty potion slots</outcome>]
    ~ add_potion("")
    ~ add_potion("")
    ~ add_potion("")
    You take what fits in your coat, and turn the rest to face the wall.
* [Close the door<outcome>Nothing happens</outcome>]
    You lock it behind you. Somebody ought to.
- -> END
