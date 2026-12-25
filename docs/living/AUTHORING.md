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
  only game state (stats, flags, gold, see below).

**Testing:** run `npm run dev` and open
`http://localhost:5173/royale/?scene=Dialogue&storyKey=<key>` to jump straight into a story.

- **Tag mistakes show up when the game starts.** Every tag in every story is
  checked when `npm run dev` loads the game: unknown tags, misspelled moods or
  effects, missing images or sounds, wrong arguments. If anything is wrong, the
  loading screen lists each problem with its file and line (`forest.ink:28`),
  and you tap "continue anyway" to play. A tag with a problem does nothing.
- **Testing doesn't touch your real save.** Runs started with `?scene=` use their
  own save slot, so flags and stats carry over from one test to the next.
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
| `#breath <calm\|deep\|heavy\|none>` | How the character on stage breathes: `calm` (how everyone starts), `deep` (a sigh, nerves, relief), `heavy` (out of breath) or `none`. It lasts until you change it or someone else enters, so put it after `#enter`. Only art set up for it breathes (`rena` so far). |
| `#foreground <key> [backlit]` | An image over everything, e.g. leaves: `#foreground layers/sakura`. `backlit` lights it from behind. It can also be a web address, written with escaped slashes: `#foreground https:\/\/example.com/leaves.png`. |
| `#foreground none` | Removes the foreground. |
| `#still <key>` | A still for a big moment, from `images/stills/`: `#still witch-2`. It fades in over the character, is lit like them (a `<key>_n.png` normal map next to it is used), and hides the character and foreground while it's up. |
| `#still none` | Fades the still out; the character and foreground come back. |
| `#still <key> cut` | Changes at once instead of fading, for a hard cut. `#still none cut` cuts back to the character. |
| `#camera <zoom> [at <x> <y>] [ms]` | Looks closer: `#camera 2.5 at 0.5 0.4` cuts to two and a half times as close, on a point of the picture (0 to 1, across and down; down to 1.5 brings up what the box covers). With a time it moves there: `#camera 3 at 0.5 0.4 2000`. Save that for reveals. `#camera 1` is the whole stage again. Works on the character or a still. Zoom goes up to 6. |
| `#eyes <open\|half\|closed\|blink>` | Holds the character's eyes, until `blink` lets them blink by themselves again. Only for art that can (`rena`, `thief`). |
| `#glow <on\|off>` | The character's eyes light up, or go out. Only for art that can (`rena`, `thief`). |
| `#impact` | An impact frame: the stage flashes in two flat colors with speed lines. For the biggest moment of a scene, once. |
| `#clear` | Empties the message box. |
| `#place <location>` | Sets the stage for a place from `src/data/places.ts`, the way the duel week shows it: background, foreground and mood at once, its lights (`#fx`) and its ambience. Tags after it change any of that. The next `#place` stops the last one's lights and ambience. |

### Sound

| Tag | What it does |
| --- | --- |
| `#music <song>` | Loops a song from `audio/music/`, replacing the current one. In the duel week, the week's song is already playing; `#music` replaces it until the story ends. |
| `#music stop` | Stops the music. |
| `#sfx <sound> [volume]` | Plays a sound from `audio/sfx/` once. Volume is 0 to 1, default 1. |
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
| `#at <seconds>` | Only for a scene that plays itself to a song (`data/cutscenes.ts`): holds it until the song is this far in, so what follows lands on a beat: `#at 4.05`. Below 0 is before the song starts (`leadMs` says how long that is). Every line in one needs its own `#at`, with room to be read before the next. Don't cut to a new picture and start a line at once, as nobody can read and look: `#clear` just before the cut, then give the picture half a second before the next line. Does nothing in other stories. |
| `#card <text>` | A card over the whole screen (`#card Two days later`), with the new-day sound. The story waits for it; taps don't skip it. |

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
| `duel` | A fight: everything in deep shadow, in hard steps, so one light carves out a face. Every battle uses it. |
| `unlit` | Almost no light at all: shapes in the dark. How a fight opens, before the enemy's technique lights it. |
| `black` | Nothing at all: black, for words on their own between two pictures. Stop the lights too (`#fx stop`). |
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
| `#fx <id> at <x> <y>` | Plays it at an exact spot, as fractions of the stage above the message box: `at 0.5 0.95` is bottom middle, just above the box. |
| `#fx <id> stop` | Stops it; particles already in the air finish and lights fade out. |
| `#fx <id> stop now`, `#fx stop now` | The same, but what's still in the air (leaves, sparks) goes at once too: for a cut to black. |
| `#fx stop` | Stops every effect, lights included. To keep the moon up, stop effects by name instead. |

