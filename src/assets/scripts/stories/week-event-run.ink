// Duel week event (placeholder): max HP for HP, or rest.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place training
#enter rena
Rena is lacing her boots at the edge of the woods.
rena: Twice around the ridge. You coming, or are you saving yourself for Saturday?
* [Keep up with her<outcome>Lose 6 HP, gain 4 max HP</outcome>]
    ~ add_hp(-6)
    ~ add_max_hp(4)
    You don't keep up. You do finish.
* [Lie down in the grass<outcome>Heal 10 HP</outcome>]
    ~ add_hp(10)
    She passes you twice. The second time, she throws a pinecone at you.
- -> END
