# FX and lighting

**Living doc:** how FX, lights, moods and lit art work (`src/fx/`, `data/fx.ts`, `data/lighting.ts`, the FX lab). Read it before touching any of them. Kept true: when the code changes, this changes with it.

- **An FX is data:** add it to `data/fx.ts` by ID; every field is documented in `fx/types.ts`. Tune it in the FX lab (`?scene=FxLab`), then "copy definition" and paste it back. Boot checks the data (`fx/validate.ts`) and fails loudly.
- **Playing:** `this.fx.play(id, { at, duration })` returns an `FxHandle`. `duration` is ms or `'infinite'`; an infinite FX runs until `handle.stop()`. `stop()` lets particles finish, `stop({ immediate: true })` clears them, `await handle.done` waits for the end. Everything stops when the scene shuts down.
- **Every light is an FX; a mood is only darkness.** Fires, lamps, the moon and spells are FX with `light` layers, so they start, stop, move and follow characters like any FX. A mood (`data/lighting.ts`) is just the ambient color and light steps, one at a time.
- **Layers:** `particles`, `light`, `pattern`, `shake`, `flash`, `vignette`. Particle layers draw at a `depth`: `behind` the characters, in `front` of them, or on `top` of the foreground (`DEPTH` in `fx/types.ts`). Nothing in Phaser can draw over the React UI.
- **Light layers:** a steady light at the FX's position plus `offset` (stage fractions), following a character if the FX does. It gets a point slot before any particle light, and fades in on start and out on stop (`fade`, 500ms default).
  - `behind: true` puts the light between the background and the characters (a moon behind someone): it lights the background as usual, but only rims characters and anything in front of them. The rim's strength and width are constants in `shaders/front.ts` (`RIM`, `RIM_WIDTH`).
  - `rimOnly: true`, with `behind`, leaves the background unlit: only the rim (`rim-light`, in every battle).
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
