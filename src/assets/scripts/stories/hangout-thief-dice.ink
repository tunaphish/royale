// Placeholder for the school sim: a hangout with the thief. Replace with the real scene.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Hangouts play once each; choices can change moods, disposition and bond.

INCLUDE game.ink

#enter thief
The thief rattles two dice in a cupped hand.
thief: One game. Loser owes a favor.
* [Play it straight]
    you: Fine. No tricks.
    thief: Boring. But fine.
    ~ add_bond("thief", 1)
* [Load the dice]
    The dice come up sixes. The thief's eyes narrow, then crinkle.
    thief: Where did you learn that?
    ~ set_mood("thief", "impressed", 4)
- -> END
