import * as Phaser from 'phaser';
import * as React from 'react';
import { runInAction } from 'mobx';
import { SceneExit } from '../common/sceneExit';
import { SceneSong } from '../common/sceneSong';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { WEEK } from '../../data/week';
import { WEEK_MUSIC, WEEK_PLACES } from '../../data/week/content';
import { WEEK_TEXT as T } from '../../data/week/text';
import { ENEMIES } from '../../data/enemies';
import { characterName } from '../../data/characters';
import {
  addHp, addMaxHp, addPotion, addRelic, addRunGold, addTechnique, buy, choices, claimReward, drink, enter, finishStory, isOver, join,
  leaveRewards, leaveShop, newWeekRun, nextSlot, nextStep, pickBoon, resolveFight, restSaturday, startDuel,
} from '../../model/week/run';
import { newSeed } from '../../data/new-game';
import type { WeekEvent, WeekFightOutcome, WeekRun } from '../../model/week/types';
import { resultLines, weekView } from '../../model/week/view';
import type { BattleData } from '../battle/Battle';
import { StoryPlayer, type PlayOptions } from '../story/StoryPlayer';
import type { WeekInk } from '../story/inkBindings';
import { Rewards } from '../ui/Rewards';
import type { Settings } from '../../state/saves';
import { WeekStore, type MenuTab } from './weekStore';
import { WeekView } from './WeekView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Week',
};

/** Battle hands back `{ fight }` when a week's fight ends. */
export type WeekSceneData = { fight?: WeekFightOutcome };

/** The news story: a knot for each thing that happens (`week-news.ink`). */
const NEWS = 'week-news';

/**
 * The duel week (`docs/features/004-duel-week.md`), orchestrated: the rules are
 * `model/week/` (the run is plain data in the save, `state.week`, saved after
 * every step), what comes next is `nextStep`, how it looks is `weekView`.
 * This scene runs the steps (`settle`), calls the rules in actions, saves,
 * and shows what happened. Fights go to Battle and come back with `{ fight }`;
 * the scene rebuilds from the run whenever it starts.
 */
