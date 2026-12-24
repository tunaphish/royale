// Rena and Eji, years after `rena-lessons.ink`: the scene before their fight, playing itself in time with the song `alive`,
// then what they say during it. Set up in data/cutscenes.ts.
// How to write stories (lines, tags, effects, game state): docs/living/AUTHORING.md
// `#at` is a time in the song, in seconds. Its strong beats: 0.3, 4.05, 6.45, 8.85, 11.25, 13.65. The fight's own opening
// starts at 15.5 (her sword lights on the beat at 16.9), and the drop is at 19.2, as the fight starts.

INCLUDE game.ink

#light unlit 0
#at 0.3
rena: This used to be so much fun. When we were kids.
#at 4.05
#light night 900
#fx moonlight
rena: But... we're not kids anymore.
#at 6.45
#fx rim-light infinite
rena: Are we, Eji?
#at 8.85
#fx falling-leaves infinite
rena: I gave you everything I was going to be.
#at 11.25
#light firelit 500
#fx dusk-glow infinite
#breath deep
rena: And I was happy to. I swear I was.
#at 13.65
#breath heavy
rena: So show me it was worth it.
#at 15.1
#fx stop
#light unlit 300
#breath calm
#at 15.4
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
