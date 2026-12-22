// Duel week event. Slay the Spire's Golden Shrine: gold, or more gold and an injury.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
A clan shrine, tucked between two shelves. The offering box is full, and nobody's here but their god.
* [Kneel, and ask nicely<outcome>Gain 100 gold</outcome>]
    ~ add_gold(100)
    The lid lifts by itself. Not all the way.
* [Break the box<outcome>Gain 275 gold, get a random injury</outcome>]
    ~ add_gold(275)
    ~ injure("")
    Nothing strikes you down. Something does lean on you, for a moment, to see how you take it.
* [Leave it<outcome>Nothing happens</outcome>]
    You've never had a god. It's late to start.
- -> END
