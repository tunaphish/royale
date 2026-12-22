// Duel week event (placeholder): max HP for gold, or a relic for HP.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
#enter mage
The mage has pushed four tables together and chalked a circle across all of them.
mage: I need a volunteer, or I need more chalk. Either would do.
* {gold() >= 35} [Buy the chalk<outcome>Lose 35 gold, gain 5 max HP</outcome>]
    ~ add_gold(-35)
    ~ add_max_hp(5)
    The circle hums, and so do you. It doesn't wear off.
* [Volunteer<outcome>Lose 15 HP, find a random relic</outcome>]
    ~ add_hp(-15)
    ~ add_relic("")
    mage: Fascinating. Can you still feel your hands? Here, keep this. I don't want it near me.
* [Back away slowly<outcome>Nothing happens</outcome>]
    The door closes behind you. A moment later, something goes off.
- -> END
