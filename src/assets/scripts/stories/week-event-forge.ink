// Duel week event. Slay the Spire's Ominous Forge: an upgrade, or a relic with an injury.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md

INCLUDE game.ink

#place town
The forge at the edge of town is lit, hours after dark. The anvil's still ringing. Nobody's there.
* {can("upgrade")} [Use the fire<outcome>Upgrade an action</outcome>]
    ~ upgrade_slot()
    You work until your arms give out. Somebody else's hammer keeps time.
* [Search the back room<outcome>Find a random relic, get a random injury</outcome>]
    ~ add_relic("")
    ~ injure("")
    It was hanging on a nail, waiting to be tried on. It hadn't finished cooling.
* [Leave the way you came<outcome>Nothing happens</outcome>]
    The hammering starts again when you're out of sight.
- -> END
