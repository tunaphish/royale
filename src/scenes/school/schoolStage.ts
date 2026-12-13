import * as Phaser from 'phaser';
import type { FxSystem } from '../../fx/FxSystem';
import type { FxHandle } from '../../fx/FxHandle';
import { SCHOOL } from '../../data/school';
import type { Change } from '../../model/school';
import type { StageLook } from '../../model/schoolStage';
import type { StoryPlayer } from '../story/StoryPlayer';
import type { Rewards } from './Rewards';

/** The song that loops while the player gets around school. Cards and scenes pause it. */
const SCHOOL_MUSIC = 'night-market';
/** How long the lights take to change between places. */
const LIGHTING_FADE_MS = 500;

/**
 * What School shows in Phaser, on the story stage (`StoryPlayer`): the look
 * the rules work out (`stageFor`: the place, its lighting, who's on it), the
 * school's song, and rewards. The scene hands it the look and says when the
 * song plays, the way Battle hands `BattleStage` the duel's events; it
 * doesn't read the game state.
 */
export class SchoolStage {
  private music?: Phaser.Sound.BaseSound;
  /** The place the stage is lit for ('' for none) and the light FX it started. */
  private lit: { place: string; fx: FxHandle[] } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx: FxSystem,
    private readonly player: StoryPlayer,
    /** Read by the view: what's popping up (`RewardView`). */
    readonly rewards: Rewards,
  ) {
    this.addMusic();
  }

  /** Puts a look on the stage and lights it. The scene runs it whenever the look changes, outside a story. */
  show(look: StageLook): void {
    const { store } = this.player;
    store.setBackground(look.background);
    store.setForeground(look.foreground);
    store.setPortrait(look.portrait ? { character: look.portrait } : null);
    this.light(look.lighting);
  }

  /** Empties the stage, in the black before a story: no place, nobody on it, no lights. */
  clear(): void {
    const { store } = this.player;
    store.setBackground(null);
    store.setForeground(null);
    store.setPortrait(null);
    this.lit?.fx.forEach((handle) => handle.stop({ immediate: true }));
    this.lit = null;
    this.fx.setMood('flat', { fade: 0 });
  }

  /** Rewards a story gives in ink (bond, gold, stats), shown as the line after them starts; bond rises from `onStage`. */
  showRewards(changes: readonly Change[], gold: number, onStage: string | null): void {
    this.rewards.showChanges(changes, gold, { onStage });
  }

  /** A star's rank-up, from ink (`rank_up`): its FX on the student and the banner, now. */
  rankUp(student: string): void {
    this.rewards.show({ kind: 'star', student }, { now: true });
  }

  /**
   * Pauses the school's song for a card or a scene, in the black.
   * A cut, not a fade: tweening a WebAudio sound's volume leaves it stuck partway.
   */
  pauseMusic(): void {
    if (this.music?.isPlaying) this.music.pause();
  }

  /** Starts the school's song, or picks it back up, as the player gets control. */
  resumeMusic(): void {
    if (this.music?.isPaused) this.music.resume();
    else if (this.music && !this.music.isPlaying) this.music.play();
  }

  /**
   * Lights the stage for a place (its mood and light FX), unless it's already
   * lit for it. No place, or a place without lighting, fades to `flat`.
   */
  private light(location: string | null): void {
    const place = location ?? '';
    if (this.lit?.place === place) return;

    this.lit?.fx.forEach((handle) => handle.stop());
    const lighting = location ? SCHOOL.locations[location].lighting : undefined;
    this.fx.setMood(lighting?.mood ?? 'flat', { fade: LIGHTING_FADE_MS });
    this.lit = {
      place,
      fx: (lighting?.fx ?? []).map((id) => this.fx.play(id, { duration: 'infinite' })),
    };
  }

  /** Adds the school's song, not playing: it starts when the player first gets control, after the opening card or scene. */
  private addMusic(): void {
    const { scene } = this;
    if (!scene.cache.audio.exists(SCHOOL_MUSIC)) {
      console.warn(`[school] no song loaded with key: ${SCHOOL_MUSIC}`);
      return;
    }
    const music = scene.sound.add(SCHOOL_MUSIC, { loop: true });
    this.music = music;
    // a story's own song pauses it
    this.player.onSong = () => {
      if (music.isPlaying) music.pause();
    };
    // music is added, so it goes when the scene does
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      music.stop();
      music.destroy();
      this.music = undefined;
    });
  }
}
