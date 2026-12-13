import type * as Phaser from 'phaser';
import { makeAutoObservable } from 'mobx';
import type { FxSystem } from '../../fx/FxSystem';
import type { Change } from '../../model/school';
import { bannerText, rewardsOf, type Reward } from '../../model/schoolText';
import { CHARACTER_PARTS } from '../../model/storyTags';
import type { Stage } from '../../stage/Stage';

/** The sound every reward plays, for now. */
const REWARD_SOUND = 'hangout';
/** How long a stat banner and the gold pop-up stay up. */
const BANNER_MS = 1600;
/** How long a star's rank-up banner stays up: a bigger moment. */
const RANK_UP_MS = 2400;
const GOLD_POP_MS = 1800;
/** Where reward notes start on a character, down from the top of their art (between `face` and `chest`). */
const NOTE_POINT = (CHARACTER_PARTS.face + CHARACTER_PARTS.chest) / 2;

/** A gold pop-up in the stage's corner. `id` tells one pop-up from the next. */
export type GoldPop = { amount: number; total: number; id: number };

/** A Persona-style banner over the stage (a stat or rank going up, a star lighting), up for `ms`. */
export type Banner = { text: string; id: number; ms: number };

/** What `RewardOverlay` draws over the stage. */
export class RewardStore {
  /** The gold pop-up showing, if any. */
  goldPop: GoldPop | null = null;
  /** Banners waiting to show, the first showing. */
  banners: Banner[] = [];

  constructor() {
    makeAutoObservable(this);
  }

  setGoldPop(pop: GoldPop | null): void {
    this.goldPop = pop;
  }

  addBanner(banner: Banner): void {
    this.banners.push(banner);
  }

  setBanners(banners: Banner[]): void {
    this.banners = banners;
  }

  shiftBanner(): void {
    this.banners.shift();
  }
}

/** How to show a reward: `now` replaces any banner still up instead of queueing; `onStage` is who stat notes rise from. */
export type ShowOptions = { now?: boolean; onStage?: string | null };

/**
 * Shows School's rewards, Persona-style, each with the reward sound: bond as
 * notes on the student, a social stat as notes and a banner, a new rank as a
 * banner, gold as the pop-up in the corner. Notes are FX on the stage; the
 * banner and pop-up are in `store`, drawn by `RewardOverlay`. Its timers are
 * the scene's, so they stop when it shuts down.
 */
export class Rewards {
  readonly store = new RewardStore();
  /** Counts pop-ups and banners, so each is told from the last. */
  private nextId = 0;

  constructor(private scene: Phaser.Scene & { fx: FxSystem }, private stage: Stage) {}

  /** Shows the rewards in changes as they happen. `gold` is the player's gold now. */
  showChanges(changes: readonly Change[], gold: number, options: ShowOptions = {}): void {
    for (const change of changes) rewardsOf(change, gold).forEach((reward) => this.show(reward, options));
  }

  show(reward: Reward, { now = false, onStage = null }: ShowOptions = {}): void {
    this.scene.sound.play(REWARD_SOUND);
    switch (reward.kind) {
      case 'bond':
        this.playNotes('bond-note', reward.student);
        break;
      case 'stat':
        this.playNotes('stat-note', onStage);
        this.showBanner(bannerText(reward)!, now);
        break;
      case 'rank':
        this.showBanner(bannerText(reward)!, now);
        break;
      case 'star':
        this.playNotes('rank-up', reward.student);
        this.showBanner(bannerText(reward)!, now, RANK_UP_MS);
        break;
      case 'gold':
        this.showGold(reward.amount, reward.total);
        break;
    }
  }

  /** A banner of the royale's (loot picked up), with the reward sound. */
  announce(text: string): void {
    this.scene.sound.play(REWARD_SOUND);
    this.showBanner(text, false);
  }

  /** The gold pop-up for gold that came some other way than ink (a fight's loot), with the reward sound. */
  showGoldChange(amount: number, total: number): void {
    this.show({ kind: 'gold', amount, total });
  }

  /**
   * Rising notes around a character's head, or the middle of the stage if
   * they aren't on it. A little below `face`: portraits fill the stage, so
   * notes starting at the face would leave it almost at once.
   */
  private playNotes(fx: string, character: string | null): void {
    const follow = character ? this.stage.characterImage(character) : undefined;
    this.scene.fx.play(fx, follow ? { at: { follow, point: [0.5, NOTE_POINT] } } : {});
  }

  /** The pop-up, for `GOLD_POP_MS`; a newer one replaces it. */
  private showGold(amount: number, total: number): void {
    const pop = { amount, total, id: this.nextId++ };
    this.store.setGoldPop(pop);
    this.scene.time.delayedCall(GOLD_POP_MS, () => {
      if (this.store.goldPop?.id === pop.id) this.store.setGoldPop(null);
    });
  }

  /** Queues a banner (or with `now`, replaces them); each shows for its `ms` (`BANNER_MS`), one after another. */
  private showBanner(text: string, now: boolean, ms = BANNER_MS): void {
    const { store } = this;
    const banner = { text, id: this.nextId++, ms };
    if (now) store.setBanners([banner]);
    else store.addBanner(banner);
    if (store.banners[0].id === banner.id) this.expireBanner(banner);
  }

  /** Takes a banner down after its `ms`, unless it's gone already, then times the next. */
  private expireBanner({ id, ms }: Banner): void {
    this.scene.time.delayedCall(ms, () => {
      const { store } = this;
      if (store.banners[0]?.id !== id) return;
      store.shiftBanner();
      const next = store.banners[0];
      if (next) this.expireBanner(next);
    });
  }
}
