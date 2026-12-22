// Duel week event. Slay the Spire's Upgrade Shrine: an upgraded action.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
There's a whetstone by the yard as tall as you are, worn into a saddle by everyone who came before you.
* {can("upgrade")} [Take a turn at it<outcome>Upgrade an action</outcome>]
    ~ upgrade_slot()
    You leave it a little lower than you found it.
* [Leave it<outcome>Nothing happens</outcome>]
    Somebody's waiting behind you anyway.
- -> END
