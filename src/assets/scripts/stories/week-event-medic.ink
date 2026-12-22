// Duel week event. Slay the Spire's The Cleric: healing or an emptied slot, for gold.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place cafeteria
A medic from the front is drinking alone, sleeves still rolled up. They look you over like a bill they're adding up.
* {gold() >= 35} [Pay for the usual<outcome>Lose 35 gold, heal {max_hp() / 4} HP</outcome>]
    ~ add_gold(-35)
    ~ add_hp(max_hp() / 4)
    Quick hands, cold fingers. They don't put the glass down once.
* {gold() >= 50 && can("empty")} [Ask them to take something out<outcome>Lose 50 gold, empty a slot or treat an injury</outcome>]
    ~ add_gold(-50)
    ~ empty_slot()
    You wake up lighter. They won't say where it goes afterwards.
* [Let them drink<outcome>Nothing happens</outcome>]
    They raise the glass to you as you go. It isn't a toast.
- -> END
