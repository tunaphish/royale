// Royale: the intro. Plays once a run, before the first place, with the stage still black: being brought in,
// not knowing where. The first place lights up after it ends.
// The first time is told in full; after that (knows("the-drop")), a shorter version.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

{ knows("the-drop"): -> again }
#wait 800
Dark. Cloth over your eyes, knotted tight behind your head.
Your wrists are cuffed behind your back.
A hand on your shoulder steers you forward. Footsteps around you. More than yours.
Nobody speaks.
you: Where are we going?
No answer. The hand only pushes harder.
A door. Cold air. Tile underfoot, then gravel, then something soft and damp.
A long way. Longer than the school grounds should go.
The hand stops you, and presses you down onto your knees.
~ learn("the-drop")
-> free

=== again ===
#wait 800
The blindfold. The cuffs. The same silent walk.
{~Gravel, then grass.|A door, then cold air, then a long way.|Someone else breathing beside you. Then they're led away.}
The hand presses you down onto your knees.
-> free

=== free ===
#sfx window-advance
A key turns. The cuffs fall away.
Fingers at the knot behind your head.
The blindfold comes off.
-> END
