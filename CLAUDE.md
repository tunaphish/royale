# royale

A narrative game, played mostly on phones. Phaser 4 runs scenes, loading,
audio, the story stage and FX; React draws the UI through a global plugin; MobX holds state.
Dialogue is written in ink. Built with Vite and TypeScript.

## Commands

- `npm run dev` — dev server at `http://localhost:5173/royale/` (Vite `base` is `/royale`)
- `npm run typecheck` — `tsc --noEmit`
- `npm run build` — checks the writers' guide tables (warns only), then typecheck, lint (without fixing), tests, and `vite build`. GitHub Actions (`.github/workflows/main.yml`) runs this on every push to `main` and deploys `dist` to GitHub Pages, so a type error, a lint error or a failing test blocks deploys.
- `npm run docs` — rewrites the mood and FX tables in `src/assets/scripts/AUTHORING.md` from the doc comments in `data/lighting.ts` and `data/fx.ts` (`scripts/authoring-tables.mjs`).
- `npm test` — Vitest, once (`npm run test:watch` to keep it running). Tests live in `tst/`, which mirrors `src/`: `src/model/storyTags.ts` is tested by `tst/model/storyTags.test.ts`.
- `npm run lint` — ESLint 9 (`eslint.config.mjs`: typescript-eslint and React hooks, no formatting rules), fixing what it can.

The game starts at `MainMenu` (continue, new game, the story list, the FX lab). The story list, the FX lab and School's settings tab lead back to it.

Dev-only URL params (ignored in production builds):

- `?scene=School` — jump straight to a scene after loading. Other params become
  the scene's data: `?scene=Dialogue&storyKey=final-battle` (`SCENE_DEFAULTS` in `Boot.tsx` fills in data a scene needs).
