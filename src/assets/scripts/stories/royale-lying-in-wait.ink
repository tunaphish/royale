// Royale situation: a student lying in wait. Knowing the footbridge's planks turns it around.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern). This one brings `them` on itself (`enters` in its data).

INCLUDE game.ink

Too quiet. Someone is here, waiting for you to take one more step.
* { here() == "footbridge" && knows("rotten-planks") } [Lure them onto the rotten planks]
    You step wide of the soft boards. Someone follows, doesn't, and goes through to the knee.
    #enter them
    It's {name_of(them)}.
    ~ start_ambush(them)
* [Call them out]
    #enter them
    {them}: Smart. Doesn't matter.
    ~ start_fight(them)
* [Back away the way you came]
    Something flies past your ear as you go. Then another, closer. You never see who.
    ~ add_hp(-6)
-
-> END

=== after ===
Nobody is waiting for you now.
-> END
