// Duel week event. Slay the Spire's The Divine Fountain: every injury treated (only comes up with one).
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place library
Below the library's last stair, a crack in the stone, and water coming up through it. No shrine. No clan's seal. Nobody has claimed this.
* [Wash<outcome>Treat every injury</outcome>]
    ~ treat_all()
    It works like the priests' magic works, only nobody asks you to thank them. It just comes up out of the ground.
* [Go back up<outcome>Nothing happens</outcome>]
    You can feel it through the floor all the way to your room.
- -> END
