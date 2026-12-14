// Battle: the thief between rounds, a knot for each round after the first (round_2, round_3).
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Each knot is the trash talk before the next round: they talk, you may answer.
// When it ends, Battle shows the technique they picked: its name, their pose and its sound. Lead into it.

INCLUDE game.ink

-> END

=== round_2 ===
thief: Huh. Lucky.
thief: That's all that was, you know. Nobody gets lucky twice.
* [Keep telling yourself that.]
  you: Keep telling yourself that.
  thief: Oh, I will.
* [Say nothing.]
  You don't answer. You just raise your hands again.
  thief: The quiet type. Great.
- thief: Fine. Gloves off.
-> END

=== round_3 ===
#sfx attack
The thief spits, and wipes their mouth on a sleeve.
thief: Okay. Okay! You're <i>annoying</i>.
* [Give up?]
  you: Ready to give up?
  thief: <frenzy>Never.</frenzy>
* [Your guard's slipping.]
  you: Your guard's slipping.
  thief: My guard's not what you should be worried about.
- thief: I was saving this one.
-> END
