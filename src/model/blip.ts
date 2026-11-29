/**
 * Synthesized voice blips, in the style of old RPG text boxes: one short,
 * steady tone per speaker, played on every letter.
 *
 * Pure: renders a blip's samples without Phaser or Web Audio, so it can be
 * tested on its own. Boot turns them into sounds (`registerBlips`), and
 * `StoryPlayer` plays them by `voiceSoundKey`.
 */

/** The tone's shape, from bright and buzzy to soft: square, saw, triangle, sine. */
export type BlipWave = 'square' | 'saw' | 'triangle' | 'sine';

export type SynthBlip = {
  wave: BlipWave;
  /** Pitch in Hz: around 150 is low and gruff, 600 high and small. */
  freq: number;
  /** How long one blip lasts, in ms. Default BLIP_LENGTH_MS. */
  length?: number;
  /** Square waves only: the pulse's share of each cycle, 0.5 (hollow) to 0.125 (thin, nasal). */
  duty?: number;
  /** Bends the pitch by this many cents over the blip: negative falls, positive rises. */
  slide?: number;
};

/**
 * How a speaker sounds as their lines type out: usually a synthesized blip,
 * or a file (`sound` is a key in src/assets/audio/sfx, `pitch` shifts it in
 * cents, 100 = one semitone). Either way each blip cuts off the one before.
 */
export type Voice = (SynthBlip | { sound: string; pitch?: number }) & {
  /** 0 to 1; default BLIP_VOLUME in `story/StoryPlayer.ts`. */
  volume?: number;
};

/** The audio cache key a voice plays: its file, or the blip Boot renders for it. */
export const voiceSoundKey = (key: string, voice: Voice): string => ('sound' in voice ? voice.sound : `blip:${key}`);

export const BLIP_LENGTH_MS = 50;
const ATTACK_MS = 2;
/** The last share of the blip fades out, so it ends without a click. */
const RELEASE_SHARE = 0.4;

/**
 * Loudness per wave, so voices sound about as loud whatever their shape
 * (a square at full amplitude is much louder than a sine).
 */
const WAVE_GAIN: Record<BlipWave, number> = { square: 0.35, saw: 0.45, triangle: 0.7, sine: 0.6 };

/** One cycle of a wave at `phase` (0 to 1), from -1 to 1. */
const oscillate = (wave: BlipWave, phase: number, duty: number): number => {
  switch (wave) {
    case 'square':
      return phase < duty ? 1 : -1;
    case 'saw':
      return 2 * phase - 1;
    case 'triangle':
      return 1 - 4 * Math.abs(phase - 0.5);
    case 'sine':
      return Math.sin(2 * Math.PI * phase);
  }
};

/** Volume over the blip (0 to 1): a quick attack, then a fade over the last part. */
const envelope = (t: number, length: number): number => {
  const attack = ATTACK_MS / 1000;
  const releaseStart = length * (1 - RELEASE_SHARE);
  if (t < attack) return t / attack;
  if (t < releaseStart) return 1;
  return Math.max(0, 1 - (t - releaseStart) / (length - releaseStart));
};

/** A blip's samples (mono, -1 to 1) at `sampleRate`. */
export const renderBlip = (blip: SynthBlip, sampleRate: number): Float32Array<ArrayBuffer> => {
  const length = (blip.length ?? BLIP_LENGTH_MS) / 1000;
  const samples = new Float32Array(Math.max(1, Math.round(length * sampleRate)));
  const duty = Math.min(0.95, Math.max(0.05, blip.duty ?? 0.5));
  const gain = WAVE_GAIN[blip.wave];
  let phase = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const t = i / sampleRate;
    samples[i] = oscillate(blip.wave, phase, duty) * envelope(t, length) * gain;
    const freq = blip.freq * 2 ** (((blip.slide ?? 0) * (t / length)) / 1200);
    phase = (phase + freq / sampleRate) % 1;
  }
  return samples;
};