Options combine: `#fx heal-burst 800 at thief`.

**Lights.** Each is placed to look right played without `at`.

<!-- generated: lights -->
| Effect | What it is |
| --- | --- |
| `soft-light` | A soft, warm light from the upper left, like a window's: one side of the face brighter than the other. |
| `dusk-glow` | The last of a sunset from the left, rosy and low: enough to see a face by when the sun is behind it. |
| `warm-light` | A strong warm light from the right, like a fire just off stage. |
| `candlelight` | A small flickering candle beside the character, low on the left. |
| `moonlight` | Moonlight from the upper left, with a deeper blue from the upper right. |
| `moon-behind` | The moon behind the character: lights the background and outlines them in blue. |
| `rim-light` | Pale, cool light from behind, high on the right: a thin outline on the edges facing it, the background left dark. Every battle has it. |
| `sigil-light` | Amber mana burning behind someone: a hot outline on both sides, stronger on the right, and a glow on what's behind them. Rena's sword in a fight. |
| `sigil-light-violet` | The same in light purple: the thief's. |
| `neon-signs` | Pink and cyan signs, one in front, one to the upper right. |
| `hanging-lamp` | A lamp swinging overhead. |
| `street-lights` | Passenger seat at night: street lights passing overhead, again and again. |
| `dashboard-glow` | A cool glow from below the stage, like a car's dashboard. |
<!-- end generated -->

**Other effects.**

<!-- generated: effects -->
| Effect | What it is |
| --- | --- |
| `ignite` | A small flame catching: sparks and embers thrown up from a point. The indicator, as a fight starts. |
| `green-motes` | Green and gold sparkles drifting up over the whole stage, until stopped. |
| `heal` | Healing: big, blocky green crosses flash in over the whole stage, throw hard steps of green light, shoot up and are gone in about a second. |
| `bond-note` | A few pink and gold music notes rise from a character. Play it `at <character> face`; they spread around the head. |
| `stat-note` | Blue music notes rise from a character, or the middle of the stage. |
| `rank-up` | A moment with a character: gold sparkles burst out around them, with a warm glow. |
| `heal-burst` | A quick upward burst of light, e.g. healing. |
| `impact` | Screen hit: a short shake and white flash. |
| `strike-spark` | A blade connecting: a quick spray of white-hot sparks and a brief glow. Play it `at` the spot that's hit. |
| `crit-burst` | A critical hit: a big burst of gold sparks and crosses, a flash of light, and a hard shake. Play it `at` the spot that's hit. |
| `crit-jolt` | A hard, short shake and nothing else: a crit landing in battle, where the flare on the ring does the rest. |
| `petal-burst` | Sakura petals scattering from a point, drifting down and fading: a draw cut off clean (Rena staggered). Play it `at` the spot. |
| `player-hurt` | Taking a hard hit: a red flash, a jolt, and a spray of red sparks. Play it `at` where the blow lands. |
| `guard-hit` | A blow caught on a guard: a small jolt and a spray of blue sparks. Play it `at` where the blow lands. |
| `evade-dash` | Slipping a blow: green afterimages scattering wide and a soft green glow. Play it `at` where the blow would have landed. |
| `parry-clash` | Turning a blow back: a ring of white sparks, a spinning cross, a bright flash and a sharp jolt. Play it `at` where the blow is caught. |
| `campfire` | A campfire with its own glow, flames, embers drifting up past the character, and smoke behind them. Play it `at bottom`. |
| `embers` | Embers rising past from below, with nothing burning in sight: before something breaks. Runs until stopped. |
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
| `~ add_stat("perception", 2)` | Raises a stat (a negative amount lowers it) |
| `flag("knows_timeline")` | true or false |
| `~ set_flag("knows_timeline", true)` | Sets a flag |
| `gold()` | The player's gold (in a duel week, the run's) |
| `~ add_gold(8)` | Gives gold (a negative amount takes it); write who's paying on the next line |
| `name_of(them)` | A character's name (`"The Thief"`) |

`them` is who the story is about (a duel week's opponent, a fight's enemy),
set by the game before it plays: `{name_of(them)} steps into the ring.`
`#enter them` puts them on stage. Don't name a variable or an argument `them`.

In a duel week (`docs/features/004-duel-week.md`), these change the run. Outside one they read as 0 and do nothing:

