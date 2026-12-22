// Duel week event. Slay the Spire's We Meet Again!: gold, a potion or an action for a relic.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place cafeteria
#enter rena
Rena sits down across from you and takes a chip off your plate.
rena: You owe me one. I've decided it's today.
* {gold() >= 60} [Pay her back<outcome>Lose 60 gold, find a random relic</outcome>]
    ~ add_gold(-60)
    ~ add_relic("")
    rena: Look at you, solvent. Here. I was going to give you this anyway.
* {potions() > 0} [Slide a bottle over<outcome>Lose a random potion, find a random relic</outcome>]
    ~ lose_potion()
    ~ add_relic("")
    She sniffs it, shrugs, and swaps it for something out of her coat.
* {can("give")} [Teach her something<outcome>Give up an action, find a random relic</outcome>]
    ~ give_slot()
    ~ add_relic("")
    She has it in four tries. By the fourth, you've lost it.
* [Say you don't remember<outcome>Nothing happens</outcome>]
    rena: I do.
- -> END
