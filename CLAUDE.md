# royale

A narrative game, played mostly on phones. Phaser 4 runs scenes, loading,
audio, the story stage and FX; React draws the UI through a global plugin; MobX holds state.
Dialogue is written in ink. Built with Vite and TypeScript.

## Commands

- `npm run dev` — dev server at `http://localhost:5173/royale/` (Vite `base` is `/royale`)
- `npm run typecheck` — `tsc --noEmit`
- `npm run build` — checks the writers' guide tables (warns only), then typecheck, lint (without fixing), tests, and `vite build`. GitHub Actions (`.github/workflows/main.yml`) runs this on every push to `main` and deploys `dist` to GitHub Pages, so a type error, a lint error or a failing test blocks deploys.
- `npm run docs` — rewrites the mood and FX tables in `docs/living/AUTHORING.md` from the doc comments in `data/lighting.ts` and `data/fx.ts` (`scripts/authoring-tables.mjs`).
- `npm test` — Vitest, once (`npm run test:watch` to keep it running). Tests live in `tst/`, which mirrors `src/`: `src/model/storyTags.ts` is tested by `tst/model/storyTags.test.ts`.
- `npm run lint` — ESLint 9 (`eslint.config.mjs`: typescript-eslint and React hooks, no formatting rules), fixing what it can.

The game starts at `MainMenu` (continue and new game go to the duel week; Rena, `RENA_FIGHT` in `data/cutscenes.ts`: a cutscene and her fight; Battle, the story list, the FX lab). The story list, the FX lab and the week's settings tab lead back to it.

Dev-only URL params (ignored in production builds):

- `?scene=Week` — jump straight to a scene after loading. Other params become
  the scene's data: `?scene=Dialogue&storyKey=final-battle` (`SCENE_DEFAULTS` in `Boot.tsx` fills in data a scene needs).
- `?newgame` — start a fresh game instead of loading the save. Works in any build.
- `?scene=` runs load and save the `dev-test` slot (`DEV_TEST_SLOT` in `GameSession`), never the real save. `?scene=…&newgame` resets that slot.
- `?scene=FxLab` — the FX lab, for tuning FX, lighting and character rigs: `?scene=FxLab&fx=campfire&mood=night&art=rena`.
- `?scene=Battle&enemy=rena&cutscene=alive` — Rena's cutscene and fight, as from the main menu. A tap or Space pauses the cutscene in dev builds.
- `?scene=Week` — a duel week run (`docs/features/004-duel-week.md`; one is started if the slot has none). `&newgame` starts over.
- `window.royale` (dev builds, `src/devHook.ts`): the game from the console or scripts. `royale.scene('Week')`, `royale.session()`, `await royale.skipStory()` plays the current story through, taking first choices.

## Layout

