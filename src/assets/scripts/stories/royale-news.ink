// Royale: what just happened, one knot each, played in the box on the place as it is.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// The scene picks the knot (`newsOf` and `fightNews` in model/royale/narrate.ts); `them` is who it's about.
// Gold and loot show by themselves as rewards, and HP is in the menu: say what happened, not the numbers.

INCLUDE game.ink

-> END

=== dark_toll ===
The dark presses in, cold and close. It takes something out of you.
-> END

=== potion ===
You drink a potion. Warmth spreads back into your limbs.
-> END

=== beat_fauna ===
The beast goes down and stays down.
-> END

=== beat_student ===
{name_of(them)} is out.
-> END

=== fled ===
You get away, but not cleanly. Some of what you carried is left behind.
-> END

=== ambushed ===
Something moves in the dark.
-> END

=== final ===
Every light has gone out but this one. {name_of(them)} is here.
-> END

=== out ===
You are out of the royale.
-> END

=== after_fight ===
You catch your breath.
-> END

// A fight about to start: who, and who struck first. Each ends on the choice into Battle.

=== fight_fauna ===
A {name_of(them)} comes at you.
-> fight

=== fight_student ===
You square up to {name_of(them)}.
-> fight

=== fight_ambushed ===
{name_of(them)} comes at you!
-> fight

=== fight_ambushing ===
You catch {name_of(them)} off guard.
-> fight

=== fight ===
+ [Fight]
-> END
