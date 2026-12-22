// Duel week event (placeholder): a relic for gold, or gold for telling.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place town
#enter thief
The thief has a coat full of other people's things, and is in a hurry to have less of them.
thief: No questions, good price. You look like you've got a Saturday problem.
* {gold() >= 90} [Buy something<outcome>Lose 90 gold, find a random relic</outcome>]
    ~ add_gold(-90)
    ~ add_relic("")
    thief: Never met you.
* [Keep watch for a cut<outcome>Gain 30 gold</outcome>]
    ~ add_gold(30)
    You lean on a wall and look bored. It turns out you're good at it.
* [Run when the guards come<outcome>Lose 6 HP, find a random potion</outcome>]
    ~ add_hp(-6)
    ~ add_potion("")
    You go over a wall badly. Something from the coat came with you.
- -> END
