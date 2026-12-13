// Royale payoff (owes-you): the student you helped comes back. Whether they help or betray is their disposition.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Royale storylets: they play on the place as it is (lit, or dark with a lantern), with `them` on stage.

INCLUDE game.ink

A shape drops from a ledge and lands beside you: {name_of(them)}.
~ set_thread(them, "")
{
- band(them) == "hostile" || band(them) == "cold":
    {them}: You helped me once. That was your mistake.
    ~ start_fight(them)
- else:
    {them}: Told you I wouldn't forget. Here. You look like you need it.
    ~ add_hp(20)
    ~ add_loot("potion")
    {them}: We're even. Next time, I won't hold back.
}
-> END

=== after ===
So much for owing you.
-> END
