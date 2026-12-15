// Duel week event (placeholder): spend gold on a potion, or on a bet.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md

INCLUDE game.ink

#place cafeteria
A table in the cafeteria is taking bets on Saturday's duels. Yours is on the board.
* {gold() >= 30} [Bet 30 gold on yourself]
    ~ add_gold(-30)
    ~ add_potion("")
    The bookie throws in a vial "for luck".
* [Buy the table a round instead]
    ~ add_max_hp(3)
    You leave feeling better than you should.
* [Walk past]
    Talk is cheap.
- -> END
