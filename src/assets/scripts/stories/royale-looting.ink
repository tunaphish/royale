// Royale situation: a student going through someone's things.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

{name_of(them)} is crouched over a pack someone left behind, going through it fast.
* [Demand a share]
    {them}: Half. Then you walk away.
    ~ add_gold(10)
    ~ set_thread(them, "wary")
* [Take all of it]
    {them}: Try it.
    ~ start_fight(them)
* [Slip away before they see you]
    You back off into the shadows.
-
-> END

=== after ===
The pack is yours now.
~ add_gold(10)
-> END
