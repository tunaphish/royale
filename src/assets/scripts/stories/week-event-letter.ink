// Duel week event (placeholder): gold or rest.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place dorm
A letter from home, with money folded into it, asking you to write back tonight.
* [Keep the money<outcome>Gain 40 gold</outcome>]
    ~ add_gold(40)
    You'll write next week.
* [Write back, and sleep early<outcome>Heal 12 HP</outcome>]
    ~ add_hp(12)
    You fall asleep halfway through the second page.
- -> END
