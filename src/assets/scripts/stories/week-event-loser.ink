// Duel week event. Slay the Spire's Dead Adventurer: search for gold or a relic, at a rising risk of a fight.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

VAR risk = 25
VAR purse = false
VAR ring = false
VAR nothing = false

#place training
Someone is lying under the trees, in last Saturday's colours. Whatever did this left deep tracks. They aren't old.
-> body

=== body ===
+ [Go through their things<outcome>Find 30 gold, a relic or nothing. {risk}% chance of a hard fight</outcome>]
    -> search
+ [Leave them be<outcome>Nothing happens</outcome>]
    You close their eyes and keep to the path.
    -> END

=== search ===
~ temp luck = roll(1, 100)
{ luck <= risk:
    Behind you, the tracks have something standing in them.
    ~ start_fight("full")
    -> END
}
~ risk = risk + 25
~ temp pick = roll(1, 3)
-> find(pick)

// what's found, or the next thing along if that's been found already
= find(pick)
{
- pick == 1 && not purse:
    ~ purse = true
    ~ add_gold(30)
    A purse, still tied. They hadn't spent any of it.
- pick == 2 && not ring:
    ~ ring = true
    ~ add_relic("")
    Their hand is closed around something. You open it one finger at a time.
- pick == 3 && not nothing:
    ~ nothing = true
    A letter, half written. You put it back.
- else:
    -> find(pick % 3 + 1)
}
{ purse && ring && nothing:
    There's nothing else to take.
    -> END
}
A branch cracks, somewhere close.
-> body
