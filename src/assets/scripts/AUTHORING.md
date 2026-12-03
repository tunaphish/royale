# Writing stories

How to write a story for the game in [ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md).
This page covers what the game adds on top of plain ink: how lines show up,
stage directions, text effects and game state.

## Setting up a story

- One story per file: `src/assets/scripts/stories/<key>.ink`. The file name is the story's key.
- Start every story with `INCLUDE game.ink`.
- Nothing else to register. The game finds the file and compiles it when it starts;
  a compile error stops the game with the error message.
- Every story plays from the top. The player's place in a story isn't saved,
  only game state (stats, flags, dispositions, see below).

**Testing:** run `npm run dev` and open
`http://localhost:5173/royale/?scene=Dialogue&storyKey=<key>` to jump straight into a story.

- **Tag mistakes show up when the game starts.** Every tag in every story is
  checked when `npm run dev` loads the game: unknown tags, misspelled moods or
  effects, missing images or sounds, wrong arguments. If anything is wrong, the
  loading screen lists each problem with its file and line (`forest.ink:28`),
  and you tap "continue anyway" to play. A tag with a problem does nothing.
- **Testing doesn't touch your real save.** Runs started with `?scene=` use their
  own save slot, so flags and dispositions carry over from one test to the next.
  Add `&newgame` to start the test fresh.

## Lines

