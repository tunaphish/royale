# Making a scene

How to tell a moment with stills and a character's rig together, so it plays like an edit. For both kinds of scene:

- **A cutscene** plays itself to a song and lands on something: a fight, on the drop. Timed with `#at` (`data/cutscenes.ts`).
- **A click-through scene** is any story: the player taps. The same shots and rules, with `#wait` where a cutscene has `#at`.

The worked example is Rena's: `rena-alive.ink`, `?scene=Battle&enemy=rena&cutscene=alive`. Tags are in [`AUTHORING.md`](AUTHORING.md). Or ask Claude: `/scene`.

## The rules

They came from playing Rena's until it was right. Each one was a mistake first.

**Shots**
- **The rig is home.** Open on it and end on it. It talks, blinks and stays where the player will meet them next.
- **A still is a new angle,** drawn for it: from the side, from the ground, a hand. Never a crop of another picture, or cutting around inside one.
- **Black is a shot too,** for one line that should land alone.
- **Never cut from rig to rig.** Rig to still, still to still, and still to rig are fine. A close-up of the rig counts as the rig.
- **Two or three stills are plenty** for twenty seconds. Give each three seconds or more.
- **The camera holds still.** Move it once, for a reveal: slowly (about 3s), starting a moment after the picture is up, and hold a second where it ends.
- **What moves is in the picture:** hair, cloth, tassels, a flame. No blinks in stills, no leaves or petals over the screen.

**Words**
- **Never a new picture and a new line at once:** nobody can read and look. Clear the line, change the picture, wait half a second or more, then the next line.
- **Let a line rest:** at least half a second after it has typed out, more for one that matters.
- **The biggest picture has no words.**

**Cuts**
- **On a beat,** if there's a song.
- **Go through the dark** when two pictures are far apart in light or motion: the first one's lights go down, the next comes up out of it. Also into anything loud, like a fight's opening.
- **Never move the camera while pictures dissolve:** what's behind slides.
- **Before a fight, end on the rig in the dark, talking,** eyes lit. The fight's opening grows out of it and stays as it is.

**Sound**
- **Quiet first.** A place's own sound (wind, crickets), a line, a pause. Then black, one line on its own, and the song starts at full, not faded in; a pause, and the first cut.
- **A sound for what's seen** (a draw, a flame), under the song. Take one away as often as you add one.

## The shot list

Write this and agree on it before drawing anything. For a click-through scene, leave out the times.

| Time | Picture | What moves | Sound | Line |
|---|---|---|---|---|
| -10 | rig, moonlight | | wind, crickets | |
| -8.6 | | | crickets fade | This used to be so much fun. |
| -6.4 | | | | When we were kids. |
| -4.9 | black (`#light black`) | | | |
| -3.5 | | | | But... we're not kids anymore. |
| 0 | | | the song | |
| 1.65 | **still:** her face from the side | loose strands, tassel | | |
| 2.6 | | | | Are we, Eji? |

A cutscene's time is its song's: the drop can't move, so more time means fewer stills, or starting before the song (`leadMs`).

## The prompt for a still

Attach, in this order: the character's art (their rig's `base.png`, or `front.png`), a picture showing anything the shot needs (their weapon), and the place's background. Fill in the brackets.

```
Create one illustration: a cutscene still for a 2D story game.

THE SHOT
[Where the camera is and how close: "a very close side view", "an extreme low angle, from the ground at her feet". What she is doing. What is large, what is small, what is out of the picture. Where the one light comes from, its color, and what it catches.]
Mood: [a few words].

THE CHARACTER (attached image 1 [and 2])
[Name], an adult [woman/man] in [their] [age], [a few words]. Match them exactly: [face, hair, ornaments, clothes, weapon, in words]. Fully dressed, clothes worn neatly; the drama is in the light and the angle.

THE PLACE (attached image [n])
[Where, when, its colors.] Simple shapes.

STYLE
Exactly the drawing style of image 1: detailed anime pixel art, visible square pixels all of one size, crisp dark outlines, flat cel shading in a few hard-edged tones, limited palette. Not painterly, not smooth, no airbrush, no blur, no photo texture.
Cinematic, like a key frame from a dark action anime: hard contrast, large areas of near-black, one clear light, a strong silhouette.

FRAMING
Tall vertical picture, 9:16, drawn all the way to every edge as one finished scene. Everything that matters is in the upper two thirds. The lower third is quiet and falls into darkness, because the game's text box covers it. No text, no logo, no border, no panels, no speed lines, no falling leaves or petals.
```

Look for: the same face, hair and clothes as their rig; one pixel size; nothing important in the bottom third; and things that must agree between stills (the moon was full in one of Rena's and a crescent in another).

## In the game

- **The file** is `images/stills/<who>-<shot>.png`. Its light is painted in, so show it under `#light flat`, and it needs no normal map.
- **What moves** is in `data/stills.ts`: patches (`breezes`), measured on the picture. Everything in a patch bends, so keep them off faces, hands and hard edges. Long hair gets a `wave`; tassels move as one. A flame: `scripts/stills/glow.py fire`.
- **Sounds:** look in the game and `~/Documents/royale/sounds/` first. `scripts/sounds/make.py` makes the ones that needed work.

A cut, in a click-through scene, and going through the dark:

```ink
thief: Hand it over.
#clear
#light flat 0
#still thief-hand cut
#wait 700
thief: Slowly.

#clear
#light unlit 450
#wait 450
#light night 900
#still none
thief: Good.
```

In a cutscene the waits are `#at` times instead. A tap ends a `#wait` early, so nobody is held up.

## Checking it

- `node scripts/scenes/play.mjs cutscene rena alive 5,9,14` or `… story <story>`: plays it hidden, says what changes when, and puts pictures side by side.
- `scripts/rigs/.venv/bin/python scripts/scenes/beats.py <song>`: its beats, and where it gets loud.
- A tap or Space pauses a cutscene in dev builds, with its time in the corner. Notes like "9.3, too fast" are all it takes.

Pictures don't show how it feels: the owner plays it, with sound.
