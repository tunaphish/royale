// Duel week event. Slay the Spire's The Woman in Blue: potions for gold.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place town
#enter witch
The witch has a folding table, three bottles and no sign.
witch: Buy one. Or buy three. Don't stand there being poor at me.
* {gold() >= 20 && potions() <= 2} [Buy one<outcome>Lose 20 gold, find a random potion</outcome>]
    ~ add_gold(-20)
    ~ add_potion("")
    witch: One. How careful of you.
* {gold() >= 30 && potions() <= 1} [Buy two<outcome>Lose 30 gold, find 2 random potions</outcome>]
    ~ add_gold(-30)
    ~ add_potion("")
    ~ add_potion("")
    witch: Not together. Or do, and tell me about it.
* {gold() >= 40 && potions() == 0} [Buy all three<outcome>Lose 40 gold, find 3 random potions</outcome>]
    ~ add_gold(-40)
    ~ add_potion("")
    ~ add_potion("")
    ~ add_potion("")
    She folds the table up under her arm. That's her day done.
* [Keep walking<outcome>Nothing happens</outcome>]
    witch: See you Saturday, then. One way or another.
- -> END
