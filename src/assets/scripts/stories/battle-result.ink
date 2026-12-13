// Battle: how a fight ended, one knot each (won, lost, fled), played in the box when it's over.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// `them` is who the fight was with (the character on stage). The choices after it (continue, fight again) are Battle's.

INCLUDE game.ink

-> END

=== won ===
{name_of(them)} goes down. You won.
-> END

=== lost ===
The floor comes up to meet you. You lost.
-> END

=== fled ===
You break away and run. You got away.
-> END
