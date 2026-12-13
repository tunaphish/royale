// Royale pool storylet: searching a place.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

~ temp found = RANDOM(1, 3)
You go through every corner.
{ found:
- 1:
    ~ add_gold(8)
    A few coins in a drawer.
- 2:
    ~ add_loot("potion")
    A stoppered vial: a healing draught.
- else:
    Nothing but dust.
}
-> END
