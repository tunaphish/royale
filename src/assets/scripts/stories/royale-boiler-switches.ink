// Royale signature storylet (the boiler room): the switches that feed the lamps. Once known, keep a wing lit longer.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

Pipes, gauges, and a wall of old switches, each labelled with a wing in faded paint.
{ knows("boiler"):
    -> switches
}
~ learn("boiler")
You work out what they do: they feed the lamps, wing by wing. Next time you'll know which to throw.
-> leave

=== switches ===
* [Throw the switch for the next wing to go dark]
    ~ keep_lit()
    Somewhere out there, a dying lamp steadies.
* [Leave them be]
-
-> leave

=== leave ===
-> END
