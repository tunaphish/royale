// Royale: a student walks in on the player, after a beat at a place. Brings `them` on itself (`enters` in its data).
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// off_guard() says who was caught: "you" (they found the player) or "them" (the player saw them first).
// A fight started while the player is caught off guard is their ambush.

INCLUDE game.ink

{ off_guard() == "you":
    -> caught
}
-> catching

=== caught ===
A footstep behind you, too close.
#enter them
{ thread(them) == "owes-you":
    {them}: Easy. It's me. I owe you one, remember?
    ~ set_thread(them, "ally")
    {them}: Go on. I didn't see you.
    -> END
}
{them}: Don't turn around too fast.
* [Fight back]
    ~ start_fight(them)
* [Talk your way out]
    { band(them) == "hostile" || band(them) == "cold" || thread(them) == "grudge":
        {them}: Nice try.
        ~ start_fight(them)
    - else:
        {them}: ...Fine. Not today.
        ~ set_thread(them, "wary")
    }
* [Run]
    You bolt. Something catches your shoulder on the way out.
    ~ add_hp(-6)
    When you look back, they're gone.
-
-> END

=== catching ===
Footsteps. Someone comes in from the dark without seeing you.
#enter them
It's {name_of(them)}.
* [Strike first]
    ~ start_ambush(them)
* [Let them pass]
    You hold still. {name_of(them)} looks right past you, and goes.
* [Step out and talk]
    { band(them) == "warm" || band(them) == "close":
        {them}: Oh, thank god. It's you.
        ~ set_thread(them, "ally")
        {them}: Let's not get in each other's way.
    - else:
        {them}: Stay where I can see you.
        ~ set_thread(them, "wary")
        They back out the way they came.
    }
-
-> END

=== after ===
{name_of(them)} won't be walking in on anyone else.
-> END