- `?newgame` — start a fresh game instead of loading the save. Works in any build.
- `?scene=` runs load and save the `dev-test` slot (`DEV_TEST_SLOT` in `GameSession`), never the real save. `?scene=…&newgame` resets that slot.
- `?scene=FxLab` — the FX lab, for tuning FX and lighting: `?scene=FxLab&fx=campfire&mood=night`.
- `?scene=School` — the school week. Add `&newgame` to start the week over.
- `?scene=Week` — a duel week run (`docs/duel-week.md`; one is started if the slot has none). `&newgame` starts over.
- `?scene=Royale` — a royale run (one is started if the slot has none). `&newgame` starts over. `royale.scene('Royale').go('<passage>')` and `.play('<place>:<storylet>')` drive it from the console (`.exits`, `.storylets` list what's possible).
- `window.royale` (dev builds, `src/devHook.ts`): the game from the console or scripts. `royale.scene('School')`, `royale.session()`, `await royale.skipStory()` plays the current story through, taking first choices.

## Layout

- `src/scenes/<name>/` — one folder per scene: the scene class, its MobX store, its views, a CSS module. School's views are split: `SchoolView` (layout), `placeViews`, `menuViews`, `viewParts`; its Phaser side is `SchoolStage` (`schoolStage.ts`).
- `src/scenes/royale/` — Friday's royale: the scene, its store, the Old Campus map (`mapView`) and box views (`RoyaleView`).
- `src/scenes/week/` — the duel week PoC (`docs/duel-week.md`): the scene, its store, the week's map (`weekMap`) and views; rules in `src/model/week/` (`generate` is the only place the map is made), data in `src/data/week/`.
- `src/scenes/story/` — the story screen shared by scenes: `StoryPlayer` (plays ink on a `Stage` and message box: typing, voices, tags, FX, sounds), `StoryStore`, the stage and message box views, ink bindings and tag assets. Dialogue and School both use it.
- `src/scenes/ui/` — React pieces every scene shares: `Choices`, `Lines`, `HpBar`, `GameMenu` (the menu button, tabs, the settings tab), `WorldMap` (School's campus and the royale's Old Campus), `RewardView` and `Rewards` (the Phaser side of rewards), `SceneFade`, `SettingsPanel`, `RichText`. `src/scenes/common/` holds the Phaser helpers: `SceneExit`, `SceneSong`.
- `src/plugins/` — global Phaser plugins: `ReactOverlay` (`this.reactOverlay`), `GameSession` (`this.session`)
- `src/fx/` — the FX and lighting package, types and pure helpers included: the `FxSystem` scene plugin (`this.fx`), lit materials and their shaders, the light map
- `src/stage/` — `Stage`: the background, character and foreground of story scenes, drawn in Phaser so they can be lit
- `src/state/` — `GameState` (the live game) and `saves.ts` (save files, slots, settings)
- `src/data/` — content definitions (new-game state, characters, school content, FX, lighting moods), keyed by ID
- `src/model/` — cross cutting concerns, core business
- `src/assets/` — every asset, found by `src/assets/manifest.ts` with `import.meta.glob`: `audio/sfx`, `audio/music`, `images/<category>`, `fonts`, `scripts/stories/*.ink` (one per story) and `scripts/game.ink` (shared includes)
- `public/` — only files that need a fixed URL (`favicon.ico`)
- `tst/` — Vitest tests, in folders that mirror `src/`

## Conventions

### Scenes

- Each scene follows scene + store + view:
  - **Scene:** owns the logic and the methods the view calls (`school.goTo()`, `dialogue.advance()`).
  - **Store:** a `makeAutoObservable` MobX store with small setters.
  - **View:** `observer` components that take the scene as a prop.
- Put logic that doesn't need Phaser in plain modules under `src/model/` so it can be tested on its own. FX is the exception: its pure modules stay in `src/fx/` with the rest of the package.
- To use a plugin in a scene, declare the field (`session: GameSession;`). Phaser fills it in before `init`.
- Settings (`royale:settings`) live in `GameSession` (`session.settings`, changed with `updateSettings`). `SettingsPanel` (`scenes/ui/`) shows them; the main menu and the game menu's settings tab (`SettingsTab` in `GameMenu`, School and the royale) use it.
- **Leaving a scene is one 500ms fade to black** (`SceneExit` in `scenes/common/sceneExit.ts`: `exit.to(key, data)`, `exit.fadeIn()`, `SCENE_FADE_MS`), every scene's UI fading with it (`SceneFade`, given `exit.leaving`). Don't start scenes another way.
- **The main menu and the story list** are a title and a `ChoiceList`; their wording, and the settings', is in `data/menuText.ts` (`MENU_TEXT`). The main menu shows one panel at a time in place of its items (`panel`: the settings, or Battle's opponents, every enemy in `ENEMIES`).
- **One menu for the game:** School and the royale open the same menu (`GameMenu`: the button bottom right, tabs, the gold in the corner while it's open), with their own tabs; HP bars are `HpBar` everywhere.
- Text is 12px unless a class says otherwise: `index.html` sets it on `body`, and everything inherits (buttons and inputs too).
- One-off sounds use `this.sound.play(key)`. Only music uses `this.sound.add`, and it must be destroyed on the scene's `shutdown` event, because Phaser's sound manager is global: a scene's song is a `SceneSong` (`scenes/common/sceneSong.ts`), which does that, and pauses for a story's own `#music` (`pauseFor(player)`).
- **`Choice` plays its own sounds:** hovering plays `choice-hover` (`playUiSound`, `scenes/ui/uiSound.ts`); views don't pass hover handlers.
- **Assets are found automatically:** drop a file in the right `src/assets/` folder; there's no list to update. Boot loads everything up front.
  - Audio keys are the file name (`attack`, `knight`). Image keys are the path under `images/` without extension (`backgrounds/supermarket`, `characters/thief`).
  - In React, get image URLs with `imageUrl(key)` or import the file directly. Never hard-code `/royale/...` paths: built files have hashed names.
  - Two files with the same key (e.g. `heal.mp3` and `heal.wav`) throw when the game starts.
  - Image extensions can be upper or lower case (`.png` or `.PNG`); audio extensions must be lower case.

### Game state and saves

- **Definitions are never changed at runtime.** Look them up by ID (`FX`, `CHARACTERS`, the school data).
- **`GameStateData` is plain data only** (IDs, numbers, strings), because functions don't survive JSON.
  - When it changes shape, bump `SAVE_VERSION` in `state/saves.ts` and add a migration.
- **Saves are keyed by slot** (`royale:save:<slotId>`). Settings are stored separately (`royale:settings`). Unreadable saves are backed up, never overwritten.
- **Autosave checkpoints:** the end of a story, leaving the Dialogue scene, and the page being hidden.
- **Story progress is deliberately not saved.** Every story plays from the top. Don't add ink state or screen snapshots to saves.

### Ink

- **Writers' guide:** `src/assets/scripts/AUTHORING.md` explains lines, tags, effects and game state for story writers. Keep it in step when adding or changing tags, text effects or ink functions.
  - Its mood and FX tables are generated: the doc comment above each entry in `data/lighting.ts` and `data/fx.ts` is its description, so write those for writers. Run `npm run docs` after adding or changing a mood or FX; don't edit between the `<!-- generated -->` markers.
- **Adding a story:** put it in `src/assets/scripts/stories/<key>.ink`. Boot compiles every story once and fails loudly on compile errors.
- **Dev builds check every tag of every story at startup** (`checkStory` in `model/storyTags.ts`, read from the `.ink` source so problems have line numbers). Problems are listed on the loading screen until the player taps "continue anyway", and logged.
- Every story starts with `INCLUDE game.ink`.
- **Lines:**
  - Plain text goes in the message box.
  - Every line goes in the message box. `thief: Hi.` is a character speaking (no name plate; any key with art in `images/characters/`), `you: Hi.` the player (in quotes), anything else narration (italic). `parseSpeaker` in `model/storyTags.ts` splits them; a name that isn't a speaker stays part of the text, and `checkStory` flags unknown lowercase names as likely typos.
  - When choices show, the line before them stays above them, dimmed (`StoryBox`).
- **Every choice looks the same:** dialogue choices, School's places and actions, continue and back all use `ChoiceList` and `Choice` in `scenes/ui/Choices.tsx` (a "›" marker, a grey `note`, things on the right in `aside`, `highlight` for stars, `disabled` for closed places). New choice lists should use them too.
  - Lines type out one letter at a time (`LETTER_MS` in `story/StoryPlayer.ts`). A tap finishes the line; the next tap continues.
  - **Voices:** typing plays blips. A character's lines use their voice; the player's lines and narration use `player`. `#voice <key>` picks another for that line, `#voice none` makes it silent. Every voice is set in `data/characters.ts`: characters (name and voice, by the key stories and art use), `PLAYER_VOICE` and `DEFAULT_VOICE` (characters without a voice). `VOICES` there is every voice by `#voice` key. The `Voice` type and the synth are in `model/blip.ts`; synthesized voices are rendered into the audio cache by Boot (`registerBlips`), keyed by `voiceSoundKey`; one blip per letter, each cutting off the last, so the player keeps one added sound per voice and destroys it on shutdown. School students are characters: `data/school/students.ts` holds only where they are, their greeting story and gifts.
  - `#voice` changes the line it's on (or the next line, from a tag-only line): `parseTag` returns it as a modifier, which `collectCommands` folds into the `line` command. `#display` is gone; `parseTag` points writers at speakers instead.
- **Text markup:** lines and choices can use HTML-like tags: `<frenzy>Huh?</frenzy>`, `<span class="red big">me</span>`, `<b>`, `<i>`.
  - Parsed by `model/markup.ts`, rendered by `scenes/ui/RichText.tsx`. Unknown tags or classes warn; the text still shows.
  - One-off styles: add a class to `scenes/ui/textStyles.module.css`.
  - New effects: write a component in `scenes/ui/effects/` and add it to `TAGS` in `RichText.tsx`. A plain effect wraps its children; `perLetter: true` gets each letter instead (like `Frenzy`), and should use `groupWords` so words don't break across lines.
  - Never write an empty tag like `<i></i>`: `<>` is glue in ink. `#` and `//` can't appear inside tags either.
- **Tags are for stage directions (visuals and sound):** `#bg <key|none>`, `#enter <character> [emotion]` or `#enter none`, `#foreground <key|none> [backlit]`, `#music <song|stop>` (loops, replaces the current song), `#sfx <sound>` (plays once).
  - One rule for removing things: pictures take `none` (`#bg`, `#enter`, `#foreground`, `#still`), sounds and effects take `stop` (`#music`, `#ambience`, `#fx`).
  - `#ambience <sound> [volume 0-1]` loops a sound alongside the music, fading in over 1s; several can play at once. The same sound again changes its volume. `#ambience <sound> stop` fades one out, `#ambience stop` all of them. They stop at the end of the story.
  - `#foreground` takes a file in `images/foregrounds/`, any image key (`layers/sakura`) or a URL, with its slashes escaped (`https:\/\/…`) because ink reads `//` as a comment. `backlit` lights it from behind. Stories start with no foreground.
  - `#still <key|none>` shows a still from `images/stills/` (a big moment) in front of the character, lit like them (`<key>_n` normal map if there is one), hiding the character and foreground while it's up (`Stage.setStill`). `reset()` clears it.
  - `#fx <id>` plays an FX from `data/fx.ts` with its own duration. Add `<ms>` or `infinite` to override it, and `at <character> [face|chest|feet]` to follow the character on stage (chest by default; `CHARACTER_PARTS`), `at <spot>` for a named spot (`STAGE_SPOTS`: `bottom`, `top-left`…), or `at <x> <y>` for a point as fractions of the stage. `#fx <id> stop` stops it (live particles finish, lights fade); `#fx stop` stops every FX, lights included. Looping FX keep going across lines, like `#music`.
  - `#fade <in|out> [ms]` fades the whole stage (the main camera) to or from black; `#transition <fade|iris> <in|out> [ms]` does it with a transition (`TRANSITIONS` in `model/storyTags.ts`; `#fade` is `#transition fade`). An iris is drawn over the stage in React (`IrisView` in `StoryViews`) and snaps the camera at its black end, so the camera's fade stays the record of whether the stage is dark; `#wait <ms>` holds the commands after it until the time is up or the player taps (`StoryPlayer.runCommands`).
  - `#place <location>` sets the stage for a place in `data/school/locations.ts`: its background, foreground, mood (at once), light FX and ambience (`StoryPlayer.showPlace`), the same look the school shows there. Tags after it override any of it; the next `#place` stops the last one's FX and ambience. School scenes open with it.
  - `#card <text>` shows a transition card over the whole screen for `CARD_MS`, holding the story; taps don't skip it. School's day cards are the same card (`StoryPlayer.showCard`, `CardView` in `StoryViews`).
  - `#light <mood> [fade ms]` changes the mood, the scene's darkness (`data/lighting.ts`), fading over 500ms by default. Stories start `flat`. Lights (the moon, a fire, a lamp) are FX: `#light night` then `#fx moon-behind`.
  - `#enter them` puts a royale storylet's student on stage, whoever they are (`StoryPlayer` reads ink's `them`).
  - Tags are parsed in `model/storyTags.ts` (pure, shared by the scene and the startup check), against what exists (`TAG_ASSETS` in `story/tagAssets.ts`). To add a tag: add a `StageCommand` kind and its usage, parse it in `parseTag` (returning a `problem` for wrong arguments or missing assets), and run it in `StoryPlayer.runCommand`.