export class Week extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  store: WeekStore;
  exit: SceneExit;
  player: StoryPlayer;
  rewards: Rewards;

  private song: SceneSong;
  private settling = false;
  /** What's happened during an event's story, for its results afterwards; null outside one. */
  private collecting: WeekEvent[] | null = null;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
    this.store = new WeekStore(this.exit);
    this.settling = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.session.save());
  }

  create(data: WeekSceneData): void {
    // the main menu's "Duel week", `?scene=Week`, or a run that ended: a new run
    if (!this.state.week || isOver(this.state.week)) {
      this.state.setWeek(newWeekRun(newSeed(), WEEK));
      this.session.save();
    }
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.player.week = this.ink;
    this.rewards = new Rewards(this);
    this.song = new SceneSong(this, WEEK_MUSIC, { play: true }).pauseFor(this.player);
    this.sync();
    this.reactOverlay.create(<WeekView week={this} />, this);

    if (data?.fight && this.run.pending?.kind === 'fight') {
      const stakes = this.run.pending.stakes;
      this.player.showPlace(WEEK_PLACES[stakes]);
      this.exit.fadeIn();
      this.show(runInAction(() => resolveFight(this.run, WEEK, data.fight!)));
    } else {
      this.player.showPlace(WEEK_PLACES.schedule);
      this.exit.fadeIn();
    }
    void this.settle();
  }

  // #region The run
  get state() {
    return this.session.state;
  }

  /** The run. Always set while this scene runs. */
  get run(): WeekRun {
    return this.state.week!;
  }

  private name = (character: string): string => characterName(character);
  // #endregion

  // #region Called by the view

  toggleMenu(): void {
    this.openMenu(this.store.menu ? null : this.store.lastTab);
  }

  openMenu(tab: MenuTab | null): void {
    if (!this.store.canPick || tab === this.store.menu) return;
    this.sound.play(tab ? 'choice-select' : 'menu-exit');
    this.store.setMenu(tab);
  }

  /** Picks a session on the calendar or in the list: it shows what it holds, to join or not. */
  pickSession(session: string | null): void {
    if (this.store.screen !== 'pick' && this.store.screen !== 'session') return;
    if (session && !choices(this.run).some((c) => c.id === session)) return;
    this.sound.play(session ? 'choice-select' : 'menu-exit');
    this.store.setPicked(session);
    this.store.setScreen(session ? 'session' : 'pick');
    this.sync();
  }

  /** Joins the picked session; the dead slots before it, then its slots, play in order. */
  join(): void {
    const session = this.store.picked;
    if (this.store.screen !== 'session' || !session) return;
    if (!runInAction(() => join(this.run, session))) return;
    this.sound.play('window-advance');
    this.store.setPicked(null);
    this.session.save();
    void this.settle();
  }

  pickBoon(id: string): void {
    if (this.store.screen !== 'boon') return;
    this.sound.play('choice-select');
    this.show(runInAction(() => pickBoon(this.run, WEEK, id)));
    void this.settle();
  }

  /** Takes one of the spoils; a technique opens its offer as cards instead. */
  claim(index: number): void {
    if (this.store.screen !== 'reward' || this.run.pending?.kind !== 'reward') return;
    const item = this.run.pending.items[index];
    if (!item) return;
    if (item.kind === 'technique') {
      this.sound.play('choice-select');
      this.store.setCards(index);
      this.store.setScreen('cards');
      this.sync();
      return;
    }
    const events = runInAction(() => claimReward(this.run, WEEK, index));
    if (events.length === 0) return;
    this.sound.play('hangout');
    this.afterClaim(events);
  }

  /** Picks a card from the open offer. */
  pickCard(id: string): void {
    const index = this.store.cards;
    if (this.store.screen !== 'cards' || index === null) return;
    const events = runInAction(() => claimReward(this.run, WEEK, index, id));
    if (events.length === 0) return;
    this.sound.play('hangout');
    this.store.setCards(null);
    this.afterClaim(events);
  }

  /** Back from the cards to the spoils, the offer still there. */
  closeCards(): void {
    if (this.store.screen !== 'cards') return;
    this.sound.play('menu-exit');
    this.store.setCards(null);
    this.store.setScreen('reward');
    this.sync();
  }

  /** Leaves the spoils; what wasn't taken is skipped. */
  leaveRewards(): void {
    if (this.store.screen !== 'reward') return;
    this.sound.play('menu-exit');
    runInAction(() => leaveRewards(this.run, WEEK));
    this.session.save();
    void this.settle();
  }

  /** After an event's results: on with the week. */
  continueOn(): void {
    if (this.store.screen !== 'results') return;
    this.sound.play('choice-select');
    this.store.setResults([]);
    void this.settle();
  }

  /** A reward taken: shown; once the spoils are empty, on with the week. */
  private afterClaim(events: WeekEvent[]): void {
    this.show(events);
    if (this.run.pending?.kind === 'reward') this.store.setScreen('reward');
    else void this.settle();
  }

  buy(index: number): void {
    if (this.store.screen !== 'shop') return;
    const events = runInAction(() => buy(this.run, WEEK, index));
    if (events.length === 0) return;
    this.show(events);
  }

  leaveShop(): void {
    if (this.store.screen !== 'shop') return;
    this.sound.play('menu-exit');
    runInAction(() => leaveShop(this.run, WEEK));
    this.session.save();
    void this.settle();
  }

  /** Drinks a potion from the menu's Bag tab. */
  drink(index: number): void {
    if (!this.store.canPick) return;
    const events = runInAction(() => drink(this.run, WEEK, index));
    this.sound.play('hangout');
    this.show(events);
  }

  updateSettings(changes: Partial<Settings>): void {
    this.session.updateSettings(changes);
    this.fx.quality = this.session.settings.fxQuality;
    this.fx.reducedMotion = this.session.settings.reducedMotion;
    this.sound.play('choice-hover');
  }

  /** Saves (on shutdown) and goes to the main menu; the run picks up where it was. */
  quitToMenu(): void {
    if (this.exit.leaving) return;
    this.sound.play('menu-exit');
    this.exit.to('MainMenu');
  }

  /** The run is over: it's cleared, and back to the main menu. */
  finish(): void {
    if (!isOver(this.run) || this.exit.leaving) return;
    this.sound.play('choice-select');
    runInAction(() => this.state.setWeek(null));
    this.session.save();
    this.exit.to('MainMenu');
  }
  // #endregion

  /** Plays out everything that happens without the player picking, until it's their move. */
  private async settle(): Promise<void> {
    if (this.settling) return;
    this.settling = true;
    this.store.setScreen('busy');
    try {
      for (let guard = 0; guard < 50 && !this.exit.leaving; guard++) {
        const step = nextStep(this.run);
        if (step === 'over') {
          await this.tellEnd();
          this.store.setScreen('over');
          break;
        }
        if (step === 'boon' || step === 'reward' || step === 'shop') {
          this.store.setScreen(step);
          break;
        }
        if (step === 'pick') {
          this.toSchedule();
          this.store.setScreen(this.store.picked ? 'session' : 'pick');
          break;
        }
        if (step === 'fight') {
          await this.faceFight();
          break;
        }
        if (step === 'story') {
          // an event's results wait for the player; Sunday's story goes straight on
          if (await this.playPending()) {
            this.store.setScreen('results');
            break;
          }
        }
        else if (step === 'enter') await this.enterSlot();
        else if (step === 'rest') {
          this.player.showPlace(WEEK_PLACES.infirmary);
          await this.playStory(NEWS, { knot: 'saturday' });
          this.show(runInAction(() => restSaturday(this.run, WEEK)));
        } else if (step === 'duel') {
          runInAction(() => startDuel(this.run, WEEK));
          this.session.save();
        }
      }
    } finally {
      this.settling = false;
      if (this.store.screen === 'busy' && !this.exit.leaving) this.store.setScreen(isOver(this.run) ? 'over' : 'pick');
      this.sync();
    }
  }

  /**
   * The stage behind the schedule: the duel master before the week's first
   * slot, then wherever the player last was, with nobody on it.
   */
  private toSchedule(): void {
    const last = this.run.played[this.run.played.length - 1];
    this.player.reset();
    this.player.store.setPortrait(last ? null : { character: WEEK.masters[this.run.master]?.character ?? this.run.master });
    this.player.showPlace(last ? WEEK_PLACES[last.activity] : WEEK_PLACES.schedule);
    this.song.resume();
  }

  /** The waiting story: Sunday's reveal (about the opponent), or an event. True for an event, whose results are then on the store. */
  private async playPending(): Promise<boolean> {
    const { pending } = this.run;
    if (pending?.kind !== 'story') return false;
    const event = this.run.phase === 'week';
    this.collecting = event ? [] : null;
    try {
      await this.playStory(pending.story, { them: this.run.opponent });
    } finally {
      if (event) this.store.setResults(this.collecting?.length ? resultLines(this.collecting, WEEK) : [T.results.nothing]);
      this.collecting = null;
    }
    runInAction(() => finishStory(this.run, WEEK));
    // Sunday's story clears for the boons; an event stays on stage behind its results
    if (!event) this.player.reset();
    this.session.save();
    return event;
  }

  /** The next slot, the joined session's or a dead one: its place, and what it holds. */
  private async enterSlot(): Promise<void> {
    const slot = nextSlot(this.run);
    const events = runInAction(() => enter(this.run, WEEK));
    this.session.save();
    const played = this.run.played[slot];
    if (!played) return;
    const { activity, session } = played;
    this.player.reset();
    this.player.store.setPortrait(null);
    this.player.showPlace(WEEK_PLACES[activity]);
    // a dead slot: nothing on the schedule, so something turns up
    if (!session) await this.playStory(NEWS, { knot: 'dead_slot' });
    if (activity === 'infirmary' || activity === 'treasure') await this.playStory(NEWS, { knot: activity });
    // an event slot with every event already played: say so, and rest
    else if (activity === 'event' && this.run.pending?.kind !== 'story') await this.playStory(NEWS, { knot: 'no_events' });
    this.show(events);
  }

  /** A fight waiting: who it is on the stage, a line, then into Battle, which comes back here. */
  private async faceFight(): Promise<void> {
    const fight = this.run.pending;
    if (fight?.kind !== 'fight' || this.exit.leaving) return;
    const who = fight.dressAs ?? ENEMIES[fight.enemy]?.character ?? fight.enemy;
    this.player.showPlace(WEEK_PLACES[fight.stakes]);
    this.player.store.setPortrait({ character: who });
    await this.playStory(NEWS, { knot: fight.stakes, them: who });
    this.sound.play('battle-start');
    const data: BattleData = {
      enemy: fight.enemy,
      dressAs: fight.dressAs ?? undefined,
      hp: this.run.hp,
      maxHp: this.run.maxHp,
      rounds: fight.rounds,
      owned: [...this.run.techniques],
      place: WEEK_PLACES[fight.stakes],
      returnTo: 'Week',
      // the run's HUD stays on screen through the fight
      hud: this.store.view ? { gold: this.store.view.gold, when: this.store.view.when } : undefined,
    };
    this.exit.to('Battle', data);
  }

  /** The end: the duel won, or a fight lost. */
  private async tellEnd(): Promise<void> {
    await this.playStory(NEWS, { knot: this.run.phase === 'won' ? 'won' : 'lost', them: this.run.opponent });
  }

  private async playStory(key: string, options: PlayOptions = {}): Promise<void> {
    this.store.setScreen('story');
    await this.player.play(key, options);
    this.store.setScreen('busy');
  }

  /** Saves, and shows what happened: gold, healing and finds as rewards. */
  private show(events: WeekEvent[]): void {
    this.session.save();
    this.collecting?.push(...events);
    for (const event of events) {
      if (event.kind === 'gold') this.rewards.showGoldChange(event.amount, this.run.gold);
      else if (event.kind === 'heal') this.rewards.announce(T.banners.heal(event.amount));
      else if (event.kind === 'hurt') this.rewards.announce(T.banners.hurt(event.amount));
      else if (event.kind === 'maxHp') this.rewards.announce(T.banners.maxHp(event.amount));
      else {
        const def = event.what === 'technique' ? WEEK.techniques[event.id] : event.what === 'relic' ? WEEK.relics[event.id] : WEEK.potions[event.id];
        this.rewards.announce(T.banners.got(def?.name ?? event.id));
      }
    }
    this.sync();
  }

  /** Copies how the run looks to the store, for the views. */
  private sync(): void {
    this.store.setView(weekView(this.run, WEEK, { picked: this.store.picked, cards: this.store.cards, name: this.name }));
  }

  /** What a week's ink reads and does: the run's HP, gold and build. */
  private get ink(): WeekInk {
    const act = (change: () => WeekEvent[]) => this.show(runInAction(change));
    return {
      hp: () => this.run.hp,
      maxHp: () => this.run.maxHp,
      gold: () => this.run.gold,
      addHp: (amount) => act(() => addHp(this.run, amount)),
      addMaxHp: (amount) => act(() => addMaxHp(this.run, amount)),
      addGold: (amount) => act(() => addRunGold(this.run, amount)),
      addTechnique: (id) => act(() => addTechnique(this.run, WEEK, id)),
      addRelic: (id) => act(() => addRelic(this.run, WEEK, id)),
      addPotion: (id) => act(() => addPotion(this.run, WEEK, id)),
    };
  }
}
