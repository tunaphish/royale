// Royale: the results, once the run is over. One thing to a line, in words, never numbers; the gold made shows
// as the gold pop-up (show_gold). Reads royale_result(...), result_event(i), result_with(i).
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#fade out 1500
#wait 600
#sfx bell
The bell tolls one last time. The royale is over.
-> placement

=== placement ===
~ temp place = royale_result("placement")
~ temp size = royale_result("size")
{
- place == 1:
    You're the last one standing.
    The voice says your name over the grounds. Nobody can say you didn't earn it.
- place == 2:
    You placed second. So close it hurts.
- place * 2 <= size:
    You placed {placed(place)}. Not bad. Not enough.
- place == size:
    You placed last. Everyone saw.
- else:
    You placed {placed(place)}. Low. It stings.
}
{ royale_result("winner") != "":
    {royale_result("winner")} was the last one standing.
}
-> standing_change

=== standing_change ===
~ temp change = royale_result("elo")
{
- change >= 25: Your ELO climbs a long way.
- change > 0: Your ELO creeps up.
- change == 0: Your ELO doesn't move.
- change > -15: Your ELO slips.
- else: Your ELO drops a considerable amount.
}
-> money

=== money ===
~ temp made = royale_result("gold")
{
- made > 0:
    ~ show_gold()
    You walk out with gold you didn't have this morning.
- made < 0:
    You come out lighter than you went in.
- else:
    Your pockets are as empty as when you went in.
}
-> happened(0)

=== happened(i) ===
~ temp who = result_with(i)
{ result_event(i):
- "beaten": You beat {who}.
- "beat-you": {who} beat you.
- "fled": You ran from {who}.
- "aided": You helped {who}.
- "spared": You spared {who}.
- "humiliated": You humiliated {who}.
- "tent": You shared {who}'s fire.
- "talked": You talked with {who}.
- "bet": You bet against {who}.
- "": -> found
- else: Something happened with {who}.
}
-> happened(i + 1)

=== found ===
{ royale_result("loot") != "":
    {royale_result("loot")}. They vanish with the arena.
}
{ royale_result("injured"):
    Something in you is broken. The infirmary is waiting.
}
-> END

=== function placed(n) ===
{ n:
- 1: ~ return "first"
- 2: ~ return "second"
- 3: ~ return "third"
- 4: ~ return "fourth"
- 5: ~ return "fifth"
- 6: ~ return "sixth"
- 7: ~ return "seventh"
- 8: ~ return "eighth"
}
~ return "{n}th"
