// Duel week event. Slay the Spire's Shining Light: HP for two random upgrades.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
#enter mage
The mage has chalked a circle across the reading room floor, and it's burning white. It isn't supposed to be on yet.
mage: Oh, good. Would you walk through that? I'd do it, but I know what it is.
* {can("upgrade")} [Walk through<outcome>Lose {max_hp() / 5} HP, upgrade 2 random actions</outcome>]
    ~ add_hp(-(max_hp() / 5))
    ~ upgrade_random(2)
    mage: And you're still the same height. Remarkable.
* [Walk around<outcome>Nothing happens</outcome>]
    You take the long way, along the shelves. The light follows you for a while.
- -> END
