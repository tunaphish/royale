// Duel week event (placeholder): a technique for a price.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
An older student is drilling alone in the yard, slamming their fists into a stone post. They offer to show you, the hard way.
* [Participate<outcome>Lose 8 HP, pick a technique</outcome>]
    ~ add_hp(-8)
    ~ pick_technique()
    You slam your fist into the stone. Your knuckles are bleeding. It sticks.
* [Abstain<outcome>Find a random potion</outcome>]
    ~ add_potion("")
    You watch from a distance. When they leave, a vial is sitting by the post.
- -> END
