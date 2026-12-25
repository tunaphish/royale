// Rena and Eji, years after `rena-lessons.ink`: the scene before their fight, playing itself in time with the song `alive`,
// then what they say during it. Set up in data/cutscenes.ts.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md
// `#at` is a time in the song, in seconds; below 0 the song hasn't started. Beats it lands on: 1.65, 7.65, 12.15.
// The fight's own opening starts at 15.5 (in the dark: her eyes are lit already; her sword lights at 16.8), and the drop is at 19.2, as the fight starts.
// She opens and closes it herself (her rig); between, each still is another angle, held for three seconds or more. What moves is in them (data/stills.ts):
// the camera only moves once, slowly, out from the blade to her. Their light is painted in, so the mood is `flat` for them.
// Never two things to look at at once: a line clears just before a cut, the cut lands on the beat with the box empty,
// and the next line starts once the picture has been seen (half a second or more).

INCLUDE game.ink

// her, in the moonlight, before the song: the crickets hush as she speaks
#light night 0
#ambience wind 0.5
#ambience crickets-near 0.3
#fx moonlight infinite
#fx rim-light infinite
#at -8.6
#ambience crickets-near stop
rena: This used to be so much fun.
#at -6.4
rena: When we were kids.

// black, and only her words; then the song starts, and nothing else for a moment
#at -4.9
#clear
#fx stop
#light black 800
#at -3.5
rena: But... we're not kids anymore.
#at -0.8
#clear
#at 0
#ambience wind 0.25

// her face, from the side
#at 1.65
#light flat 0
#still rena-profile cut
#at 2.6
rena: Are we, Eji?
#at 4.5
rena: I gave you everything I was going to be.
// its lights go down, so the blade doesn't burst in
#at 7.2
#clear
#light unlit 450

// from the ground, and not a word: the blade, and slowly out to her, looking down at you
// (never wider than this: its moon is a crescent)
// out of the dark: the blade's own fire first, then the light comes up round it, and only then does the camera move
#at 7.65
#sfx sword-draw 0.9
#light flat 1100
#ambience blade-fire 0.6
#still rena-draw
#fx embers infinite
#camera 1.9 at 0.6 0.85
#at 8.1
#camera 1.2 at 0.42 0.5 2900

// she holds there a moment (the camera is done at 11); its lights go down, the blade last, and she's there in the dark, her eyes lit (the still fades where it is; she's already in her place)
#at 12.15
#sfx lights-out 0.6
#ambience blade-fire stop
#ambience wind 0.8
#fx stop
#light unlit 500
#at 12.6
#breath deep
#glow on
// no blinking: it would put them out
#eyes open
#still none
#camera 1
#at 13.1
rena: And I was happy to. I swear I was.
#at 15.05
rena: So show me it was worth it.
#at 16.75
#eyes blink
-> END

=== round_2 ===
rena: You waited for the light.
* [You taught me that.]
  you: You taught me that.
  rena: I know. I was there.
* [Say nothing.]
  You keep your eyes on the ring, the way she showed you.
  rena: Good. Eyes open.
- rena: I'm not going slow anymore.
-> END

=== round_3 ===
#breath heavy
rena: Do you know how many nights I read those books alone?
* [I would have stayed.]
  you: I would have stayed.
  rena: That's why I never asked.
* [Then show me what's in them.]
  you: Then show me what's in them.
  She almost smiles.
- rena: Everything you have, Eji. Like I said.
-> END

=== won ===
Her sword goes out. So does the light behind her.
rena: ...Look at you.
rena: Shoulders back.
-> END

=== lost ===
Something taps you on the forehead, very gently.
rena: You're dead.
rena: Again. I've got time.
-> END

=== fled ===
You run. She lets you. She always lets you win the race.
-> END
