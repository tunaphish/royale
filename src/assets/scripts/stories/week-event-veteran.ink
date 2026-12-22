// Duel week event (placeholder): max HP for HP, or rest for gold.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place classroom
An instructor back from the front sits alone in the dark classroom, a bottle on the desk and one sleeve pinned up.
* [Ask how it happened<outcome>Lose 5 HP, gain 3 max HP</outcome>]
    ~ add_hp(-5)
    ~ add_max_hp(3)
    They show you instead of telling you. You'll be harder to put down for it.
* {gold() >= 20} [Bring a better bottle<outcome>Lose 20 gold, heal 18 HP</outcome>]
    ~ add_gold(-20)
    ~ add_hp(18)
    Neither of you talks about the war. You sleep better than you have all week.
* [Leave them to it<outcome>Nothing happens</outcome>]
    You close the door quietly.
- -> END
