// Placeholder for the school sim: a hangout with the mage. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter mage
The mage has covered the blackboard in runes.
* [Admire the work]
    mage: It's nothing. It's three weeks of nothing.
    ~ add_bond("mage", 1)
* [Point out a mistake]
    mage: Where? ...Oh. Oh no.
    ~ set_mood("mage", "flustered", 4)
- -> END
