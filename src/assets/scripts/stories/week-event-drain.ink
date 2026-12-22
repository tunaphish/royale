// Duel week event. Slay the Spire's Scrap Ooze: HP for a chance at a relic, both rising.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

VAR cost = 3
VAR odds = 25

#place dorm
Something is stuck in the washroom drain, and shining. Something else is down there with it.
-> drain

=== drain ===
+ [Reach in<outcome>Lose {cost} HP. {odds}% chance of a random relic</outcome>]
    ~ temp luck = roll(1, 100)
    ~ add_hp(-cost)
    { luck <= odds:
        ~ add_relic("")
        It lets go all at once. You both go backwards.
        -> END
    }
    ~ cost = cost + 1
    ~ odds = odds + 10
    {Teeth, or something doing their job.|You had it. It had you, too.|It's enjoying this.|Your arm has stopped feeling cold, which can't be good.}
    -> drain
+ [Leave it<outcome>Nothing happens</outcome>]
    It gurgles after you, disappointed.
    -> END
