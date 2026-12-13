// Royale: arriving at a place. The scene has lit it (or left it dark) before this plays; a storylet there plays next.
// How to write stories (lines, tags, effects, game state): src/assets/scripts/AUTHORING.md
// One line, picked at random, for where the player is. Placeholder writing.

INCLUDE game.ink

{ in_dark():
    {~The lamps here are dead. You have only your own light.|Dark. The kind that leans on you.|Nothing burns here any more. The air tastes of metal.}
    -> END
}
{ here():
- "bell-tower": {~The stairwell winds up into the bell's shadow.|Rope dust hangs in the air. The bell is very still.}
- "old-library": {~Shelves of swollen books lean against each other.|Somebody's initials are carved into every desk.}
- "chapel": {~Pews in rows, a draught under the door, candles burned to stubs.|The stained glass throws colour on the dust.}
- "old-dormitory": {~A corridor of doors, half of them open.|Bunks with no mattresses. A name scratched on a bedpost.}
- "refectory": {~Long tables, chairs still pushed in, as if lunch never ended.|Your steps echo off the high ceiling. Nowhere to hide here.}
- "fencing-hall": {~Old piste lines on the floor. Masks hang on their hooks like faces.|The hall smells of rust and floor polish.}
- "cloister": {~A square of sky over the arches. Everything here is seen from everywhere.|Moss between the flagstones, and a dry fountain in the middle.}
- "boiler-room": {~Pipes knock somewhere in the walls. It's warm down here.|A bank of switches, most of them rusted in place.}
- "headmasters-house": {~Portraits of headmasters watch the hall.|The house is tidy, as if someone still lives here.}
- "footbridge": {~The river runs fast under narrow boards.|The bridge sways under you. Nobody gets across without being seen.}
- "boathouse": {~Water slaps the hulls of upturned boats.|Oars on the wall, and a door to the river.}
- "greenhouse": {~Glass panes fogged over, the plants gone wild.|Something has been eating the herbs.}
- else: You arrive.
}
-> END
