import * as Phaser from 'phaser';
import { VOICES } from '../../data/characters';
import { voiceSoundKey } from '../../model/blip';

/**
 * Blips while typing: every letter and digit plays the line's voice, the same
 * sound each time, cutting off the blip before it. Blips are at least
 * BLIP_MIN_GAP_MS apart, so fast text doesn't turn into a buzz.
 */
const BLIP_MIN_GAP_MS = 25;
const BLIP_VOLUME = 0.5;

/** The voice key for a line: `none` is silent, and keys without an entry use the default. */
export const resolveVoice = (key: string | undefined): string | null =>
  key === 'none' ? null : key && key in VOICES ? key : 'default';

/**
 * Typing blips in a voice from `VOICES`, shared by the story player and the
 * battle's announcements. Keeps one added sound for the current voice; the
 * owner calls `destroy` when its scene shuts down.
 */
export class Voicebox {
  /** The voice blips use, by key; null is silent. */
  voice: string | null = null;
  /** One sound for the current voice, replayed per blip so each cuts off the last. */
  private blipSound?: { voice: string; sound: Phaser.Sound.BaseSound };
  private lastBlipAt = -Infinity;

  constructor(private scene: Phaser.Scene) {}

  /** Plays the voice for a newly revealed letter, if it should blip. */
  blip(char: string): void {
    const { voice: key } = this;
    if (!key || !/[\p{L}\p{N}]/u.test(char)) return;

    const now = this.scene.time.now;
    if (now - this.lastBlipAt < BLIP_MIN_GAP_MS) return;

    const sound = this.soundForVoice(key);
    if (!sound) return;
    const voice = VOICES[key];
    // replaying the same sound restarts it, cutting off the blip before
    sound.play({
      detune: 'pitch' in voice ? (voice.pitch ?? 0) : 0,
      volume: voice.volume ?? BLIP_VOLUME,
    });
    this.lastBlipAt = now;
  }

  destroy(): void {
    this.blipSound?.sound.destroy();
    this.blipSound = undefined;
  }

  /**
   * The sound a voice blips with, made once and kept while that voice speaks.
   * It's added rather than played one-off so a new blip can cut off the last;
   * it's destroyed when another voice speaks or the owner is destroyed.
   */
  private soundForVoice(key: string): Phaser.Sound.BaseSound | undefined {
    if (this.blipSound?.voice === key) return this.blipSound.sound;
    this.destroy();
    const soundKey = voiceSoundKey(key, VOICES[key]);
    if (!this.scene.cache.audio.exists(soundKey)) return undefined;
    this.blipSound = { voice: key, sound: this.scene.sound.add(soundKey) };
    return this.blipSound.sound;
  }
}
