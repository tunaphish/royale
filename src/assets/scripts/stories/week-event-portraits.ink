// Duel week event. Slay the Spire's Living Wall: empty, transform or upgrade a slot.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
Three founders share one wall. Their eyes were painted by someone who was afraid of them, and they all speak at once.
Forget. Change. Grow.
* {can("empty")} [Listen to the first<outcome>Empty a slot or treat an injury</outcome>]
    ~ empty_slot()
    You try to remember what it was, and the portrait looks pleased.
* {can("transform")} [Listen to the second<outcome>Transform an action</outcome>]
    ~ transform_slot()
    Your hands know something new. They won't say what it cost.
* {can("upgrade")} [Listen to the third<outcome>Upgrade an action</outcome>]
    ~ upgrade_slot()
    It was always in there, the portrait says. You were in the way.
- -> END