- `src/scenes/<name>/` — one folder per scene: the scene class, its MobX store, its views, a CSS module.
- `src/scenes/week/` — the duel week, the game's loop (`docs/features/004-duel-week.md`): the scene, its store, the duel master's schedule (`Calendar`) and views; rules in `src/model/week/` (`generate` is the only place the schedule is made), data in `src/data/week/`.
- `src/scenes/story/` — the story screen shared by scenes: `StoryPlayer` (plays ink on a `Stage` and message box: typing, voices, tags, FX, sounds), `StoryStore`, the stage and message box views, ink bindings and tag assets. Dialogue, the week and Battle use it.
- `src/scenes/ui/` — React pieces every scene shares: `Choices`, `Lines`, `HpBar`, `GameMenu` (the menu button, tabs, the settings tab), `Hud` (the run's HUD: relics, HP, gold, potions, the menu button), `SceneFade`, `SettingsPanel`, `RichText`. `src/scenes/common/` holds the Phaser helpers: `SceneExit`, `SceneSong`.
- `src/plugins/` — global Phaser plugins: `ReactOverlay` (`this.reactOverlay`), `GameSession` (`this.session`)
- `src/fx/` — the FX and lighting package, types and pure helpers included: the `FxSystem` scene plugin (`this.fx`), lit materials and their shaders, the light map
- `src/stage/` — `Stage`: the background, character and foreground of story scenes, drawn in Phaser so they can be lit. `rig/`: characters whose art moves (`Rig`, and a plain module for each movement)
- `src/state/` — `GameState` (the live game) and `saves.ts` (save files, slots, settings)
- `src/data/` — content definitions (new-game state, characters, their rigs (`rigs/`), places, the week's content, FX, lighting moods), keyed by ID
- `src/model/` — cross cutting concerns, core business
- `src/assets/` — every asset, found by `src/assets/manifest.ts` with `import.meta.glob`: `audio/sfx`, `audio/music`, `images/<category>`, `fonts`, `scripts/stories/*.ink` (one per story) and `scripts/game.ink` (shared includes)
- `public/` — only files that need a fixed URL (`favicon.ico`)
- `tst/` — Vitest tests, in folders that mirror `src/`
- `docs/` — `living/` docs (each system's rules, `design.md`, `battle-changelog.md`, `AUTHORING.md`) and `features/` docs (`docs/README.md`)
- `.claude/skills/` — the feature workflow's skills (`feature-1-spec` … `feature-6-wrap`), `student` (a character from idea to rig), and `scene` (a cutscene or click-through scene from stills and rigs)

## Conventions

### Scenes

- **The stage and the text are the game's world; UI is an abstraction laid over them** (`docs/living/design.md`, "Presentation"). Keep the stage up and change what's on it rather than replacing it with a screen of UI.
- Each scene follows scene + store + view:
  - **Scene:** owns the logic and the methods the view calls (`week.pickSession()`, `dialogue.advance()`).
  - **Store:** a `makeAutoObservable` MobX store with small setters.
  - **View:** `observer` components that take the scene as a prop.
- Put logic that doesn't need Phaser in plain modules under `src/model/` so it can be tested on its own. FX is the exception: its pure modules stay in `src/fx/` with the rest of the package.
- To use a plugin in a scene, declare the field (`session: GameSession;`). Phaser fills it in before `init`.
- Settings (`royale:settings`) live in `GameSession` (`session.settings`, changed with `updateSettings`). `SettingsPanel` (`scenes/ui/`) shows them; the main menu and the game menu's settings tab (`SettingsTab` in `GameMenu`, the week) use it.
- **Leaving a scene is one 500ms fade to black** (`SceneExit` in `scenes/common/sceneExit.ts`: `exit.to(key, data)`, `exit.fadeIn()`, `SCENE_FADE_MS`), every scene's UI fading with it (`SceneFade`, given `exit.leaving`). Don't start scenes another way.
- **The main menu and the story list** are a title and a `ChoiceList`; their wording, and the settings', is in `data/menuText.ts` (`MENU_TEXT`). The main menu shows one panel at a time in place of its items (`panel`: the settings, or Battle's opponents, every enemy in `ENEMIES`: the knight, the thief, the mage, the witch and Rena, for the stances proof of concept).
- **One menu for the game:** `GameMenu` (the menu button, tabs, the settings tab), each scene with its own tabs. The duel week's button sits in its HUD along the bottom of the screen (under the box; in Battle, under the controls) (the relics' bar, health, gold, the potions' icons with tooltips, the menu button: `ui/Hud`), on every screen of the week and in its fights; it's dimmed while the menu can't open (stories, a fight under way). The day and slot are the calendar in the stage's top right corner.
- **The box is for flavour; the UI says what happens.** Hurts, gold, finds and technique picks show in the game's UI (as in a fight), never as lines in the box, and no captions explain the UI (`docs/living/design.md`, "Presentation"). Don't add explanatory text like "Mana 6: fielding 5, 1 carries over." HP bars are `HpBar` elsewhere.
- Text is 12px unless a class says otherwise: `index.html` sets it on `body`, and everything inherits (buttons and inputs too).
- One-off sounds use `this.sound.play(key)`. Only music uses `this.sound.add`, and it must be destroyed on the scene's `shutdown` event, because Phaser's sound manager is global: a scene's song is a `SceneSong` (`scenes/common/sceneSong.ts`), which does that, and pauses for a story's own `#music` (`pauseFor(player)`).
- **The box grows to fit an event's (or the infirmary's) choices** in the week (`.choosing`), so what a choice costs is never below the fold.
- **`Choice` plays its own sounds:** hovering plays `choice-hover` (`playUiSound`, `scenes/ui/uiSound.ts`); views don't pass hover handlers.
- **Assets are found automatically:** drop a file in the right `src/assets/` folder; there's no list to update. Boot loads everything up front.
  - Sounds we have but don't use are outside the repo, in `~/Documents/royale/sounds/` (its `README.md` lists them; both packs are CC0). Look there before finding new ones. Character concept art is in `~/Documents/royale/art/`.
  - Audio keys are the file name (`attack`, `knight`). Image keys are the path under `images/` without extension (`backgrounds/supermarket`, `characters/thief`).
  - In React, get image URLs with `imageUrl(key)` or import the file directly. Never hard-code `/royale/...` paths: built files have hashed names.
  - A character with a rig (`data/rigs/`) is drawn from `images/rigs/<name>/` everywhere; their `images/characters/` picture is only the fallback.
  - Two files with the same key (e.g. `heal.mp3` and `heal.wav`) throw when the game starts.
  - Image extensions can be upper or lower case (`.png` or `.PNG`); audio extensions must be lower case.

### Game state and saves

- **Definitions are never changed at runtime.** Look them up by ID (`FX`, `CHARACTERS`, `PLACES`, the week's data).
- **`GameStateData` is plain data only** (IDs, numbers, strings), because functions don't survive JSON.
  - When it changes shape, bump `SAVE_VERSION` in `state/saves.ts` and add a migration.
- **Saves are keyed by slot** (`royale:save:<slotId>`). Settings are stored separately (`royale:settings`). Unreadable saves are backed up, never overwritten.
- **Autosave checkpoints:** the end of a story, every step of a duel week, leaving the Dialogue scene, and the page being hidden.
- **Story progress is deliberately not saved.** Every story plays from the top. Don't add ink state or screen snapshots to saves.

### Ink

- Every story starts with `INCLUDE game.ink`; Boot compiles them all and fails loudly. The rest is in `docs/living/ink.md` (the code side) and `docs/living/AUTHORING.md` (the writers' guide, kept in step with tags, text effects and ink functions).
- **Every choice looks the same:** use `ChoiceList` and `Choice` (`scenes/ui/Choices.tsx`) for any list of choices.

### TypeScript

`strict` is on. `strictPropertyInitialization` is off on purpose, because Phaser
scenes assign their fields in `init`/`create`, not in the constructor.

## How to work in this repo

- **Don't remove existing behavior, defaults or assets unless asked.** Keep changes to what was requested.
- **Propose a design before structural changes,** then wait for a go-ahead.
- **Features go through one doc** (`docs/README.md`): a brain dump the owner pastes in (its text moves unchanged into the feature doc's last section, **Brain dump**, which is not current: never build from it or update it) becomes `docs/features/NNN-<feature>.md` (numbered in the order started) through `/feature-1-spec`, `/feature-2-design`, `/feature-3-plan`, `/feature-4-slice` (one slice at a time: works with tests, played, habitable, fast if needed), `/feature-5-playtest` (the owner plays, Claude logs and iterates; repeats with slices until the owner says it's fun) and `/feature-6-wrap`. Small changes skip the doc.
  - **Living docs are kept true:** CLAUDE.md and everything in `docs/living/` (the systems' docs below, `design.md`, `battle-changelog.md`, `AUTHORING.md`). When a change alters how a system works, update its doc in the same change. **Feature docs are records:** while one is `building`, append dated Decisions when the build differs from it; once `shipped` or `superseded`, it's frozen and its status says where its rules live now. When a feature doc and a living doc disagree, the living doc wins.
- **UX decisions are the owner's.** Some things that look like bugs are intentional: the line a choice answers stays above the choices, because several pieces of information are meant to be visible at once.
- **Don't commit unless asked.** The owner commits between steps.
- **Before saying something works:** run `npm run typecheck`, and play the change in the browser when it's visible on screen.
  - The browser pane has to be visible. When it's hidden, animations stall and Boot's fade never finishes.
  - Run `npm test` and `npm run lint`. Add tests for plain modules (no Phaser at import time); `tst/stories.test.ts` compiles every story and checks its tags, like Boot does.

## Systems

Each system's rules live in its own living doc, not here. **Before working on one, read its doc.**

| Working on | Read |
|---|---|
| Stories, tags, text effects, ink functions, voices, `scenes/story/` | `docs/living/ink.md` (writers: `docs/living/AUTHORING.md`) |
| Making a scene: stills, cuts, cutscenes, click-through scenes | the `/scene` skill; `docs/living/SCENE_ART.md` (rules, shot list, prompt) |
| Making a student, from brief to rig | the `/student` skill; `docs/living/CHARACTER_ART.md` (design rules, steps, prompts) |
| Art for a character rig (`data/rigs/`, `images/rigs/`) | `docs/living/RIG_ART.md` (what to draw, AI prompts), `scripts/rigs/README.md` |
| FX, lights, moods, lit art, the FX lab (`src/fx/`) | `docs/living/fx.md` |
| The battle (`model/battle/`, `data/battle.ts`, `data/enemies/`, `scenes/battle/`) | `docs/living/battle.md` ("Working on it"); the stances proof of concept: `docs/features/007-stances.md` (building) |
| The duel week (`scenes/week/`, `model/week/`, `data/week/`), Battle's inputs | `docs/features/004-duel-week.md` (building) |
| What the game is meant to be | `docs/living/design.md` |

## Known gaps

- `ReactOverlay` shows one scene's UI at a time, so UI can't stack (e.g. dialogue over another scene's UI).
- The others are in each system's living doc.
