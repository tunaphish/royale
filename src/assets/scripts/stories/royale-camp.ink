// Royale situation: a student has made camp. Sharing the fire is the tent visit.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

#ambience crickets 0.3
A small fire in a sheltered corner. {name_of(them)} sits beside it.
{them}: Sit, if you're not here to fight.
* [Share the fire]
    ~ add_disposition(them, 1)
    ~ add_history(them, "tent")
    ~ add_hp(10)
    You sit. For a while neither of you says anything. It's almost like the week.
    { band(them) == "warm" || band(them) == "close":
        ~ set_thread(them, "ally")
        {them}: If it comes down to us two, let's at least make it a good fight.
    }
* [Wait until they sleep, then rob them]
    You wait in the dark until their breathing slows.
    ~ add_gold(20)
    ~ add_loot("potion")
    ~ set_thread(them, "grudge")
* [Attack while they're sitting down]
    ~ start_ambush(them)
* [Leave them to it]
    You leave them to the fire.
-
-> END

=== after ===
The fire burns on without anyone beside it.
-> END