| You write | It shows as |
| --- | --- |
| `thief: You're late.` | The thief speaking, as a plain line (no name plate: the stage shows who's talking). |
| `you: Who are you?` | The player speaking, in quotes. |
| `Plain text` | Narration, in italics. |
| `* [Choice]` | A choice button, as in normal ink. |

- Every line shows in the message box at the bottom.
- The speaker is any character with art in `images/characters/` (the same key
  `#enter` takes), or `you` for the player. The speaker sets the line's voice;
  their name isn't shown, so put them on stage (`#enter`) before they talk.
- A name that isn't a speaker stays part of the line, so narration like
  `Note: the doors lock at nine.` is fine. Loading the game in dev flags a
  line that starts with an unknown lowercase name (`theif:`), in case it's a typo.
- When choices come up, the line before them stays above them, dimmed, so the
  player can see what they're answering.
- Lines type out one letter at a time, pausing briefly after `.` `,` `!` `?`.
  The first tap finishes the line, the next tap continues.

### Voices

Typing plays a little blip on every letter, like old RPG text boxes. Each speaker has one steady sound, so you can tell who's talking by ear.

- A character's lines use that character's voice.
- The player's lines and narration use the player's voice.
- `#voice <key>` gives one line a different voice; `#voice none` makes it silent.
- Every voice is in `src/data/characters.ts`: each character's next to their name, and the player's and the default one at the top. A character without a voice gets the default one.
- A voice is a tone: a `wave` (`square` is buzzy, `saw` raspy, `triangle` soft, `sine` pure) and a `freq` in Hz (around 150 is low and gruff, 600 high and small). Optional: `length` of each blip in ms (50 by default), `duty` for square waves (0.5 hollow, 0.125 thin and nasal), and `slide` to bend each blip's pitch in cents (negative falls, positive rises). Example: `{ wave: 'square', freq: 140 }`.
- A voice can play a sound file instead: `{ sound: 'my_blip', pitch: -200 }`, with the file in `src/assets/audio/sfx`.

```ink
you: Who's there?
witch: It's only me.
The fire pops. #voice none
```

## Text effects

Lines and choices can use HTML-like tags:

| Markup | Effect |
| --- | --- |
| `<b>bold</b>`, `<i>italic</i>` | Bold, italic |
| `<span class="red">text</span>` | A style. Several at once: `class="red big"` |
| `<frenzy>text</frenzy>` | Each letter shakes |

Styles available now: `red`, `big`. New styles and effects are added in code
(`src/scenes/ui/textStyles.module.css` and `src/scenes/ui/RichText.tsx`).

Things ink won't allow inside text:

- **No empty tags** like `<i></i>`: ink reads `<>` as glue.
- **No `#` or `//` inside a tag**: ink reads them as a tag and a comment.

## Stage directions

Tags set the scene. They take effect as soon as the story reaches them and stay
until something changes them, across lines and choices.

Two words remove things, always the same way:

- **Pictures go away with `none`:** `#bg none`, `#enter none`, `#foreground none`, `#still none`.
- **Sounds and effects end with `stop`:** `#music stop`, `#ambience stop`, `#fx stop`.

### Picture

| Tag | What it does |
| --- | --- |
| `#bg <key>` | Background, from `images/backgrounds/`: `#bg supermarket` |
| `#bg none` | Removes the background. |
| `#enter <character> [emotion]` | Puts a character on stage, from `images/characters/`. `#enter thief angry` shows `thief-angry.png`. |
| `#enter none` | The character leaves the stage. |
| `#foreground <key> [backlit]` | An image over everything, e.g. leaves: `#foreground layers/sakura`. `backlit` lights it from behind. It can also be a web address, written with escaped slashes: `#foreground https:\/\/example.com/leaves.png`. |
| `#foreground none` | Removes the foreground. |
| `#still <key>` | A still for a big moment, from `images/stills/`: `#still witch-2`. It fades in over the character, is lit like them (a `<key>_n.png` normal map next to it is used), and hides the character and foreground while it's up. |
| `#still none` | Fades the still out; the character and foreground come back. |

### Sound

| Tag | What it does |
| --- | --- |
| `#music <song>` | Loops a song from `audio/music/`, replacing the current one. In the school, a scene's song is already playing when it starts (see [School scenes](#school-scenes)); `#music` replaces it. |
| `#music stop` | Stops the music. |
| `#sfx <sound>` | Plays a sound from `audio/sfx/` once. |
| `#ambience <sound> [volume]` | Loops a background sound (fire, wind, rain) alongside the music, fading in. Volume is 0 to 1, default 1. Several can play at once; the same sound again changes its volume. |
| `#ambience <sound> stop` | Fades that sound out. |
| `#ambience stop` | Fades out every ambience sound. |

Music and ambience stop when the story ends.

### Timing

| Tag | What it does |
| --- | --- |
| `#fade out [ms]` | Fades the whole stage to black (the page's own off-black, so the stage disappears into it), over 1000ms unless you give a time. Text still shows: lines said in the black are said over nothing. |
| `#fade in [ms]` | Fades the stage back from black. |
| `#transition <kind> <out\|in> [ms]` | Goes to black, or back from it, with a transition. Kinds: `fade` (the same as `#fade`) and `iris` (a circle closes on the middle of the stage, or opens from it). 1000ms unless you give a time: `#transition iris out 800`. |
| `#wait <ms>` | Holds the story there for a moment before what follows (the tags after it, then the next line). A tap ends the wait early. |

Tags take effect the moment the story reaches them, so set things up in the
black and `#fade in` to reveal them all at once, then `#wait` between steps
that should land one after another.

### Lighting

Lighting has two parts:

- **The mood** (`#light`) is the darkness: how dark and what color everything is
  where no light reaches. It has no lights of its own.
- **Lights are effects** (`#fx`): the moon, a fire, a lamp, a spell. Start, stop
  and place them like any other effect.

A typical scene uses one mood and a light or two:

```ink
#light night 2000
#fx moon-behind
#fx campfire at bottom
```

`#light <mood> [fade ms]` changes the darkness, fading over 500 ms unless you
give a time. Stories start with `flat`, which shows the art exactly as drawn.

<!-- generated: moods -->
| Mood | Use it for |
| --- | --- |
| `flat` | No lighting: art exactly as drawn. Every story starts here. |
| `forest-day` | Daytime under trees: green shade, brightened by sunlight FX like `dappled-light`. |
| `dim` | A dim room, an overcast day: everything readable, nothing bright. |
| `rainy` | Rain or a storm by day: grey-blue and gloomy. Pairs with `rain`. |
| `snowy` | Snow by day: cold, pale blue-grey. Pairs with `snow`. |
| `firelit` | Indoors at night, lit by fire or candles: warm, deep shadows. |
| `night` | Outdoors at night: cool blue. Add the moon, a campfire, street lights. |
| `pitch-dark` | Almost black: for scenes lit only by effects (a lamp, a spell, a single fire). |
| `city-night` | A purple city night under signs and screens. |
<!-- end generated -->

Moods are defined in `src/data/lighting.ts`. This table is written from the comments there by `npm run docs`; edit those, not the table.

### Effects

| Tag | What it does |
| --- | --- |
| `#fx <id>` | Plays an effect for its usual length (lights last until stopped). |
| `#fx <id> <ms>` / `#fx <id> infinite` | Plays it for that long, or until stopped. |
| `#fx <id> at <character> [part]` | Plays it on the character on stage, following them: on their `chest` (the default), `face` or `feet`. `#fx heal-burst at rena face` |
| `#fx <id> at <spot>` | Plays it at a named spot on the stage: `center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right`. |
| `#fx <id> at <x> <y>` | Plays it at an exact spot, as fractions of the stage: `at 0.5 0.95` is bottom middle. |
| `#fx <id> stop` | Stops it; particles already in the air finish and lights fade out. |
| `#fx stop` | Stops every effect, lights included. To keep the moon up, stop effects by name instead. |

Options combine: `#fx heal-burst 800 at thief`.

**Lights.** Each is placed to look right played without `at`.

<!-- generated: lights -->
| Effect | What it is |
| --- | --- |
| `soft-light` | A soft, warm key light on the character's face. |
| `warm-light` | A strong warm light on the character's face, like a fire just off stage. |
| `candlelight` | A small flickering candle close to the character's face. |
| `moonlight` | Moonlight from the front, with a deeper blue from the upper right. |
| `moon-behind` | The moon behind the character: lights the background and outlines them in blue. |
| `neon-signs` | Pink and cyan signs, one in front, one to the upper right. |
| `hanging-lamp` | A lamp swinging overhead. |
| `street-lights` | Passenger seat at night: street lights passing overhead, again and again. |
| `dashboard-glow` | A cool glow from below the stage, like a car's dashboard. |
<!-- end generated -->

**Other effects.**

<!-- generated: effects -->
| Effect | What it is |
| --- | --- |
| `green-motes` | Green and gold sparkles drifting up over the whole stage, until stopped. |
| `bond-note` | Bond going up in the school: a few pink and gold music notes rise from a character. Play it `at <character> face`; they spread around the head. |
| `stat-note` | A social stat going up in the school: blue music notes rise from a character, or the middle of the stage. |
| `rank-up` | A star lighting with a student (a bond deepening): gold sparkles burst out around them, with a warm glow. |
| `heal-burst` | A quick upward burst of light, e.g. healing. |
| `impact` | Screen hit: a short shake and white flash. |
| `strike-spark` | A blade connecting: a quick spray of white-hot sparks and a brief glow. Play it `at` the spot that's hit. |
| `crit-burst` | A critical hit: a big burst of gold sparks and crosses, a flash of light, and a hard shake. Play it `at` the spot that's hit. |
| `player-hurt` | Taking a hard hit: a red flash, a jolt, and a spray of red sparks. Play it `at` where the blow lands. |
| `guard-hit` | A blow caught on a guard: a small jolt and a spray of blue sparks. Play it `at` where the blow lands. |
| `evade-dash` | Slipping a blow: green afterimages scattering wide and a soft green glow. Play it `at` where the blow would have landed. |
| `parry-clash` | Turning a blow back: a ring of white sparks, a spinning cross, a bright flash and a sharp jolt. Play it `at` where the blow is caught. |
| `campfire` | A campfire with its own glow, flames, embers drifting up past the character, and smoke behind them. Play it `at bottom`. |
| `falling-leaves` | Leaves drifting down and tumbling over the whole stage, some far behind the character, a few close in front. Runs until stopped. |
| `dappled-light` | Sunlight through a leaf canopy: patches of sun over everything on stage, swaying a little in the wind, and a soft warm light from the upper left. Use with `#light forest-day`. |
| `god-rays` | God rays: slanted shafts of sunlight from the upper left, slowly fading in and out across the stage in front of the character, with dust drifting through them and a soft warm light. Looks best in a dim mood, like `forest-day`. |
| `god-rays-behind` | God rays from behind: the same shafts of sunlight as `god-rays`, but between the background and the character, with the sun behind them lighting their edges. Dust still drifts in front. Looks best in a dim mood, like `forest-day`. |
| `rain` | Steady rain over the whole stage: fine drops far behind the character, bigger faster ones in front, and splashes along the ground. Play it `at bottom` so the splashes land on the ground. Pairs with `#light rainy`. |
| `snow` | Gentle snowfall over the whole stage: small flakes drifting down behind the character, a few big soft ones close in front. Runs until stopped. Pairs with `#light snowy`, or `#light night` and `#fx moonlight` for a snowy night. |
<!-- end generated -->

Effects are defined in `src/data/fx.ts` and tuned in the FX lab (`?scene=FxLab`). These tables are written from the comments there by `npm run docs`; edit those, not the tables.

## Game state

`game.ink` gives every story functions that read and change the game, so
choices can matter beyond one story:

| Function | Returns / does |
| --- | --- |
| `stat("perception")` | A number, 0 if never set |
| `flag("knows_timeline")` | true or false |
| `~ set_flag("knows_timeline", true)` | Sets a flag |
| `disposition("rena")` | How a student feels about the player: -10 (hostile) to 10 (close), 0 if never set |
| `~ add_disposition("rena", 1)` | Changes a disposition (kept within -10 to 10) |
| `bond("rena")` | Points toward the student's next star, from hanging out; back to 0 when a star lights |
| `~ add_bond("rena", 1)` | More bond, shown as notes rising from Rena; write her reaction on the next line |
| `~ add_gold(8)` | Gives gold, shown as a pop-up; write who's paying on the next line |
| `~ add_stat("wit", 2)` | Raises a stat; a social stat (`nerve`, `wit`, `charm`) shows notes and a banner |
| `has_star("rena-first-meeting")` | true once that constellation star is lit |
| `~ rank_up("rena")` | Shows a star lighting with Rena: sparkles on her and a "bond deepened" banner, with the next line. Only in the scene of a star lit with her |
| `history("rena", "humiliated")` | true if that happened between you and the student in a royale |

```ink
{ flag("knows_timeline"):
    You already know how this ends.
- else:
    ~ set_flag("knows_timeline", true)
    So that's how it ends.
}
```

- Values only one story needs can be plain ink variables (`VAR`); they reset each time the story plays.
- Values the rest of the game needs go through these functions; they're saved.
- In Inky, these functions return 0 or false and change nothing, so stories still preview there.
- Dispositions fall into bands: -10 to -6 hostile, -5 to -2 cold, -1 to 1 neutral, 2 to 5 warm, 6 to 10 close.
  Check a band with a comparison: `{ disposition("rena") >= 2: ... }` is warm or better.
- `relationship()` and `add_relationship()` are the old names for `disposition()` and `add_disposition()`. They still work.

## School scenes

Constellation stars, hangouts, activities and school events are stories too.
Each one in `src/data/school/stars.ts`, `hangouts.ts`, `activities.ts` or
`events.ts` names its story (`scene: 'rena-first-words'`), and the game plays it
when the player hangs out with the student, does the activity, or the event
happens. Every activity that uses the day has a scene (only the shop doesn't):
it sets the place and its ambience, narrates ("The lesson seems to go on
forever."), and gives its rewards (`~ add_stat("wit", 2)` then "You feel
yourself getting smarter."). Choices or small games can go in the middle.

- Each student is always at one place. Going up to them shows their greeting
  (`greeting` in `students.ts`) and whether the bond is about to deepen. Then
  it plays their next star if it's ready, else one of their hangouts the player hasn't seen yet
  (each plays once), else their plain hangout story (`hangout` in `students.ts`,
  e.g. `hangout-rena.ink`), which plays every time and gives its own bond.
- A star needs bond (`bond` in `stars.ts`), earned by hanging out. A hangout
  story gives its bond itself, with `add_bond`: put it right before the student's
  reaction, so the notes rise as they say it. Every hangout story has to call it
  somewhere (a test checks). Choices can also change disposition:

```ink
#enter rena
rena: If you're going to stand there, grab a towel.
* [Dry the dishes]
    ~ add_bond("rena", 1)
    rena: Man, you're good at this. Thanks for staying.
* [Tell a joke]
    ~ add_disposition("rena", 1)
    rena: That's awful. <i>Tell me another.</i>
- -> END
```

- Rewards work the same way anywhere: `~ add_gold(8)` then `rena: Here's your pay.`
  shows the gold pop-up as Rena says it, and `~ add_stat("wit", 2)` shows a banner.
- A school scene gives its rewards (bond, gold, stats) itself, in ink, and its entry
  in the data lists which with `gives` (`gives: ['gold']`). The game checks at
  startup that the two agree, so a scene that pays has to say so in both places.

- When the story ends, the player goes back to the school, and the star lights
  or the data's effects apply (intel, history, lost time…). Effects carry no
  words: **the story says what happened**. A detention that costs the day says
  so in its scene; a grudge is `~ add_disposition("thief", -2)` followed by
  `thief: I won't forget this.`
- **Nothing shows after a scene:** the school moves straight on (the next
  day's card, or the place). So the story has to say everything that happened
  and give its rewards itself. Anything you can do in ink, do in ink: rewards,
  `add_disposition`, `set_flag`. The data's effects are only for what ink
  can't do (learning intel, history, losing days), and the story narrates them.
- **A star's scene shows its own rank-up:** call `~ rank_up("rena")` while
  she's on stage, right before the line it should play with (sparkles on her,
  and "Your bond with Rena deepened!"). Every star lit with a student calls it
  once (a test checks); nothing else does, including `auto` stars, which happen
  on their own like events.
- `has_star(...)` is true from the next scene on: a star lights after its own scene ends.
- To test one: `?scene=Dialogue&storyKey=rena-first-words`, or play it from the school with `?scene=School`.

### Opening and closing a school scene

The school fades to black before every scene and back after it. The stage is
**empty and black when your story starts**: no background, no one on it, flat
light. The scene's song is already playing: each kind of scene has a default
(`music` in `src/data/school/index.ts`), and an entry in the data can name its
own (`music: 'day-with-coffee'`). `#music` in the story replaces it.

Build the scene up in this order, so the character, who the player is waiting
for, comes last:

1. **Music:** already playing. `#wait 600` to let it play in the black.
2. **Background:** `#bg`, `#foreground` and `#light`, the place in its mood (as `locations.ts` lights it). Then `#fade in` and `#wait 800`.
3. **Lights:** the place's light `#fx` (`infinite`), so they come up after the room does.
4. **Ambience:** `#ambience`, if the place has a sound.
5. **Narration:** a line or two setting the scene.
6. **A cue that someone's coming:** an `#sfx` (a door, footsteps), or their voice before they're on stage (`rena: Psst. Over here.`).
7. **The character:** `#enter` with their first line.

Close it in black: after the last beat, `#fade out`, `#wait 800`, and a line
from the player, like `you: I should get back.` Then the school fades back in.

```ink
INCLUDE game.ink

#wait 600
#bg cafeteria
#foreground layers/foliage
#light dim
#fade in
#wait 800
#fx warm-light infinite
The cafeteria has emptied out. Someone waves you over to the counter.
rena: Psst. Over here.
#enter rena
rena: You didn't hear this from me, but the knight cried at the orientation.
* [Lean in]
    ~ add_bond("rena", 1)
    rena: Finally, someone who listens.
* [Change the subject]
    rena: Fine. Be like that.
-

#fade out
#wait 800
you: I should get back.
-> END
```

This is a convention, not a rule: break it when a scene calls for it (open
on the character mid-sentence, stay in the dark longer, skip the cue). Only
the fades to and from the school are automatic.

## Royale scenes

Friday's royale plays short, casual scenes, like hangouts:

- **Talk** and **tent** scenes, when the player meets a student on the map
  (`royale-talk-<student>`, `royale-tent-<student>`). List them per student
  in `ENCOUNTERS` (`src/data/royale/content.ts`). A student without a talk
  scene gets a stock line; one without a tent scene has no tent to visit.
  They can shift disposition with `~ add_disposition("thief", 1)`.
- **Events** on the map's event nodes (`royale-event-<id>`), listed in
  `EVENTS` there. What an event does to HP, gold and potions is in that data,
  not in ink; the story only tells it.

Like school scenes, the map fades to black before the scene and back after,
and the stage starts empty: open it yourself (`#bg`, `#light`, `#fade in`)
and end in black (`#fade out`).

## Example

```ink
INCLUDE game.ink

-> camp

=== camp ===
#bg forest
#enter rena
#light night 1500
#fx moon-behind
#fx campfire at bottom
#ambience fire 0.6
The fire crackles.
rena: You're still awake?
* [I can't sleep] -> talk
* [Just keeping watch] -> watch

=== talk ===
~ add_disposition("rena", 1)
rena: Me neither.
-> END

=== watch ===
// the fire and the moon go out
#fx stop
#light pitch-dark 2000
rena: Suit yourself.
-> END
```
