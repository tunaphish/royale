// Duel week event (placeholder): gold for HP, or a potion for gold.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place dorm
A medic is going door to door with a case of empty jars. The front is short on blood, and the academy is paying.
* [Roll up your sleeve<outcome>Lose 10 HP, gain 60 gold</outcome>]
    ~ add_hp(-10)
    ~ add_gold(60)
    The medic fills one jar more than they said they would.
* {gold() >= 25} [Slip them something for the good case<outcome>Lose 25 gold, find a random potion</outcome>]
    ~ add_gold(-25)
    ~ add_potion("")
    The case has a false bottom. Of course it does.
* [Pretend to be asleep<outcome>Nothing happens</outcome>]
    The footsteps wait outside your door for a while.
- -> END
