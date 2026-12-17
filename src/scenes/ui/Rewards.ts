import type * as Phaser from 'phaser';
import { makeAutoObservable } from 'mobx';

/** The sound every reward plays, for now. */
const REWARD_SOUND = 'hangout';
/** How long a banner stays up. */
const BANNER_MS = 1600;
const GOLD_POP_MS = 1800;

/** A gold pop-up in the stage's corner. `id` tells one pop-up from the next. */
export type GoldPop = { amount: number; total: number; id: number };

/** A Persona-style banner over the stage, up for `ms`. */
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

/**
 * Shows rewards over the stage, each with the reward sound: gold as the
 * pop-up in the corner, anything else as a Persona-style banner. Both are in
 * `store`, drawn by `RewardOverlay`. Its timers are the scene's, so they stop
 * when it shuts down.
 */
export class Rewards {
  readonly store = new RewardStore();
  /** Counts pop-ups and banners, so each is told from the last. */
  private nextId = 0;

  constructor(private scene: Phaser.Scene) {}

  /** A banner (a reward picked up), with the reward sound. */
  announce(text: string): void {
    this.scene.sound.play(REWARD_SOUND);
    this.showBanner(text);
  }

  /** The gold pop-up for gold the player just got (a fight's spoils), with the reward sound. */
  showGoldChange(amount: number, total: number): void {
    this.scene.sound.play(REWARD_SOUND);
    this.showGold(amount, total);
  }

  /** The pop-up, for `GOLD_POP_MS`; a newer one replaces it. */
  private showGold(amount: number, total: number): void {
    const pop = { amount, total, id: this.nextId++ };
    this.store.setGoldPop(pop);
    this.scene.time.delayedCall(GOLD_POP_MS, () => {
      if (this.store.goldPop?.id === pop.id) this.store.setGoldPop(null);
    });
  }

  /** Queues a banner; each shows for its `ms` (`BANNER_MS`), one after another. */
  private showBanner(text: string, ms = BANNER_MS): void {
    const { store } = this;
    const banner = { text, id: this.nextId++, ms };
    store.addBanner(banner);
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
