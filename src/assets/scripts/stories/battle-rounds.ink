// Battle: between rounds when the enemy is dressed as someone (one of the duel week's cast fighting as the thief),
// a knot for each round after the first (round_2, round_3). `them` is who it is.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md
// When it ends, Battle shows the technique they picked: its name and its sound. Lead into it.

INCLUDE game.ink

-> END

=== round_2 ===
{name_of(them)} staggers back, and catches their breath.
* [Had enough?]
  you: Had enough?
  {name_of(them)} only laughs.
* [Say nothing.]
  You keep your guard up.
- {name_of(them)} squares up again.
-> END

=== round_3 ===
{name_of(them)} is breathing hard now. So are you.
* [Last one.]
  you: Last one.
* [Say nothing.]
  You wait for them to move first.
- {name_of(them)} grins, and tries something new.
-> END
