// Duel week event. Slay the Spire's Transmogrifier: an action transformed.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place dorm
The mirror at the end of the hall is a beat behind you. Tonight it isn't copying you at all. It's practising.
* {can("transform")} [Copy it<outcome>Transform an action</outcome>]
    ~ transform_slot()
    You match it, move for move, until you can't tell who's leading.
* [Turn it to the wall<outcome>Nothing happens</outcome>]
    You hear it going on without you.
- -> END
