// Royale payoff (grudge): the student you wronged is waiting.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

{name_of(them)} steps out of a doorway, blocking the way.
{them}: Remember me? I remember you.
~ set_thread(them, "")
* [Fight]
    ~ start_fight(them)
* { gold() >= 20 } [Pay them back, with interest]
    ~ add_gold(-20)
    {them}: ...Fine. We're done.
* [Apologize]
    { band(them) == "hostile":
        {them}: Too late for that.
        ~ start_fight(them)
    - else:
        ~ add_disposition(them, 1)
        {them}: Don't do it again.
    }
-
-> END

=== after ===
That settles that.
-> END
