// Duel week event (placeholder): a relic for HP.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
Behind a shelf in the library, a stair goes down to a cellar nobody mentions.
* [Go down<outcome>Lose 12 HP, find a random relic</outcome>]
    ~ add_hp(-12)
    ~ add_relic("")
    Something down there bites. You come back up with something anyway.
* [Leave it<outcome>Nothing happens</outcome>]
    Some doors stay shut for a reason.
- -> END
