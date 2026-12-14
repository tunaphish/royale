// Battle: the knight between rounds, a knot for each round after the first (round_2, round_3).
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Each knot is the trash talk before the next round: they talk, you may answer.
// When it ends, Battle shows the technique they picked: its name, their pose and its sound. Lead into it.

INCLUDE game.ink

-> END

=== round_2 ===
The knight sets her shield down, and looks at you properly for the first time.
knight: You've had a teacher.
knight: A poor one. You lead with your shoulder.
* [It got through, didn't it?]
  you: It got through, didn't it?
  knight: Once.
* [Then teach me.]
  you: Then teach me.
  knight: Gladly.
- knight: Stand ready.
-> END

=== round_3 ===
#sfx block
knight: Twice now.
knight: I took an oath not to hold back against anyone who earned it.
* [Then don't.]
  you: Then don't.
* [Say nothing.]
  You steady your breathing. Your arms are shaking.
- knight: So be it.
-> END
