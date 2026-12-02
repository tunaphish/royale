// Placeholder for the school sim: a hangout with the mage. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each and give their bond in ink: `~ add_bond`, then the student's reaction.

INCLUDE game.ink

#enter mage
The mage has covered the blackboard in runes.
* [Admire the work]
    ~ add_bond("mage", 1)
    mage: It's nothing. It's three weeks of nothing. ...Thanks.
* [Point out a mistake]
    ~ set_mood("mage", "flustered", 4)
    mage: Where? ...Oh. Oh no.
- -> END
