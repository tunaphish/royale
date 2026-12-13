// Royale situation: a student caught in a snare. Opens a thread either way.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

#sfx attack
A wire has someone by the ankle, strung up off the floor. It's {name_of(them)}.
{them}: Don't just stand there. Get me down!
* [Cut them loose]
    You saw through the wire. {name_of(them)} drops, rubs their ankle, and looks at you a long moment.
    ~ set_thread(them, "owes-you")
    ~ add_history(them, "aided")
    {them}: I won't forget this.
* [Cut them loose, for a price]
    {them}: Fine. Take it. Just get me down.
    ~ add_gold(15)
    ~ set_thread(them, "wary")
    You cut the wire and pocket the gold.
* [Empty their pockets and leave them hanging]
    ~ add_gold(25)
    ~ add_loot("potion")
    ~ set_thread(them, "grudge")
    ~ add_history(them, "humiliated")
    {them}: You'll pay for this.
* [Finish them]
    You draw while they hang there.
    ~ start_ambush(them)
-
-> END

=== after ===
The wire still sways over where {name_of(them)} fell.
-> END
