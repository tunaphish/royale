// Duel week event. Slay the Spire's Bonfire Spirits: an action burned for HP.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
Older students are burning their notes behind the yard. Things they learned here, and don't want any more. They make room for you.
The flames lean toward you, waiting.
* {can("burn")} [Give it something<outcome>Burn an action. The better it was, the more it heals</outcome>]
    ~ burn_slot()
    It goes up all at once. For a while, nobody by the fire is cold.
* [Just warm your hands<outcome>Nothing happens</outcome>]
    Someone passes you a bottle. You pass it on.
- -> END
