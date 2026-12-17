// Duel week: what's happening, one knot each, played in the box on the stage as it is.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md
// The scene picks the knot (scenes/week/Week.tsx); `them` is who it's about.
// HP, gold and finds show by themselves: say what happened, not the numbers.

INCLUDE game.ink

-> END

=== dead_slot ===
Nothing on the schedule for you this slot. Something else turns up.
-> END

=== training ===
{name_of(them)} is your partner for this one. One round.
-> END

=== elite ===
{name_of(them)} has been waiting for a real fight. Two rounds.
-> END

=== infirmary ===
The infirmary smells of soap and iron. Someone sees to your bruises.
-> END

=== treasure ===
Midweek, the instructors hand out what came back from the front.
-> END

=== no_events ===
Nothing's going on this time: every event this week has already happened. You take the slot to rest.
-> END

=== saturday ===
Saturday morning. The infirmary patches you up for the afternoon.
-> END

=== duel ===
The whole school is watching. {name_of(them)} steps into the ring. Three rounds.
-> END

=== won ===
{name_of(them)} goes down, and stays down. The week was worth it.
-> END

=== lost ===
You're on the ground, and the week is over.
-> END