| Function | Returns / does |
| --- | --- |
| `hp()`, `max_hp()` | The run's HP and max HP |
| `~ add_hp(-5)` | Heals or hurts (never below 1) |
| `~ add_max_hp(5)` | Raises max HP, and HP with it |
| `~ add_technique("")` | A random technique, maybe another copy of one they have; or name one (`"magic"`) |
| `~ add_relic("")` | A random relic; or name one (`src/data/week/content.ts`) |
| `~ add_potion("")` | A random potion, if there's a free slot; or name one |
| `~ pick_technique()` | Technique cards to pick one from (or skip), as after a fight, then a slot for it; the story waits for the pick |
| `potions()`, `~ lose_potion()` | How many potions they have; a random one is gone |
| `can("upgrade")` | Whether there's a slot to do that to: `"empty"`, `"transform"`, `"upgrade"`, `"burn"`, `"give"`, `"copy"`, `"treat"`, `"place"`. Put it on the choice: `* {can("upgrade")} [...]` |
| `~ empty_slot()` | The player picks a slot to empty: its action goes, or the injury over it |
| `~ transform_slot()`, `~ upgrade_slot()` | The player picks an action to turn into a random other one, or to upgrade |
| `~ burn_slot()`, `~ give_slot()` | The player picks an action to lose: for HP, or for nothing by itself |
| `~ copy_slot()` | The player picks an action, then an empty slot for a copy |
| `~ upgrade_random(2)` | That many actions upgraded, at random |
| `~ injure("")` | A random injury in a random slot of an equipped stance; or name one (`INJURIES` in `src/data/battle.ts`) |
| `~ treat_all()` | Every injury is treated |
| `~ start_fight("relic")` | A fight once the story ends: `"relic"` is one HP bar for a relic and gold, `"full"` is as hard as sparring and pays the same |
| `roll(1, 100)` | A random number, the same after a reload: `~ temp luck = roll(1, 100)` |

**The box is for flavour.** Every change shows in the game's UI as it happens
(a hurt shakes the HP bar and the stage like a blow in a fight, gold and finds
pop in on the HUD, techniques come up as cards), and the story waits for it
before its next line. So lines say what it felt like, never the numbers or
what was gained: `You slam your fist into the stone. Your knuckles are bleeding.`

**A choice says what it does under it** with `<outcome>`: the flavour is the
choice, the outcome is a smaller line below it, in game terms.

```ink
* [Participate<outcome>Lose 8 HP, pick a technique</outcome>]
    ~ add_hp(-8)
    ~ pick_technique()
    You slam your fist into the stone. Your knuckles are bleeding.
* [Abstain<outcome>Find a random potion</outcome>]
    ~ add_potion("")
```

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

## The duel week's stories

- **Events** (`week-event-<id>.ink`, listed in `events` in
  `src/data/week/content.ts`) play when the player reaches an event
  in a session. Open with `#place <location>`, then offer a choice whose
  rewards are the week's functions above, each with its `<outcome>`. Their results show in the game's UI as they happen.
  An event that needs something of the player to make sense (gold, an injury) says so there (`needs`).
  **Its still shows by itself:** `images/stills/event-<id>.png` is up from the event's first line, if it exists (no tag needed).
- **`week-sunday`** is off for now (`intro` in `src/data/week/tuning.ts`). It plays on Sunday, before the stances to pick from: the week's duel master
  (Lorn, for now; each duel master names their Sunday story in
  `DUEL_MASTERS`) introduces himself, and who the player duels on Saturday is
  `them`. He posts the schedule after the pick.
- **`week-news`** says what's happening, a knot each, played in the box on
  the stage as it is: `training`, `elite`, `duel` (before a fight; `them` is
  the opponent), `infirmary`, `treasure`, `no_events`, `saturday`, and `won`
  or `lost` at the week's end.

## Battle's stories

- **`battle-result`** tells how any fight ended, a knot each: `won`, `lost`,
  `fled`; `them` is the enemy.
- **`battle-<enemy>`** (`battle-knight`; the shelved enemies keep theirs) is
  what an enemy says between its HP bars ("rounds" in the files): a knot for
  each HP bar after the first (`round_2`, `round_3`), played before the next
  starts.
  The enemy talks trash and the player may answer (choices). When the knot
  ends, Battle shows the technique it took up (its name, its pose, a sound),
  so end on a line that leads into it; any pageantry before that is tags in
  the knot (`#light`, `#fx`, `#sfx`). `battle-rounds` is the same for an enemy
  dressed as one of the duel week's cast: narration about `them`. Boot checks
  every fought enemy's story has a knot for each of its HP bars.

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
~ add_stat("rena_trust", 1)
rena: Me neither.
-> END

=== watch ===
// the fire and the moon go out
#fx stop
#light pitch-dark 2000
rena: Suit yourself.
-> END
```
