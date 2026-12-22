// Duel week event. Slay the Spire's World of Goop: gold for HP, or gold lost.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place classroom
You're ankle deep before you smell it. Someone left a vat running in the alchemy room, and it's eating the floor, and your purse has gone in.
There's more gold down there than you dropped.
* [Go in after it<outcome>Lose 11 HP, gain 75 gold</outcome>]
    ~ add_hp(-11)
    ~ add_gold(75)
    You come out with both fists full and no eyebrows.
* [Get out<outcome>Lose 20 to 50 gold</outcome>]
    ~ temp dropped = roll(20, 50)
    ~ add_gold(-dropped)
    You watch it go under. It doesn't even bubble.
- -> END
