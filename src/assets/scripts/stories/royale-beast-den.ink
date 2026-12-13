// Royale pool storylet: a beast's den. Fight it, or try to creep past.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

Bones on the floor, and something breathing in the corner.
* [Fight it]
    You get the first blow in.
    ~ start_ambush("beast")
* [Creep past it]
    ~ temp lucky = RANDOM(1, 2)
    { lucky == 1:
        You hold your breath and make it past.
    - else:
        A bone cracks under your foot. It wakes.
        ~ start_fight("beast")
    }
-
-> END

=== after ===
The beast is still. Whatever it was guarding is yours.
~ add_loot("potion")
-> END
