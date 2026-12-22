// Duel week event. Slay the Spire's The Ssssserpent: a lot of gold, and an injury.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place classroom
A clan envoy has your name already written at the top of the page. Only the bottom is empty.
It's nothing, the envoy says. A formality. You'd be doing us a kindness.
* [Sign<outcome>Gain 175 gold, get a random injury</outcome>]
    ~ add_gold(175)
    ~ injure("")
    The ink is warm, and it isn't ink. The envoy folds the page away before it's dry.
* [Put the pen down<outcome>Nothing happens</outcome>]
    Another time, says the envoy, and leaves the pen with you.
- -> END
