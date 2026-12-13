// Royale signature storylet (the footbridge): the rotten planks, a trap for later.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

The footbridge sways over black water. Half the planks are soft with rot.
{ knows("rotten-planks"):
    You know which boards hold. Most people don't.
- else:
    ~ learn("rotten-planks")
    You learn which boards hold your weight. Anyone chasing you wouldn't know.
}
-> END
