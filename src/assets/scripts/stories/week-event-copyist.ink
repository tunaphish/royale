// Duel week event. Slay the Spire's Duplicator: an action copied.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
The night copyist doesn't look up. There's a queue of one, and it's you.
* {can("copy")} [Show them something<outcome>Copy an action into an empty slot</outcome>]
    ~ copy_slot()
    They hand it back twice. You can't tell which was yours.
* [Let them work<outcome>Nothing happens</outcome>]
    The pen never stops.
- -> END
