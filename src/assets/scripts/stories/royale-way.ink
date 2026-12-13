// Royale: a place picked on the menu's map, one passage away. The map has zoomed to it; this says how the way there looks, then asks.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// Reads the way: way_to() (the place's name), way_dark(), way_secret(). Ends in "Go here" / "Not now" (ask_to_go_here, in game.ink).

INCLUDE game.ink

{
- way_secret() && way_dark():
    A way only you know, to {way_to()}. Not a lamp along it.
- way_secret():
    A way only you know, to {way_to()}.
- way_dark():
    The way to {way_to()} is dark. The cold in it bites.
- else:
    The lamps are lit all the way to {way_to()}.
}
-> ask_to_go_here
