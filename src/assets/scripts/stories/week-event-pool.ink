// Duel week event. Slay the Spire's Purifier: an emptied slot.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
Off the running trail there's a pool with no wind on it. Your reflection looks tired of holding everything.
* {can("empty")} [Let something go<outcome>Empty a slot or treat an injury</outcome>]
    ~ empty_slot()
    It sinks without a ripple. Your reflection looks better than you do.
* [Leave it still<outcome>Nothing happens</outcome>]
    You don't touch the water.
- -> END
