// Duel week event. Slay the Spire's Wing Statue: HP for an emptied slot, or gold.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
A winged founder kneels at the edge of the yard, stone hands held out, worn smooth where people have held them.
* {can("empty")} [Take its hands<outcome>Lose 7 HP, empty a slot or treat an injury</outcome>]
    ~ add_hp(-7)
    ~ empty_slot()
    The stone closes, just enough. When it opens, you've put something down.
* [Break it open<outcome>Gain 50 to 80 gold</outcome>]
    ~ temp coins = roll(50, 80)
    ~ add_gold(coins)
    A hundred years of offerings, poured in at the neck. Someone will notice by morning.
* [Walk on<outcome>Nothing happens</outcome>]
    You keep your hands in your pockets.
- -> END
