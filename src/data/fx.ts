import type { FxDef } from '../fx/types';

/**
 * FX definitions, keyed by ID. Play with `this.fx.play(id, { at, duration })`.
 * See `src/fx/types.ts` for every field. Tune them in the FX lab.
 *
 * Every light in the game is an FX: a `light` layer is a steady light at the
 * FX's position (plus its `offset`). Light-only FX below are placed so they look
 * right played without `at`, i.e. from the middle of the stage.
 *
 * The doc comment above each FX is its description in the writers' guide
 * (`npm run docs` copies them into docs/living/AUTHORING.md), so write it
 * for writers: what it looks like, and where to play it if that matters.
 */
export const FX: Record<string, FxDef> = {
  /** A soft, warm light from the upper left, like a window's: one side of the face brighter than the other. */
  'soft-light': {
    duration: 'infinite',
    layers: [{ kind: 'light', color: '#ffe9cc', intensity: 1.05, radius: 760, height: 0.22, offset: [-0.5, -0.12] }],
  },

  /** The last of a sunset from the left, rosy and low: enough to see a face by when the sun is behind it. */
  'dusk-glow': {
    duration: 'infinite',
    layers: [{ kind: 'light', color: '#ffa88c', intensity: 0.95, radius: 680, height: 0.2, offset: [-0.5, -0.1] }],
  },

  /** A strong warm light from the right, like a fire just off stage. */
  'warm-light': {
    duration: 'infinite',
    layers: [{ kind: 'light', color: '#ffc890', intensity: 1.6, radius: 650, height: 0.2, offset: [0.48, -0.12] }],
  },

  /** A small flickering candle beside the character, low on the left. */
  candlelight: {
    duration: 'infinite',
    layers: [{
      kind: 'light', color: '#ffb36b', intensity: 1.7, radius: 430, height: 0.14, offset: [-0.4, 0.02],
      flicker: { amount: 0.25, speed: 3 },
    }],
  },

  /** Moonlight from the upper left, with a deeper blue from the upper right. */
  moonlight: {
    duration: 'infinite',
    layers: [
      { kind: 'light', color: '#b9ccff', intensity: 1.1, radius: 740, height: 0.22, offset: [-0.5, -0.16] },
      { kind: 'light', color: '#6f8cff', intensity: 0.9, radius: 380, height: 0.1, offset: [0.35, -0.3] },
    ],
  },

  /** The moon behind the character: lights the background and outlines them in blue. */
  'moon-behind': {
    duration: 'infinite',
    layers: [{ kind: 'light', color: '#7f9fff', intensity: 1.3, radius: 750, height: 0.35, offset: [0.28, -0.4], behind: true }],
  },

  /** Pale, cool light from behind, high on the right: a thin outline on the edges facing it, the background left dark. Every battle has it. */
  'rim-light': {
    duration: 'infinite',
    layers: [{ kind: 'light', color: '#cfe0ff', intensity: 0.8, radius: 620, height: 0.2, offset: [0.42, -0.45], behind: true, rimOnly: true }],
  },

  /** Amber mana burning behind someone: a hot outline on both sides, stronger on the right, and a glow on what's behind them. Rena's sword in a fight. */
  'sigil-light': {
    duration: 'infinite',
    layers: [
      { kind: 'light', color: '#ffa040', intensity: 1.3, radius: 560, height: 0.2, offset: [0.25, -0.25], behind: true, rimOnly: true, fade: 200, flicker: { amount: 0.15, speed: 0.6 } },
      { kind: 'light', color: '#e8641c', intensity: 0.9, radius: 480, height: 0.2, offset: [-0.75, -0.08], behind: true, rimOnly: true, fade: 200, flicker: { amount: 0.15, speed: 0.6 } },
      { kind: 'light', color: '#c8581c', intensity: 0.5, radius: 420, height: 0.3, offset: [0.13, -0.18], behind: true, fade: 200 },
    ],
  },

  /** The same in light purple: the thief's. */
  'sigil-light-violet': {
    duration: 'infinite',
    layers: [
      { kind: 'light', color: '#c4a8ff', intensity: 1.3, radius: 560, height: 0.2, offset: [0.25, -0.25], behind: true, rimOnly: true, fade: 200, flicker: { amount: 0.15, speed: 0.6 } },
      { kind: 'light', color: '#9a78f0', intensity: 0.9, radius: 480, height: 0.2, offset: [-0.75, -0.08], behind: true, rimOnly: true, fade: 200, flicker: { amount: 0.15, speed: 0.6 } },
      { kind: 'light', color: '#7a5cc8', intensity: 0.5, radius: 420, height: 0.3, offset: [0.13, -0.18], behind: true, fade: 200 },
    ],
  },

  /** A small flame catching: sparks and embers thrown up from a point. The indicator, as a fight starts. */
  ignite: {
    duration: 350,
    layers: [
      { kind: 'particles', sprite: 'builtin:star', burst: 3, area: { circle: 6 }, lifespan: [250, 450], size: [1.4, 2.2], colors: ['#ffc070'], fade: 'flash', light: { mode: 'point', radius: 420, strength: 1.2, height: 0.25, bands: 2 }, maxAlive: 3 },
      { kind: 'particles', sprite: 'builtin:square', burst: 14, rate: 50, area: { circle: 10 }, lifespan: [300, 750], velocity: { x: [-70, 70], y: [-190, -50] }, size: [1, 2], endSize: 0, colors: ['#ffd98a', '#ff9a3c', '#e8501c'], fade: 'out', glow: 0.5, maxAlive: 40 },
    ],
  },

  /** Pink and cyan signs, one in front, one to the upper right. */
  'neon-signs': {
    duration: 'infinite',
    layers: [
      { kind: 'light', color: '#ff6ad5', intensity: 1.1, radius: 380, height: 0.12, offset: [0, -0.17] },
      { kind: 'light', color: '#3ef0ff', intensity: 1.2, radius: 400, height: 0.08, offset: [0.35, -0.3] },
    ],
  },

  /** A lamp swinging overhead. */
  'hanging-lamp': {
    duration: 'infinite',
    layers: [{
      kind: 'light', color: '#ffd7a0', intensity: 1.5, radius: 480, height: 0.3, offset: [0, -0.3],
      motion: { kind: 'swing', pivot: [0, -0.45], angle: 28, period: 3200 },
    }],
  },

  /** Passenger seat at night: street lights passing overhead, again and again. */
  'street-lights': {
    duration: 'infinite',
    layers: [{
      kind: 'light', color: '#ffb35c', intensity: 1.8, radius: 520, height: 0.35, offset: [-0.35, -0.65],
      motion: { kind: 'pass', to: [0.7, 0.85], time: 1100, gap: 1400 },
    }],
  },

  /** A cool glow from below the stage, like a car's dashboard. */
  'dashboard-glow': {
    duration: 'infinite',
    layers: [{ kind: 'light', color: '#4fd7ff', intensity: 0.7, radius: 360, height: 0.1, offset: [0, 0.55] }],
  },

  /** Green and gold sparkles drifting up over the whole stage, until stopped. */
  'green-motes': {
    duration: 'infinite',
    prewarm: true,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:cross',
        area: 'stage',
        rate: 10,
        lifespan: [2500, 4500],
        velocity: { x: [-10, 10], y: [-40, -12] },
        size: [0.6, 1.2],
        colors: [{ color: '#5dff7a', weight: 3 }, { color: '#ffc95a', weight: 1 }],
        glow: 0.6,
        maxAlive: 60,
        light: { mode: 'map', radius: 70, strength: 0.35 },
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        area: 'stage',
        rate: 0.6,
        lifespan: [4000, 6000],
        velocity: { x: [-6, 6], y: [-18, -6] },
        size: [1.2, 1.8],
        colors: ['#7dffa0'],
        glow: 0.8,
        maxAlive: 4,
        light: { mode: 'point', radius: 240, strength: 1.4, height: 0.15, flicker: { amount: 0.2, speed: 2 } },
      },
    ],
  },

  /** Healing: big, blocky green crosses flash in over the whole stage, throw hard steps of green light, shoot up and are gone in about a second. */
  heal: {
    duration: 600,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:star',
        area: 'stage',
        rate: 30,
        lifespan: [350, 650],
        velocity: { x: [-15, 15], y: [-240, -120] },
        size: [1, 1.7],
        colors: ['#1fff4b'],
        fade: 'flash',
        glow: 0.4,
        maxAlive: 40,
        light: { mode: 'map', radius: 110, strength: 0.45 },
      },
      {
        // the big ones, which light the scene; nearly pure green, so however many overlap they never add up to white
        kind: 'particles',
        sprite: 'builtin:star',
        area: 'stage',
        rate: 10,
        lifespan: [450, 700],
        velocity: { x: [-10, 10], y: [-170, -90] },
        size: [2.6, 3.8],
        colors: ['#0aff32'],
        fade: 'flash',
        glow: 0.6,
        maxAlive: 8,
        light: { mode: 'point', radius: 340, strength: 1.4, height: 0.3, priority: 2, bands: 2 },
      },
    ],
  },

  /** A few pink and gold music notes rise from a character. Play it `at <character> face`; they spread around the head. */
  'bond-note': {
    duration: 1600,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:note',
        depth: 'top',
        area: { rect: [140, 30] },
        burst: 3,
        lifespan: [1300, 1700],
        velocity: { x: [-10, 10], y: [-40, -25] },
        size: [1.4, 1.9],
        angle: [-12, 12],
        sway: { distance: 8, speed: 1.5 },
        colors: ['#ff8fc8', '#ffd36e'],
        blend: 'normal',
        fade: 'out',
        glow: 0.3,
      },
    ],
  },

  /** Blue music notes rise from a character, or the middle of the stage. */
  'stat-note': {
    duration: 1600,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:note',
        depth: 'top',
        area: { rect: [140, 30] },
        burst: 3,
        lifespan: [1300, 1700],
        velocity: { x: [-10, 10], y: [-40, -25] },
        size: [1.4, 1.9],
        angle: [-12, 12],
        sway: { distance: 8, speed: 1.5 },
        colors: ['#7fd4ff', '#c4f1ff'],
        blend: 'normal',
        fade: 'out',
        glow: 0.3,
      },
    ],
  },

  /** A moment with a character: gold sparkles burst out around them, with a warm glow. */
  'rank-up': {
    duration: 1800,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:cross',
        depth: 'top',
        area: { circle: 20 },
        burst: 36,
        lifespan: [900, 1600],
        velocity: { x: [-170, 170], y: [-190, 90] },
        gravity: 40,
        size: [1, 2],
        colors: ['#ffd36e', '#fff4c4', '#ffffff'],
        fade: 'out',
        glow: 0.8,
        light: { mode: 'map', radius: 120, strength: 1 },
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        depth: 'top',
        burst: 1,
        lifespan: 1400,
        size: 1.4,
        colors: ['#ffe6a0'],
        fade: 'out',
        light: { mode: 'point', radius: 240, strength: 0.9, height: 0.25, priority: 2 },
      },
    ],
  },

  /** A quick upward burst of light, e.g. healing. */
  'heal-burst': {
    duration: 600,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:square',
        area: { circle: 30 },
        burst: 30,
        lifespan: [500, 900],
        velocity: { x: [-60, 60], y: [-160, -60] },
        gravity: 120,
        size: [0.8, 1.4],
        colors: ['#9dffb0', '#ffffff'],
        fade: 'out',
        glow: 0.7,
        light: { mode: 'map', radius: 110, strength: 1 },
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        burst: 1,
        lifespan: 700,
        size: 1.2,
        colors: ['#b8ffc8'],
        fade: 'out',
        light: { mode: 'point', radius: 300, strength: 2, height: 0.2, priority: 2 },
      },
    ],
  },

  /** Screen hit: a short shake and white flash. */
  impact: {
    duration: 300,
    layers: [
      { kind: 'shake', time: 200, intensity: 0.01 },
      { kind: 'flash', time: 150, color: '#ffffff' },
    ],
  },

  /** A blade connecting: a quick spray of white-hot sparks and a brief glow. Play it `at` the spot that's hit. */
  'strike-spark': {
    duration: 250,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        burst: 14,
        lifespan: [180, 320],
        velocity: { x: [-320, 320], y: [-320, 320] },
        size: [0.6, 1.1],
        endSize: 0,
        colors: ['#ffffff', '#ffe9b0'],
        fade: 'out',
        glow: 0.8,
        light: { mode: 'map', radius: 90, strength: 1.2 },
      },
    ],
  },

  /**
   * A critical hit: a big burst of gold sparks and crosses, a flash of light,
   * and a hard shake. Play it `at` the spot that's hit.
   */
  'crit-burst': {
    duration: 450,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        burst: 32,
        lifespan: [250, 500],
        velocity: { x: [-520, 520], y: [-520, 520] },
        size: [0.8, 1.6],
        endSize: 0,
        colors: ['#ffffff', '#ffd25e', '#ff9b3d'],
        fade: 'out',
        glow: 1,
      },
      {
        kind: 'particles',
        sprite: 'builtin:cross',
        depth: 'top',
        burst: 6,
        lifespan: [300, 450],
        velocity: { x: [-160, 160], y: [-160, 160] },
        size: [1.4, 2.2],
        spin: [-360, 360],
        endSize: 0,
        colors: ['#fff6d6'],
        fade: 'out',
        glow: 1,
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        depth: 'top',
        burst: 1,
        lifespan: 300,
        size: 2.5,
        endSize: 0.5,
        colors: ['#ffe39a'],
        fade: 'out',
        light: { mode: 'point', radius: 260, strength: 2.5, height: 0.2, priority: 3 },
      },
      { kind: 'shake', time: 220, intensity: 0.014 },
      { kind: 'flash', time: 120, color: '#fff2c8' },
    ],
  },

  /** A hard, short shake and nothing else: a crit landing in battle, where the flare on the ring does the rest. */
  'crit-jolt': {
    duration: 220,
    layers: [{ kind: 'shake', time: 220, intensity: 0.014 }],
  },

  /**
   * Sakura petals scattering from a point, drifting down and fading: a draw
   * cut off clean (Rena staggered). Play it `at` the spot.
   */
  'petal-burst': {
    duration: 1400,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:leaf',
        depth: 'top',
        burst: 26,
        lifespan: [900, 1400],
        velocity: { x: [-260, 260], y: [-240, 120] },
        wind: [10, 30],
        sway: { distance: 14, speed: 0.6 },
        angle: [0, 360],
        spin: [-240, 240],
        size: [1, 1.6],
        fade: 'out',
        blend: 'normal',
        colors: [{ color: '#f6b8c8', weight: 3 }, '#ffd6e0', '#ffffff', '#e8879f'],
      },
      { kind: 'flash', time: 140, color: '#ffe6ee' },
    ],
  },

  /** Taking a hard hit: a red flash, a jolt, and a spray of red sparks. Play it `at` where the blow lands. */
  'player-hurt': {
    duration: 450,
    layers: [
      { kind: 'shake', time: 260, intensity: 0.016 },
      { kind: 'flash', time: 140, color: '#ff2a3c' },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        burst: 18,
        lifespan: [200, 380],
        velocity: { x: [-300, 300], y: [-300, 300] },
        size: [0.7, 1.3],
        endSize: 0,
        colors: ['#ff4d5e', '#ffffff'],
        fade: 'out',
        glow: 0.6,
      },
    ],
  },

  /** A blow caught on a guard: a small jolt and a spray of blue sparks. Play it `at` where the blow lands. */
  'guard-hit': {
    duration: 300,
    layers: [
      { kind: 'shake', time: 120, intensity: 0.006 },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        burst: 12,
        lifespan: [160, 300],
        velocity: { x: [-240, 240], y: [-240, 240] },
        size: [0.6, 1],
        endSize: 0,
        colors: ['#8fd0ff', '#ffffff'],
        fade: 'out',
        glow: 0.8,
      },
    ],
  },

  /** Slipping a blow: green afterimages scattering wide and a soft green glow. Play it `at` where the blow would have landed. */
  'evade-dash': {
    duration: 450,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        depth: 'top',
        burst: 10,
        lifespan: [300, 450],
        velocity: { x: [-180, 180], y: [-120, 60] },
        size: [1, 1.8],
        endSize: 2.4,
        colors: ['#7fd38a', '#d6ffd9'],
        fade: 'out',
        glow: 0.6,
        light: { mode: 'map', radius: 120, strength: 1 },
      },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        burst: 8,
        lifespan: [200, 320],
        velocity: { x: [-360, 360], y: [-80, 80] },
        size: [0.5, 0.9],
        endSize: 0,
        colors: ['#ffffff', '#7fd38a'],
        fade: 'out',
        glow: 0.8,
      },
    ],
  },

  /** Turning a blow back: a ring of white sparks, a spinning cross, a bright flash and a sharp jolt. Play it `at` where the blow is caught. */
  'parry-clash': {
    duration: 450,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        burst: 24,
        lifespan: [220, 420],
        velocity: { x: [-460, 460], y: [-460, 460] },
        size: [0.7, 1.3],
        endSize: 0,
        colors: ['#ffffff', '#bfe6ff', '#4ea8de'],
        fade: 'out',
        glow: 1,
      },
      {
        kind: 'particles',
        sprite: 'builtin:cross',
        depth: 'top',
        burst: 2,
        lifespan: 380,
        size: [2.4, 3],
        spin: [-540, 540],
        endSize: 0,
        colors: ['#ffffff'],
        fade: 'out',
        glow: 1,
        light: { mode: 'point', radius: 220, strength: 2, height: 0.2, priority: 3 },
      },
      { kind: 'shake', time: 160, intensity: 0.01 },
      { kind: 'flash', time: 90, color: '#e8f6ff' },
    ],
  },

  /**
   * A campfire with its own glow, flames, embers drifting up past the character,
   * and smoke behind them. Play it `at bottom`.
   */
  campfire: {
    duration: 'infinite',
    prewarm: 2500,
    layers: [
      {
        kind: 'light', color: '#ff9442', intensity: 1.7, radius: 560, height: 0.12, offset: [0, 0.05],
        flicker: { amount: 0.3, speed: 2.5 }, fade: 1500,
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        depth: 'behind',
        area: { rect: [70, 10] },
        rate: 1.5,
        lifespan: [3000, 5000],
        velocity: { x: [-6, 6], y: [-45, -25] },
        sway: { distance: 14, speed: 0.25 },
        wind: [0, 6],
        size: [2, 3],
        endSize: 2.2,
        fade: 'in-out',
        blend: 'normal',
        colors: ['#262833', '#1d1f29'],
        maxAlive: 14,
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        depth: 'front',
        area: { rect: [50, 6] },
        rate: 30,
        lifespan: [350, 700],
        velocity: { x: [-8, 8], y: [-130, -80] },
        size: [0.8, 1.3],
        endSize: 0.1,
        fade: 'none',
        blend: 'normal',
        colors: [{ color: '#ff9a2e', weight: 3 }, { color: '#ff5a1a', weight: 2 }, '#ffe58a'],
        glow: 0.35,
        maxAlive: 30,
        light: { mode: 'map', radius: 60, strength: 0.1, flicker: { amount: 0.3, speed: 5 } },
      },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        area: { rect: [90, 12] },
        rate: 7,
        lifespan: [2200, 4200],
        velocity: { x: [-10, 10], y: [-95, -45] },
        sway: { distance: 10, speed: 0.7 },
        wind: [-4, 10],
        size: [0.7, 1.1],
        endSize: 0.5,
        fade: 'out',
        colors: [{ color: '#ffb347', weight: 3 }, { color: '#ff6a1f', weight: 2 }, '#fff1b0'],
        glow: 0.6,
        maxAlive: 40,
        light: { mode: 'map', radius: 28, strength: 0.4 },
      },
    ],
  },

  /**
   * Leaves drifting down and tumbling over the whole stage, some far behind the
   * character, a few close in front. Runs until stopped.
   */
  'falling-leaves': {
    duration: 'infinite',
    prewarm: 6000,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:leaf',
        depth: 'behind',
        area: 'stage',
        rate: 2,
        lifespan: [5000, 8000],
        velocity: { x: [-5, 5], y: [18, 32] },
        wind: [2, 8],
        sway: { distance: 16, speed: 0.35 },
        angle: [0, 360],
        spin: [-90, 90],
        size: [1, 1.4],
        fade: 'in-out',
        blend: 'normal',
        colors: [{ color: '#5f7a3a', weight: 3 }, '#7d8a3c', '#9a7432'],
        maxAlive: 20,
      },
      {
        kind: 'particles',
        sprite: 'builtin:leaf',
        depth: 'top',
        area: 'stage',
        rate: 0.8,
        lifespan: [4000, 6500],
        velocity: { x: [-8, 8], y: [35, 60] },
        wind: [4, 14],
        sway: { distance: 26, speed: 0.45 },
        angle: [0, 360],
        spin: [-160, 160],
        size: [1.8, 2.4],
        fade: 'in-out',
        blend: 'normal',
        colors: [{ color: '#8fb84a', weight: 2 }, '#b5d06a', '#d1b44a', '#d98a3a'],
        maxAlive: 8,
      },
    ],
  },

  /**
   * Sunlight through a leaf canopy: patches of sun over everything on stage,
   * swaying a little in the wind, and a soft warm light from the upper left.
   * Use with `#light forest-day`.
   */
  'dappled-light': {
    duration: 'infinite',
    layers: [
      {
        kind: 'pattern', texture: 'textures/canopy', color: '#fff0c2', intensity: 1, scale: 1.2,
        sway: { reach: [0.008, 0.004], speed: 0.15 }, fade: 1500,
      },
      // the same canopy, bigger and slower, so edges shimmer instead of the whole sheet sliding
      {
        kind: 'pattern', texture: 'textures/canopy', color: '#fff0c2', intensity: 0.35, scale: 1.9, offset: [0.37, 0.21],
        sway: { reach: [0.012, 0.003], speed: 0.08 }, fade: 1500,
      },
      { kind: 'light', color: '#fff0c2', intensity: 0.6, radius: 700, height: 0.5, offset: [-0.35, -0.5], fade: 1500 },
    ],
  },

  /**
   * God rays: slanted shafts of sunlight from the upper left, slowly fading in and
   * out across the stage in front of the character, with dust drifting through
   * them and a soft warm light. Looks best in a dim mood, like `forest-day`.
   */
  'god-rays': {
    duration: 'infinite',
    prewarm: 6000,
    layers: [
      { kind: 'light', color: '#ffe8b0', intensity: 0.7, radius: 700, height: 0.5, offset: [-0.35, -0.5], fade: 1500 },
      {
        kind: 'particles',
        sprite: 'builtin:ray',
        depth: 'front',
        area: 'stage',
        rate: 0.9,
        lifespan: [5000, 8000],
        velocity: { x: [2, 6] },
        angle: [-26, -18],
        size: [1.3, 2.4],
        fade: 'in-out',
        colors: [{ color: '#ffeab8', weight: 2 }, '#fff6dc', '#ffd98a'],
        maxAlive: 7,
      },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'front',
        area: 'stage',
        rate: 5,
        lifespan: [4000, 7000],
        velocity: { x: [3, 10], y: [-4, 6] },
        sway: { distance: 6, speed: 0.2 },
        size: [0.3, 0.5],
        fade: 'in-out',
        colors: ['#fff6d8', '#ffe6a8'],
        maxAlive: 30,
      },
    ],
  },

  /**
   * God rays from behind: the same shafts of sunlight as `god-rays`, but between
   * the background and the character, with the sun behind them lighting their
   * edges. Dust still drifts in front. Looks best in a dim mood, like `forest-day`.
   */
  'god-rays-behind': {
    duration: 'infinite',
    prewarm: 6000,
    layers: [
      { kind: 'light', color: '#ffe0a0', intensity: 1.4, radius: 750, height: 0.35, offset: [-0.3, -0.45], behind: true, fade: 1500 },
      {
        kind: 'particles',
        sprite: 'builtin:ray',
        depth: 'behind',
        area: 'stage',
        rate: 1.1,
        lifespan: [5000, 8000],
        velocity: { x: [2, 6] },
        angle: [-26, -18],
        size: [1.3, 2.4],
        fade: 'in-out',
        colors: [{ color: '#ffeab8', weight: 2 }, '#fff6dc', '#ffd98a'],
        maxAlive: 8,
      },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'front',
        area: 'stage',
        rate: 4,
        lifespan: [4000, 7000],
        velocity: { x: [3, 10], y: [-4, 6] },
        sway: { distance: 6, speed: 0.2 },
        size: [0.3, 0.5],
        fade: 'in-out',
        colors: ['#fff6d8', '#ffe6a8'],
        maxAlive: 24,
      },
    ],
  },

  /**
   * Steady rain over the whole stage: fine drops far behind the character, bigger
   * faster ones in front, and splashes along the ground. Play it `at bottom` so
   * the splashes land on the ground. Pairs with `#light rainy`.
   */
  rain: {
    duration: 'infinite',
    prewarm: 1500,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:drop',
        depth: 'behind',
        area: 'stage',
        rate: 150,
        lifespan: [450, 750],
        velocity: { x: [100, 115], y: [580, 680] },
        angle: -10,
        size: [0.9, 1.1],
        fade: 'in-out',
        blend: 'normal',
        colors: ['#a9b8cc', '#93a4ba'],
        maxAlive: 100,
      },
      {
        kind: 'particles',
        sprite: 'builtin:drop',
        depth: 'front',
        area: 'stage',
        rate: 55,
        lifespan: [300, 500],
        velocity: { x: [160, 185], y: [950, 1100] },
        angle: -10,
        size: [1.6, 2],
        fade: 'in-out',
        blend: 'normal',
        colors: ['#d2dceb', '#bccadd'],
        maxAlive: 30,
      },
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'top',
        area: { rect: [480, 12] },
        rate: 45,
        lifespan: [180, 320],
        velocity: { x: [-35, 35], y: [-70, -30] },
        gravity: 400,
        size: [0.5, 0.7],
        fade: 'out',
        blend: 'normal',
        colors: ['#d2dceb', '#a9b8cc'],
        maxAlive: 30,
      },
    ],
  },

  /**
   * Gentle snowfall over the whole stage: small flakes drifting down behind the
   * character, a few big soft ones close in front. Runs until stopped. Pairs with
   * `#light snowy`, or `#light night` and `#fx moonlight` for a snowy night.
   */
  snow: {
    duration: 'infinite',
    prewarm: 8000,
    layers: [
      {
        kind: 'particles',
        sprite: 'builtin:square',
        depth: 'behind',
        area: 'stage',
        rate: 20,
        lifespan: [6000, 9000],
        velocity: { x: [-4, 4], y: [20, 35] },
        wind: [1, 4],
        sway: { distance: 10, speed: 0.3 },
        size: [0.7, 1.1],
        fade: 'in-out',
        blend: 'normal',
        colors: [{ color: '#ffffff', weight: 2 }, '#e6eefa'],
        maxAlive: 110,
      },
      {
        kind: 'particles',
        sprite: 'builtin:orb',
        depth: 'top',
        area: 'stage',
        rate: 2.5,
        lifespan: [4000, 6000],
        velocity: { x: [-6, 6], y: [45, 70] },
        wind: [2, 6],
        sway: { distance: 18, speed: 0.4 },
        size: [0.45, 0.65],
        fade: 'in-out',
        blend: 'normal',
        colors: ['#ffffff', '#eef3fc'],
        maxAlive: 14,
      },
    ],
  },
};
