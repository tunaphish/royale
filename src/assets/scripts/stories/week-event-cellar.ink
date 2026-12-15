// Duel week event (placeholder): a relic for HP.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#place library
Behind a shelf in the library, a stair goes down to a cellar nobody mentions.
* [Go down (lose 12 HP)]
    ~ add_hp(-12)
    ~ add_relic("")
    Something down there bites. You come back up with something anyway.
* [Leave it]
    Some doors stay shut for a reason.
- -> END
