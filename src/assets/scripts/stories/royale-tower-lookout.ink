// Royale signature storylet (the bell tower): the lookout. Teaches the roof walk; once known, shows who's standing.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

You climb the stairs to the bell. The whole Old Campus is spread out below, its lamps flickering.
{ knows("roof-walk"):
    You count the lanterns still moving down there. Still standing: {standing()}.
- else:
    ~ learn("roof-walk")
    A plank walk runs along the rooftops, from just under the bell to the old dormitory. You'll remember that.
}
-> END
