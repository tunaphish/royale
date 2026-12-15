// Duel week event (placeholder): a technique for a price.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#place training
An older student is drilling alone in the yard. They offer to show you something, the hard way.
* [Learn it (lose 8 HP)]
    ~ add_hp(-8)
    ~ add_technique("")
    It hurts. It sticks.
* [Watch from a distance]
    You learn nothing, but you keep your ribs.
- -> END
