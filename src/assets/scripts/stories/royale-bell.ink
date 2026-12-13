// Royale: a bell. Plays on the place as it is, between storylets: the bell, each student who has fallen since the last one (a toll each), and what goes dark next.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Reads the bell being heard: bell_number(), bell_fallen(i), bell_next(), final_place().

INCLUDE game.ink

{ bell_number() == 0:
    #sfx bell
    The lamps of the Old Campus flicker on. A voice carries over the grounds.
    -> next
}
#sfx bell
The bell tolls. {bell_next() == "": The last time.} The voice reads the fallen.
-> fallen(0)

=== fallen(i) ===
{ bell_fallen(i) != "":
    #sfx bell
    {bell_fallen(i)}.
    -> fallen(i + 1)
}
{ i == 0:
    No one. Everyone is still standing.
}
-> next

=== next ===
{
- bell_next() == "":
    The last lamp burns at {final_place()}. Everything else is dark.
- bell_next() == "final":
    At the next bell, every lamp goes out but one.
- else:
    At the next bell, the {bell_next()} goes dark.
}
-> END
