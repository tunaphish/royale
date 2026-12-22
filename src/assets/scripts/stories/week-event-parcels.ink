// Duel week event. Slay the Spire's Big Fish: healing, max HP, or a relic with an injury.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place dorm
Three parcels outside your door, each sealed by a different clan. Nobody sends you parcels.
* [Eat the hamper<outcome>Heal {max_hp() / 3} HP</outcome>]
    ~ add_hp(max_hp() / 3)
    You eat all of it sitting on the floor. There's a card at the bottom. You don't read it.
* [Put on the coat<outcome>Gain 10 max HP</outcome>]
    ~ add_max_hp(10)
    It fits perfectly. Nobody ever measured you.
* [Open the one with no card<outcome>Find a random relic, get a random injury</outcome>]
    ~ add_relic("")
    ~ injure("")
    The box bites down before it lets go of what's inside.
- -> END
