// Battle: Rena between rounds, a knot for each round after the first (round_2, round_3).
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Each knot is the trash talk before the next round: they talk, you may answer.
// When it ends, Battle shows the technique she picked: its name, her pose and its sound. Lead into it.

INCLUDE game.ink

-> END

=== round_2 ===
Rena sheathes her blade, slowly, as if there were nobody here.
rena: You're loud. Your feet, your breathing.
rena: Even the cafeteria line is quieter than you.
* [Is that all you've got?]
  you: Is that all you've got?
  rena: No.
* [Say nothing.]
  You hold still, and try to be quiet.
  rena: Better.
- rena: Watch my hands, then.
-> END

=== round_3 ===
#sfx window-advance
rena: Hm.
rena: I'll have to close the counter late.
* [Sorry about that.]
  you: Sorry about that.
  rena: You will be.
* [Then let's finish it.]
  you: Then let's finish it.
- rena: One more cut.
-> END
