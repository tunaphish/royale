// Duel week event. Slay the Spire's Golden Idol: a relic, then one of three prices.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place classroom
A clan's trophy case, in an empty classroom. The lock is for show. You can feel the ward humming in your teeth.
* [Take it<outcome>Find a random relic. The ward goes off</outcome>]
    ~ add_relic("")
    The humming stops. Then every pane in the case turns toward you.
    * * [Run through the glass<outcome>Get a random injury</outcome>]
        ~ injure("")
        You're three corridors away before you look at what it did to you.
    * * [Break the ward with your hands<outcome>Lose {max_hp() / 4} HP</outcome>]
        ~ add_hp(-(max_hp() / 4))
        It breaks. So, nearly, do you.
    * * [Stand still and let it take its due<outcome>Lose {max_hp() * 8 / 100} max HP</outcome>]
        ~ add_max_hp(-(max_hp() * 8 / 100))
        It takes a little of you, politely, and goes back to sleep.
* [Leave it<outcome>Nothing happens</outcome>]
    Someone fought for that. Probably.
- -> END
