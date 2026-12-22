// Duel week event. Slay the Spire's Hypnotizing Colored Mushrooms: a fight for a relic, or healing with an injury.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
#enter witch
Behind the sheds, the witch's mushroom bed glows in colours you don't have names for. Something is asleep in the middle of it, curled around a glint of metal.
witch: Eat or fight. Don't trample.
* [Wake it<outcome>Fight a beast for a relic</outcome>]
    #enter none
    It opens one eye, then several more.
    ~ start_fight("relic")
* [Eat one<outcome>Heal {max_hp() / 4} HP, get a random injury</outcome>]
    ~ add_hp(max_hp() / 4)
    ~ injure("")
    You feel wonderful. The floor is much closer than it was.
- -> END
