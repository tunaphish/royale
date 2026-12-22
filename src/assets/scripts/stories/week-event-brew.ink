// Duel week event (placeholder): max HP for HP, or a potion.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place dorm
#enter witch
The witch has a pot going on the dormitory stove. It isn't dinner.
witch: You're the one with the duel. Drink this. It only hurts the first time.
* [Drink it<outcome>Lose 10 HP, gain 6 max HP</outcome>]
    ~ add_hp(-10)
    ~ add_max_hp(6)
    It hurts exactly as much as she said. Then it doesn't, and you feel like you could carry the stove.
* [Ask for one to go<outcome>Find a random potion</outcome>]
    ~ add_potion("")
    witch: Coward's portion. Don't leave it in the sun.
- -> END