- **External functions are for game state:** `stat`, `add_stat`, `add_gold`, `gold`, `flag`, `set_flag`, `disposition`, `add_disposition`, `band`, `bond`, `add_bond`, `has_star`, `history`, `add_history`, `learn_intel`, `has_intel`, `intel_known`, `lose_days`, `add_item`, `price`, `will_hang_out`, `name_of`, `knows` and `learn` (arena knowledge), for School `rank_up` (shows a star's rank-up), `hang_out` and `go_here` (answers, through `InkHooks`), and for the royale `thread`, `set_thread`, `hp`, `add_hp`, `add_loot`, `alive`, `standing`, `beat`, `here`, `start_fight`, `start_ambush`, `fight_result`, `keep_lit`, `in_dark`, `off_guard`, the bell's `bell_number`, `bell_fallen`, `bell_next`, `final_place`, and the results' `royale_result`, `result_event`, `result_with`, `show_gold` (through `InkHooks.royale`; outside a royale they read as nothing). `game.ink` declares `VAR them`, the student in a royale situation, so no story can use `them` as a name, and functions' arguments can't be called `them` either. `relationship` and `add_relationship` are kept as old names for `disposition` and `add_disposition`.
  - Functions that only change state return nothing to ink (ink can't take other values, arrays included).
  - `game.ink` also has the shared endings `ask_to_hang_out` and `ask_to_go_here`, so every greeting and place asks the same way.
  - Declare them in `game.ink`, with a fallback so stories still run in Inky, and bind them in `story/inkBindings.ts`.
  - Functions that only read are lookahead-safe; functions that change state are not.
- Values only one story needs stay in ink variables. Values the rest of the game needs live in `GameState`.

### FX and lighting

- **An FX is data:** add it to `data/fx.ts` by ID; every field is documented in `fx/types.ts`. Tune it in the FX lab (`?scene=FxLab`), then "copy definition" and paste it back. Boot checks the data (`fx/validate.ts`) and fails loudly.
- **Playing:** `this.fx.play(id, { at, duration })` returns an `FxHandle`. `duration` is ms or `'infinite'`; an infinite FX runs until `handle.stop()`. `stop()` lets particles finish, `stop({ immediate: true })` clears them, `await handle.done` waits for the end. Everything stops when the scene shuts down.
- **Every light is an FX; a mood is only darkness.** Fires, lamps, the moon and spells are FX with `light` layers, so they start, stop, move and follow characters like any FX. A mood (`data/lighting.ts`) is just the ambient color and light steps, one at a time.
- **Layers:** `particles`, `light`, `pattern`, `shake`, `flash`, `vignette`. Particle layers draw at a `depth`: `behind` the characters, in `front` of them, or on `top` of the foreground (`DEPTH` in `fx/types.ts`). Nothing in Phaser can draw over the React UI.
- **Light layers:** a steady light at the FX's position plus `offset` (stage fractions), following a character if the FX does. It gets a point slot before any particle light, and fades in on start and out on stop (`fade`, 500ms default).
  - `behind: true` puts the light between the background and the characters (a moon behind someone): it lights the background as usual, but only rims characters and anything in front of them. The rim's strength and width are constants in `shaders/front.ts` (`RIM`, `RIM_WIDTH`).
  - `motion` moves it: `swing` (a pendulum from a pivot) or `pass` (travels by `to`, fading in and out, then a gap; street lights overhead). Points are stage fractions from the light's own place; times are ms. Worked out from time each frame, allocating nothing.
  - `bands`/`bandSoftness` give one light its own steps, defined in the data only; without them it uses the mood's. Particle `map` light always uses the mood's.
  - Light-only FX in `data/fx.ts` are placed to look right played without `at` (from the middle of the stage), which is also where the lab plays FX.
- **Pattern layers:** a texture's brightness (times alpha) as light over the whole stage, repeated to fill it, drawn into the light map (sun through a canopy: `textures/canopy`). It ignores where the FX plays, can `sway`, and fades like a light layer. `fx/patterns.ts` holds the tiling math; `ensurePatternTexture` makes a greyscale copy once.
- **Light from particles:** a particle layer's `light` is `map` (soft colored light in the low-res light map: cheap, any number, no normal map) or `point` (uses normal maps; only `POINT_SLOTS` exist, given to the brightest, and the rest fall back to `map`).
- **Lit art:** `this.fx.lit(image, { material })` draws an image through the `front` (default) or `backlit` shader. A `<texture>_n` image next to the art is used as its normal map. The image stays the source of position, size and alpha; move or tween the image, not the material.
- **Moods** live in `data/lighting.ts`: ambient color and light steps, named for where they're used (`night`, `firelit`, `pitch-dark`). `this.fx.setMood(id, { fade })`. `flat` is every scene's default and shows art as drawn. The lab's lighting tab edits moods with a pointer-following test light; FX lights are edited in its fx tab.
- **The stage is the main camera's view.** Story scenes point the camera at the stage's box (`Stage.setRectFromElement`), so FX and lights use stage coordinates.
- **Budgets for phones:** `POINT_SLOTS` (8), `PARTICLE_BUDGET` (300), `ART_PIXEL` (light map texel size). The `fxQuality` and `reducedMotion` settings halve particles and drop bloom, and skip shake and flash.
- **Per frame, allocate nothing** in FX and lighting code: pooled light candidates, uniform arrays allocated once. Garbage collection on phones shows up as stutter.
- Phaser's `ADD` blend is `(ONE, DST_ALPHA)`, not plain addition, which is why the light map is cleared to opaque black.

### School sim

Persona-style week loop. Design: `docs/design.md` (School Sim). Content: `src/data/school/` (shapes in `model/school.ts`). Rules: plain modules in `model/` (`school`, `schoolFlow`, `schoolText`, `schoolStage`, `schoolValidate`, `conditions`, `calendar`). Scene: `scenes/school/`.

- **Time** is a slot count (`calendar.time`, `model/calendar.ts`): 1 a day for the demo (`SLOTS`), Sat–Thu, then Friday's royale. Every slot starts on the campus map (`calendar.place` is `ON_MAP`, `model/school.ts`); going somewhere is free, picking something uses the slot (events and `free` activities don't).
- **Conditions** lock everything (activities, stars, events, hangouts, places, students' days off): `when.*` from `model/conditions.ts`. Leaving out `student` means the student involved.
- **Every scene is one shape** (`SceneDef`: `scene`, `when`, `music`): activities, hangouts and events. Hangouts and events are picked the same way (`PickedScene`: `weight`, `repeats`). **Everything a scene does is in its ink** (rewards, disposition, history, intel, lost days, items); the data only says when and where. There are no data effects or `gives`; `Effect` and `applyEffects` remain as what the ink bindings (and gifts) run.
- **Stars are the constellation, not scenes.** A hangout with `star` lights it (it plays as soon as the star is ready, shows its rank-up with `rank_up`, and uses the slot); an event with `star` lights one on its own (the thief's grudge: no roll, no rank-up, no bond). `checkSchoolData` checks each star is lit by exactly one scene, with its student.
- **Students** are always at their `location` (unless it's closed or `available` says no). Activities are solo; time with a student is a hangout: going up to them plays their `greeting` story, which asks "Hang out?" unless they won't (`will_hang_out`, from `meetingFor`). **Never cue a ready star before its scene** (the constellation shows ready stars dim too).
- **Bond** (`StudentState.bond`, saved) is points toward the next star; a star's `bond` is what it needs on top of its `when`, and lighting it resets bond. Hanging out plays the hangout that lights the ready star, else an unplayed hangout (`pickHangout`, seeded so a reload picks the same), else the student's hangout that `repeats` (every student has one, checked). Every hangout without a star gives bond in ink (checked).
- **Rewards** are bond, gold and social stats: each shows with an animation and the `hangout` sound (`scenes/ui/Rewards.ts`, shared with the royale: note FX, stat banners, the gold pop-up), given in ink (`add_bond`, `add_gold`, `add_stat`, right before the line that reacts to it).
- **Every activity has a scene**, built like a hangout (cut to black, `#place`, narration, rewards in ink). `free` ones (the shop, paused) don't use the slot: the player is back at the place afterwards.
- **Nothing shows after a scene.** The story says what happened and does it as it goes; then the school marks it played, lights its star if it has one (`finishScene`), and moves on (the next day's card, or the place). **The box never shows numbers.**
- **Every line in the box is a story.** Greetings (`greet-<student>`), a place's description on the map (`place-<id>`, `LocationDef.description`) and the Friday briefing (`SchoolData.briefing`) play in the `StoryBox` like scenes do, over the stage as it is (`School.talk`); their answers (`hang_out()`, `go_here()`) come back through `StoryPlayer.onAnswer`. Only menus are React: the place list on the map and what can be done here.
- **All on-screen wording** lives in `data/school/text.ts` (`SCHOOL_TEXT`). Don't write English in views, the scene or the model.
- **Flow is one value:** `store.screen` (`Screen` in `schoolStore.ts`) is exactly one of `card`, `map`, `here`, `meeting`, `scene`, `friday`. `BoxContent` shows the `StoryBox` while a story is in the box (`talking`: a scene, a meeting, a picked place, Friday), else switches on it; the menu opens over any screen but those and `card` (`menuLocked`), and its button (bottom right) closes it again; Status, Bag and Intel are separate tabs, and the gold shows in the corner while it's open. **Add a screen for a new step, not a flag.**
- **A slot runs itself until the player acts** (`School.startSlot`, which runs `nextSlotStep` from `model/schoolFlow.ts`, pure and tested, until it's the player's turn): the day's card, a lost slot's story (`lostStory`), then the day's event and any event that lights a ready star (`starEvent`, checked after every scene), then one card if anything happened (`SCHOOL_TEXT.card.later`), then `giveControl` (the map, the school's song, the stage fading in). After the player's action (`act`), `nextSlot` starts the next one (`slotAfter`). **Cards take no input:** they're the same card as `#card` (`StoryPlayer.showCard`, `CARD_MS`), and play `new-day`. The school's song plays only while the player has control.
- **The map:** places with a `map` spot (and a `description` story, checked) are on it, the player's room included, drawn in React over the empty stage (`CampusMap`, on the shared `WorldMap`, placeholder SVG), with the faces of who's there. Picking one zooms to it and plays its description story, ending in "Go here" / "Not now"; picking another cuts it short (`StoryPlayer.stop`). The list in the box has no faces.
- **A star lit with a student shows its rank-up in its scene:** ink calls `rank_up(student)` (`StoryPlayer.onRankUp`), which plays the `rank-up` FX on them and a banner (`Reward` kind `star`) with the next line. `checkSchoolData` requires it in every hangout that lights a star and forbids it elsewhere (events that light a star included). The star itself lights when the scene ends.
- **The stage is derived:** one reaction hands `SchoolStage` (`scenes/school/schoolStage.ts`, like Battle's and Royale's stages: the look, the place's lights and FX, the school's song, rewards) the look `stageFor` works out (`StageLook`: place, menu, `withStudent`, `inEvent`), except while a story owns it (`inStory`). Places bring their `lighting` and `foreground` (scenes bring the same with `#place`, plus the place's `ambience`); scenes play over them, and `player.reset()` afterwards clears what the story set.
- **Scenes cut to black:** `School.play` fades the place to black, clears the stage, starts the scene's song (`sceneMusic`: its own `music`, else `SchoolData.music` for its kind) and plays the story; afterwards it goes to black if the story didn't, and the slot moves on (a card, the map). The opening and closing order inside the story is a writing convention (AUTHORING.md, "Opening and closing a school scene"), not code, so scenes can break it.
- **Lost days play out one by one** (`calendar.lostSlots`, with why in `lostWhy`): each shows its day card, then its story (`SchoolData.lostDays`: `lost-injury` for the royale's injury, `lost-away` for `lose_days`; from its `again` knot when the day before was lost the same way), then the next day. Nothing else happens on them (`School.playLost`).
- **Events** are rolled when a day starts, from `calendar.seed`; `always` events (the opening) and events that light a star skip the roll. Played events and hangouts are flags (`event:<id>`, `hangout:<id>`).
- Boot runs `checkSchoolData` (IDs, stories, bond and rank-ups in the right stories, stars lit once, items stories give) and fails loudly; `tst/data/school/school.test.ts` runs it too.

### TypeScript

`strict` is on. `strictPropertyInitialization` is off on purpose, because Phaser
scenes assign their fields in `init`/`create`, not in the constructor.

## How to work in this repo

- **Don't remove existing behavior, defaults or assets unless asked.** Keep changes to what was requested.
- **Propose a design before structural changes,** then wait for a go-ahead.
- **UX decisions are the owner's.** Some things that look like bugs are intentional: the line a choice answers stays above the choices, because several pieces of information are meant to be visible at once.
- **Don't commit unless asked.** The owner commits between steps.
- **Before saying something works:** run `npm run typecheck`, and play the change in the browser when it's visible on screen.
  - The browser pane has to be visible. When it's hidden, animations stall and Boot's fade never finishes.
  - Run `npm test` and `npm run lint`. Add tests for plain modules (no Phaser at import time); `tst/stories.test.ts` compiles every story and checks its tags, like Boot does.

### Battle

- The escalating duel (`docs/battle.md`), fought in rounds: rules in `model/battle/` (`match` is the fight: the opening pick, preparing between rounds, the rounds; `duel` is one round, the player's side, returning events the scene plays; `enemy` is the enemy's side), tuning in `data/battle.ts`, enemies in `data/enemies/` (one file each, `EnemyDef` with a `behavior` block: its cadence (opening, bursts), its `moves` (which ready active it takes: conditions and weights), its plain `rotation`, its `aim`, and its `picks` between rounds (pool, weights, `counter` style, set rounds); their techniques in one table, `techniques.ts`, referenced by ID), scene in `scenes/battle/`. **Every player active is a `TechniqueDef`** (an `ActionDef`, a tap and/or a hold, built from blow, answer, guard and charge, plus a cooldown and its uses; no limb: the player puts each on a quadrant); the button does only what the active on it does. Passives (`PASSIVES`) and enemy techniques (`ENEMY_TECHNIQUES`: actives act on their cooldowns, one per limb; passives are always on) are data by ID. New behaviour goes into those parts, not into special cases in the duel. **Every enemy effect is a module** in `model/battle/effects/` (its shape, hooks, how it shows and its Boot check, listed in `ENEMY_EFFECTS` with `BLOW_ORDER`); the duel only tells the enemy what happened. The scene (`Battle`) only orchestrates: the store holds state only, `BattleStage` (Phaser) and `BattleView` (React) read it dumbly, and moments reach the stage as the duel's events. How the duel and the preparation look is worked out in `model/battle/view.ts` (pure, tested); how things look lives in `data/battleLook.ts`, what the game is in `data/battle.ts`, every word in `data/battleText.ts` (`BATTLE_TEXT`). Between rounds the enemy talks (its ink story, `EnemyDef.story`: `battle-<enemy>.ink`, a knot `round_<n>` for each round after the first, played in the box by the scene's `StoryPlayer`; `battle-rounds` when dressed as someone), then shows the technique it took up (`BattleStage.reveal`: the name, its pose and a sound), then the player prepares (`store.interlude` until then). Every enemy opens with two actives and two passives and picks one more from every enemy's techniques between rounds, at random; every quadrant has a basic action (`BASICS`: Block, Punch, Sprint, Kick), the player puts up to two actives over them, picked from everything, and takes up to two passives; between rounds they take one more technique, any they don't have. Enemy poses are stills (`images/stills/`, `EnemyDef.pose`). It doesn't touch game state or saves outside the royale. Desktop keys: space is the button, 1–4 the quadrants.
- **Never delete a battle technique to try a new one: store it** in `STORED_TECHNIQUES` (`data/battle.ts`), where it still works and is checked at Boot but is never offered. Pitch new techniques for approval before coding them.
- **Every battle change gets a patch:** bump the patch number in `BATTLE_VERSION` (`data/battle.ts`) and add notes to `docs/battle-changelog.md`, newest first, under **Added**, **Removed**, **Buff**, **Nerf** and **Changed** (one line each: what, old → new numbers). Changes made and undone in the same round don't get notes.

### Royale

Friday's royale on the Old Campus: the school's sealed original grounds, one hand-made arena learned over every week's run (design and PoC scope: `docs/royale-arena.md`; `docs/royale.md` and `docs/royale-architecture.md` describe the earlier generated-map slice). Content: `src/data/royale/` (`arena`, `storylets`, `tuning`, `content`, `text`; shapes in `model/royale/types.ts`). Rules: plain modules in `model/royale/` (`arena`, `director`, `run`, `start`, `results`, `narrate`, `flow`, `view`, `royaleValidate`). Scene: `scenes/royale/`.

- **Built like Battle:** the scene (`Royale`) only orchestrates. The order things play out at a place is `nextStep` (`model/royale/flow.ts`, pure and tested: arrive, a storylet's `after` knot, bells, a fight waiting, a storylet waiting, the pick, wait), with `Progress` (where the player last arrived and picked, outside the run); `fightSetup` there is what Battle is handed. How the box and the menu's tabs look is `royaleView` (`model/royale/view.ts`, pure and tested, every word filled in: `here`, `run`, `bag`, `menuWhen`, `results`), which the scene copies into the store (`sync`) after each change. The store holds `screen` (one of `busy`, `story`, `here`, `way`, `results`), the open menu tab and the picked place, and the view model; `RoyaleView` and `mapView` read only it and call the scene back. `RoyaleStage` draws the Phaser side on the story stage (the place, who's on it, the song, rewards), handed the rules' events; `royaleInk` (`scenes/royale/royaleInk.ts`) is what ink reads and does.

- **The run is plain data in the save** (`GameStateData.royale`, null outside Friday), saved after every beat. The scene only shows and drives it, and rebuilds from it on every start, so going to Battle and back is two `scene.start`s, and a reload goes straight back into a pending fight or storylet. School hands off to Royale while a run is in progress.
- **The arena:** twelve places in four wings, joined by passages (`ARENA`). Each week lights a seeded share of the passages (`litPassages`, from the game's seed and the week); dark passages cost HP to cross. Secret passages show once their knowledge key is known.
- **Time** is beats: going through a passage or playing a storylet takes one, then the world's beat (`worldBeat`): every `bellEvery` beats a bell rings, a wing goes dark (`order`, the final place's wing last; at the last bell everything but the final place), the director knocks students out to the `standing` curve, and the dark wears at a player left in it. Bells wait in `run.notices` until read.
- **Places hold storylets** (`STORYLETS`: signature, pool, situation, payoff, final, and the `arrival` that isn't dealt), dealt per run in `newRun`. **Everything a storylet does is in its ink** (AUTHORING.md, "Royale storylets"); the scene puts the student (`them`) on stage unless the storylet `enters` (`#enter them`), and plays it with `play(key, { them, knot })`. A fight it asks for (`start_fight`) waits in `run.pending` with where it came from, so its `after` knot plays once it's won.
- **A run opens with `royale-intro`** (once, before the first place, the stage black: being brought in; `run.introduced`) **and closes with `royale-results`** (what it came to, one thing to a line in words, the gold made as the gold pop-up through `show_gold`; then only "On to week N"). Both are steps of `nextStep` (`intro`, `results`).
- **Every place plays like a School scene** (`Royale.settle`, which runs `nextStep` until it's the player's move): arriving (fade, `showPlace`, the `royale-arrive` line), a storylet's `after` knot, bells (`royale-bell`: a toll per fallen student), a pending storylet (someone walking in, the final), else one storylet picked at random (`pickStorylet`); then the box lists what's left here and Leave. Storylets don't fade: they play on the place as it is. Gold and loot show as School's rewards (`Rewards`, drawn by `scenes/ui/RewardView`). Leave opens the game menu on its **Run** tab: the Old Campus over the stage (`mapView`, on School's `WorldMap`), HP, the next bell and the ways out; **Bag** holds potions (drunk only there) and finds; **Settings** saves and quits. The menu opens only at the player's move, its button saying how soon the next bell rings. Picking a place one passage away zooms to it and plays `royale-way` (screen `way`: the way lit, dark or secret, through `way_to`, `way_dark`, `way_secret`), ending in "Go here" / "Not now", like School's map.
- **Every line in the box is a story.** What the rules did (the dark's toll, a potion, a fight won or fled, someone out) is told by `royale-news`, a knot per piece of news (`newsOf`, `model/royale/narrate.ts`), played before the next step once the player is somewhere. A fight waiting shows who's on the stage and plays its knot (`fightNews`), which ends on "Fight". Battle tells its result with `battle-result` (`won`, `lost`, `fled`).
- **Arrivals:** after a storylet's beat, `pickArrival` may send a student in (`tuning.arrival`), favouring one whose thread has come due; `offGuard` says who was caught, and a fight while the player is caught is the student's ambush.
- **The director (PoC):** students have no places yet. `castPlace` puts a fitting student into each situation when the player arrives (unmet students first, a thread's payoff once it's `payoffAfter` beats old), and `fallAtBell` decides who falls off screen, holding back students with open threads. At the final place after the last bell, the strongest left waits (`startFinal`); the final is always a fight.
- **Threads** (`run.threads`: `owes-you`, `grudge`, `ally`, `wary`) are run-only; what lasts goes to history. **Arena knowledge** (`GameState.knowledge`, `knows`/`learn`) is kept across weeks; intel is still cleared after each royale.
- **Rules mutate the run and return `RunEvent[]`** (`go`, `play`, `finishStorylet`, `resolveFight`, `drinkPotion`, `dismissNotice`; `play` works while a bell waits); the scene calls them in `runInAction`, saves, shows gold and loot, and queues the events' news (`newsOf`). Ink reaches the run through `RoyaleInk` (`story/inkBindings.ts`), which the scene gives the StoryPlayer. Every roll is `seededRoll` on the run's seed and beat.
- **Gold, history and disposition are written to `GameState` as they happen**; ELO, bets, fleeing and injury at the end (`applyRoyaleResult`), along with clearing intel.
- **Battle takes optional inputs** (`BattleData`: HP, a student to dress the enemy as, ambush, `fleeable`, `place` and `dark` to fight there as the place looks, `returnTo`; and for a duel week's run `rounds`, `maxHp`, `owned` and `passives`, narrowing the fight through `model/battle/narrow.ts`). Royale fights happen where they started, against the student's own fight (`ENEMIES`) or else the thief dressed as them and, with `returnTo`, comes back with a `FightOutcome`. Without them it's the thief's own fight. The final isn't fleeable.
- **All on-screen wording** lives in `data/royale/text.ts` (`ROYALE_TEXT`, storylet names included). Boot runs `checkRoyaleData` (the arena's exits and reach, looks, storylets' stories, secrets and payoff threads learned and opened by some story) and fails loudly.
- Relics and the reward that will replace cards are placeholders: picked up, listed, no effect. Fauna art (`characters/beast`) is a generated placeholder; Old Campus places borrow the school's backgrounds.

## Known gaps
- **Gifts are paused (revisit):** nothing offers a gift, and the town shop (`SHOP` in `data/school/activities.ts`) is left out of `ACTIVITIES`. Items, `giveGift`, the gift reactions in `SCHOOL_TEXT.gift`, students' loved and hated gifts and the Bag tab are all kept, and the shop is an ink scene (`activity-shop.ink`: `add_item`, `price`). They used to be offered on the last beat after time with a student; beats are gone, so gifts need a new place in the flow before the shop reopens (likely in ink, like everything else; nothing shows `giveGift`'s reaction line any more).
- `ReactOverlay` shows one scene's UI at a time, so UI can't stack (e.g. dialogue over another scene's UI).
- The royale is a proof of concept (`docs/royale-arena.md`, "The proof of concept"): students have no places or plans yet (the director draws them into situations), there's no week intel, quests or landing choice, storylets are placeholders, relics and rewards do nothing, and students without a fight of their own fight as the thief dressed as them. Its stories write `beaten`, `beat-you`, `fled`, `aided`, `humiliated`, `tent`; nothing writes `spared` yet. The old talk, tent and event stories (`royale-talk-*`, `royale-tent-*`, `royale-event-*`) are unused. The main menu's Continue and New game start the School scene, which hands off to a royale in progress.
