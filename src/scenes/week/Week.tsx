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
import { DEFAULT_ICONS, WEEK_MUSIC, WEEK_PLACES } from '../../data/week/content';
import { WEEK_TEXT as T } from '../../data/week/text';
import { ENEMIES } from '../../data/enemies';
import { IMAGES } from '../../assets/manifest';
import { characterName } from '../../data/characters';
import {
  addHp, addMaxHp, addPotion, addRelic, addRunGold, buy, changeSlot, choices, claimReward, drink, enter, finishStory, givenTechnique, injure, inkRoll,
  isOver, join, leaveRewards, leaveShop, losePotion, newWeekRun, nextSlot, nextStep, pickStance, placeAction, resolveFight, restSaturday, slotsFor,
  startDuel, swapSlots, swapStances, techniqueOffer, treatAll, upgradeRandom, atInfirmary, type LoadoutSlot,
} from '../../model/week/run';
import { newSeed } from '../../data/new-game';
import type { EventFight, SlotOp, WeekEvent, WeekFightOutcome, WeekRun } from '../../model/week/types';
import { slotName, weekView } from '../../model/week/view';
import type { BattleData } from '../battle/Battle';
import { StoryPlayer, type PlayOptions } from '../story/StoryPlayer';
import type { WeekInk } from '../story/inkBindings';
import type { Settings } from '../../state/saves';
import { WeekStore, type CardPrompt, type MenuTab } from './weekStore';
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
 * Between slots (Persona-style): the stage and UI fade out over `fade`, the
 * corner's calendar turns to the next slot and holds for `hold`, then the
 * next slot's stage fades in.
 */
const SHIFT = { fade: 400, hold: 1100 };

/** How long the story holds on what ink just did (a hurt, gold) before its next line, so it's seen first. */
const HOLD_MS = { hurt: 700, other: 450 };

/** How long a popup floats over the stage, and how long something just gotten pops on the HUD. */
const POPUP_MS = 1100;
const FRESH_MS = 900;

/**
 * The duel week (`docs/features/004-duel-week.md`), orchestrated: the rules are
 * `model/week/` (the run is plain data in the save, `state.week`, saved after
 * every step), what comes next is `nextStep`, how it looks is `weekView`.
 * This scene runs the steps (`settle`), calls the rules in actions, saves,
 * and shows what happened on the HUD and the stage, never in words. Fights go
 * to Battle and come back with `{ fight }`; the scene rebuilds from the run whenever it starts.
 */
export class Week extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  store: WeekStore;
  exit: SceneExit;
  player: StoryPlayer;

  private song: SceneSong;
  private settling = false;
  /** The player has said to go on to the next slot (`goOn`, or joining a session). */
  private going = false;
  /** Answers the technique cards up, with the one picked (null: skipped, or taken when given). */
  private answerCards: ((id: string | null) => void) | null = null;
  /** Answers the slot asked for (null: backed out). */
  private answerSlot: ((at: LoadoutSlot | null) => void) | null = null;
  /** What the event under way has started: a fight once it's told, and how many times it has rolled. */
  private event: { fight?: EventFight; rolls: number } = { rolls: 0 };
  private nextPopup = 0;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
    this.store = new WeekStore(this.exit);
    this.settling = false;
    this.going = false;
    this.answerCards = null;
    this.answerSlot = null;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.session.save());
  }

  create(data: WeekSceneData): void {
    // the main menu's Continue or New game, `?scene=Week`, or a run that ended: a new run
    if (!this.state.week || isOver(this.state.week)) {
      this.state.setWeek(newWeekRun(newSeed(), WEEK));
      this.session.save();
    }
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.player.week = this.ink;
    this.song = new SceneSong(this, WEEK_MUSIC, { play: true }).pauseFor(this.player);
    this.store.setChip(this.chipNow());
    this.sync();
    this.reactOverlay.create(<WeekView week={this} />, this);

    if (data?.fight && this.run.pending?.kind === 'fight') {
      const stakes = this.run.pending.stakes;
      this.player.showPlace(WEEK_PLACES[stakes]);
      this.exit.fadeIn();
      this.present(runInAction(() => resolveFight(this.run, WEEK, data.fight!)));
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

  /** The slot the corner shows as the scene starts: the one under way or last played; Sunday before any; Saturday's. */
  private chipNow(): string {
    const { run } = this;
    if (run.phase === 'sunday') return T.sunday;
    if (run.phase === 'saturday' || (isOver(run) && nextSlot(run) >= WEEK.tuning.schedule.slots)) {
      return slotName(WEEK.tuning.schedule.slots + (run.rested && run.pending ? 1 : 0));
    }
    return nextSlot(run) > 0 ? slotName(nextSlot(run) - 1) : T.sunday;
  }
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

  /**
   * The Stances tab: picks up a slot, or (`slot` null) a whole stance. The
   * same again puts it back down; another slot of its stance, or another
   * stance, swaps the two (an equipped stance for one that isn't, too).
   */
  hold(stance: number, slot: number | null): void {
    const { held } = this.store;
    const again = held?.stance === stance && held.slot === slot;
    this.sound.play(again ? 'menu-exit' : 'choice-select');
    const swapped = !!held && !again && runInAction(() => {
      if (held.slot === null || slot === null) return held.slot === slot && swapStances(this.run, held.stance, stance);
      return held.stance === stance && swapSlots(this.run, stance, held.slot, slot);
    });
    if (!swapped) {
      this.store.setHeld(again ? null : { stance, slot });
      return;
    }
    this.store.setHeld(null);
    this.session.save();
    this.sync();
  }

  /** The corner's calendar: opens the schedule to look at (it's open by itself while picking a session). */
  toggleCalendar(): void {
    if (this.store.screen === 'pick' || this.store.shifting) return;
    this.sound.play(this.store.calendarOpen ? 'menu-exit' : 'choice-select');
    this.store.setCalendarOpen(!this.store.calendarOpen);
  }

  /** Picks a session on the schedule (tap again to unpick); Join joins it. */
  pickSession(session: string): void {
    if (this.store.screen !== 'pick') return;
    if (!choices(this.run).some((c) => c.id === session)) return;
    const again = this.store.picked === session;
    this.sound.play(again ? 'menu-exit' : 'choice-hover');
    this.store.setPicked(again ? null : session);
    this.sync();
  }

  /** On to the slot that's next: every slot waits for this, but the first of a session just joined. */
  goOn(): void {
    if (this.store.screen !== 'pick' || !this.store.view?.calendar.canGo) return;
    this.sound.play('window-advance');
    this.going = true;
    void this.settle();
  }

  /** Joins the picked session, and plays its next slot; the rest play in order, each once the player goes on. */
  join(): void {
    const session = this.store.picked;
    if (this.store.screen !== 'pick' || !session) return;
    if (!runInAction(() => join(this.run, session))) return;
    this.sound.play('window-advance');
    this.store.setPicked(null);
    this.session.save();
    this.going = true;
    void this.settle();
  }

  /** Takes one of the named stances on offer. */
  pickStance(id: string): void {
    if (this.store.screen !== 'stance' || !runInAction(() => pickStance(this.run, WEEK, id))) return;
    this.sound.play('vow-made');
    this.session.save();
    void this.settle();
  }

  /** Takes one of the spoils; a technique opens its offer as cards instead. */
  claim(index: number): void {
    if (this.store.screen !== 'reward' || this.run.pending?.kind !== 'reward') return;
    const item = this.run.pending.items[index];
    if (!item) return;
    if (item.kind === 'technique') {
      this.sound.play('choice-select');
      this.store.setRewardIndex(index);
      this.store.setCards({ ids: item.offer, mode: 'reward' });
      this.store.setScreen('cards');
      this.sync();
      return;
    }
    const events = runInAction(() => claimReward(this.run, WEEK, index));
    if (events.length === 0) return;
    this.afterClaim(events);
  }

  /** A card picked: from the spoils, or answering the cards an event or a gift put up. */
  pickCard(id: string): void {
    const { cards } = this.store;
    if (!cards) return;
    if (cards.mode === 'reward') {
      const index = this.store.rewardIndex;
      if (this.store.screen !== 'cards' || index === null) return;
      void this.askSlot('place', 'back', id).then((at) => {
        if (!at) return;
        const events = runInAction(() => claimReward(this.run, WEEK, index, id, at));
        if (events.length === 0) return;
        this.store.setCards(null);
        this.store.setRewardIndex(null);
        this.afterClaim(events);
      });
      return;
    }
    this.sound.play(cards.mode === 'given' ? 'choice-select' : 'vow-made');
    this.closeCards(id);
  }

  /** Back from the spoils' cards (the offer still there), or skipping an event's offer. */
  backFromCards(): void {
    const { cards } = this.store;
    if (!cards || cards.mode === 'given') return;
    this.sound.play('menu-exit');
    if (cards.mode === 'offer') {
      this.closeCards(null);
      return;
    }
    if (this.store.screen !== 'cards') return;
    this.store.setCards(null);
    this.store.setRewardIndex(null);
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

  /** A reward taken: shown on the HUD; once the spoils are empty, on with the week. */
  private afterClaim(events: WeekEvent[]): void {
    this.present(events);
    if (this.run.pending?.kind === 'reward') this.store.setScreen('reward');
    else void this.settle();
  }

  buy(index: number): void {
    if (this.store.screen !== 'shop' || this.store.prompt || this.run.pending?.kind !== 'shop') return;
    const item = this.run.pending.stock[index];
    const pay = (at?: LoadoutSlot) => {
      const events = runInAction(() => buy(this.run, WEEK, index, at));
      if (events.length === 0) return;
      this.sound.play('choice-select');
      this.present(events);
    };
    if (item?.kind !== 'technique') {
      pay();
      return;
    }
    // a technique is bought for the slot it goes in
    this.sound.play('choice-select');
    void this.askSlot('place', 'back', item.id).then((at) => at && pay(at));
  }

  /** One thing at the infirmary: heal, or treat or upgrade what's in a slot. */
  visitInfirmary(what: 'heal' | 'treat' | 'upgrade'): void {
    if (this.store.screen !== 'infirmary' || this.store.prompt) return;
    const done = (events: WeekEvent[]) => {
      this.present(events);
      void this.settle();
    };
    if (what === 'heal') {
      this.sound.play('choice-select');
      done(runInAction(() => atInfirmary(this.run, WEEK, 'heal')));
      return;
    }
    this.sound.play('choice-select');
    void this.askSlot(what, 'back').then((at) => at && done(runInAction(() => atInfirmary(this.run, WEEK, { op: what, at }))));
  }

  /** A slot asked for: picks one it can be (`confirmSlot` takes it). */
  pickSlot(at: LoadoutSlot): void {
    if (!this.store.prompt) return;
    this.sound.play('choice-hover');
    this.store.pickSlot(at);
    this.sync();
  }

  /** Takes the slot picked. */
  confirmSlot(): void {
    const picked = this.store.prompt?.picked;
    if (!picked) return;
    this.sound.play('vow-made');
    this.closeSlots(picked);
  }

  /** Backs out of picking a slot, where that's allowed. */
  cancelSlot(): void {
    if (!this.store.prompt?.cancel) return;
    this.sound.play('menu-exit');
    this.closeSlots(null);
  }

  leaveShop(): void {
    if (this.store.screen !== 'shop' || this.store.prompt) return;
    this.sound.play('menu-exit');
    runInAction(() => leaveShop(this.run, WEEK));
    this.session.save();
    void this.settle();
  }

  /** Drinks a potion, from its tooltip on the HUD, on the player's move. */
  drink(index: number): void {
    if (!this.store.canPick) return;
    const events = runInAction(() => drink(this.run, WEEK, index));
    this.sound.play('heal');
    this.present(events);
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
        if (step === 'stance' || step === 'reward' || step === 'shop' || step === 'infirmary') {
          this.store.setScreen(step);
          break;
        }
        // between slots the schedule comes up, to pick a session or to go on to what's next
        if (step === 'pick' || (!this.going && (step === 'enter' || step === 'rest' || step === 'duel'))) {
          this.toSchedule();
          this.store.setCalendarOpen(false);
          this.store.setScreen('pick');
          break;
        }
        if (step === 'fight') {
          await this.faceFight();
          break;
        }
        this.going = false;
        if (step === 'story') await this.playPending();
        else if (step === 'enter') await this.enterSlot();
        else if (step === 'rest') {
          await this.shift(slotName(WEEK.tuning.schedule.slots), () => this.player.showPlace(WEEK_PLACES.infirmary));
          await this.playStory(NEWS, { knot: 'saturday' });
          runInAction(() => restSaturday(this.run));
          this.session.save();
        } else if (step === 'duel') {
          runInAction(() => startDuel(this.run, WEEK));
          this.session.save();
          await this.shift(slotName(WEEK.tuning.schedule.slots + 1), () => this.player.showPlace(WEEK_PLACES.duel));
        }
      }
    } finally {
      this.settling = false;
      if (this.store.screen === 'busy' && !this.exit.leaving) this.store.setScreen(isOver(this.run) ? 'over' : 'pick');
      this.sync();
    }
  }

  /**
   * On to another slot, Persona-style: the stage and every bit of UI but the
   * corner's calendar fade out, the calendar turns to `label`, then `setStage`
   * sets the next slot's stage and it fades in. Nothing happens if the
   * calendar already shows it.
   */
  private async shift(label: string, setStage: () => void): Promise<void> {
    if (label === this.store.chip) {
      setStage();
      return;
    }
    this.store.setCalendarOpen(false);
    this.store.setShifting(true);
    await this.player.fade('out', SHIFT.fade);
    this.store.setChip(label);
    this.sound.play('new-day');
    setStage();
    await this.delay(SHIFT.hold);
    this.store.setShifting(false);
    await this.player.fade('in', SHIFT.fade);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  /**
   * The stage behind the schedule: the duel master before the week's first
   * slot, then wherever the player last was, with nobody on it.
   */
  private toSchedule(): void {
    const last = this.run.played[this.run.played.length - 1];
    this.player.reset();
    this.player.store.setPortrait(last || !WEEK.tuning.intro ? null : { character: WEEK.masters[this.run.master]?.character ?? this.run.master });
    this.player.showPlace(this.run.rested ? WEEK_PLACES.infirmary : last ? WEEK_PLACES[last.activity] : WEEK_PLACES.schedule);
    this.song.resume();
  }

  /** The waiting story: Sunday's reveal (about the opponent), or an event. What ink does shows as it happens. */
  private async playPending(): Promise<void> {
    const { pending } = this.run;
    if (pending?.kind !== 'story') return;
    this.event = { rolls: 0 };
    // an event's own still, once there's art for it: `week-event-parcels` shows `stills/event-parcels`
    const still = pending.story.replace(/^week-/, '');
    if (IMAGES[`stills/${still}`]) this.player.store.setStill(still);
    await this.playStory(pending.story, { them: this.run.opponent });
    runInAction(() => finishStory(this.run, WEEK, this.event.fight));
    this.player.reset();
    this.session.save();
  }

  /** The joined session's next slot: the calendar turns, its place, and what it holds. */
  private async enterSlot(): Promise<void> {
    const slot = nextSlot(this.run);
    const events = runInAction(() => enter(this.run, WEEK));
    this.session.save();
    const played = this.run.played[slot];
    if (!played) return;
    const { activity } = played;
    await this.shift(slotName(slot), () => {
      this.player.reset();
      this.player.store.setPortrait(null);
      this.player.showPlace(WEEK_PLACES[activity]);
    });
    if (activity === 'infirmary' || activity === 'treasure') await this.playStory(NEWS, { knot: activity });
    // an event slot with every event already played: say so, and rest
    else if (activity === 'event' && this.run.pending?.kind !== 'story') await this.playStory(NEWS, { knot: 'no_events' });
    this.present(events);
  }

  /** A fight waiting: who it is on the stage, a line, then into Battle, which comes back here. */
  private async faceFight(): Promise<void> {
    const fight = this.run.pending;
    if (fight?.kind !== 'fight' || this.exit.leaving) return;
    const who = fight.dressAs ?? ENEMIES[fight.enemy]?.character ?? fight.enemy;
    this.player.showPlace(WEEK_PLACES[fight.stakes]);
    this.player.store.setPortrait({ character: who });
    // an event has already said who it is
    if (!fight.event) await this.playStory(NEWS, { knot: fight.stakes, them: who });
    this.sound.play('battle-start');
    const equipped = this.run.equipped.map((i) => this.run.stances[i]);
    const data: BattleData = {
      enemy: fight.enemy,
      dressAs: fight.dressAs ?? undefined,
      hp: this.run.hp,
      maxHp: this.run.maxHp,
      rounds: fight.rounds,
      stances: equipped.map(({ slots }) => [...slots]),
      named: equipped.map(({ named }) => named),
      injuries: equipped.map(({ injuries }) => [...injuries]),
      place: WEEK_PLACES[fight.stakes],
      returnTo: 'Week',
      // the run's HUD stays on screen through the fight
      hud: this.store.view?.bag,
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

  // #region Showing what happened

  /** Technique cards over the stage; resolves with the one picked (null: skipped, or a given one taken). */
  private showCards(cards: CardPrompt): Promise<string | null> {
    this.answerCards?.(null);
    this.store.setCards(cards);
    this.sync();
    return new Promise((resolve) => {
      this.answerCards = resolve;
    });
  }

  private closeCards(id: string | null): void {
    const answer = this.answerCards;
    this.answerCards = null;
    this.store.setCards(null);
    this.sync();
    answer?.(id);
  }

  /**
   * Asks the player for a slot (`SlotOp` says which can be picked), over
   * everything else; resolves with the one confirmed, or null if they backed
   * out, or there was none to pick.
   */
  private askSlot(op: SlotOp, cancel: 'skip' | 'back' | null, id?: string): Promise<LoadoutSlot | null> {
    this.answerSlot?.(null);
    if (slotsFor(this.run, WEEK, op).length === 0) return Promise.resolve(null);
    this.store.setPrompt({ op, id, picked: null, cancel });
    this.sync();
    return new Promise((resolve) => {
      this.answerSlot = resolve;
    });
  }

  private closeSlots(at: LoadoutSlot | null): void {
    const answer = this.answerSlot;
    this.answerSlot = null;
    this.store.setPrompt(null);
    this.sync();
    answer?.(at);
  }

  /** What an event did to the player's slots (an action transformed or upgraded, an injury): each shown as its card, taken with a tap. */
  private async revealCards(events: WeekEvent[]): Promise<void> {
    for (const event of events) {
      if (event.kind === 'got' && (event.what === 'technique' || event.what === 'injury')) {
        this.sound.play(event.what === 'injury' ? 'debuff' : 'vow-made');
        await this.showCards({ ids: [event.id], mode: 'given' });
      }
    }
  }

  /**
   * Saves, and shows what happened in the game's UI, never in words: gold
   * pulses on the HUD, relics and potions pop in, healing glows, a hurt
   * shakes the HP bar and the stage like a blow in a fight.
   */
  private present(events: WeekEvent[]): void {
    this.session.save();
    this.sync();
    const fresh = new Set<string>();
    for (const event of events) {
      switch (event.kind) {
        case 'gold':
          this.store.pulseGold();
          // there's no gold sound of its own: the reward one
          if (event.amount > 0) this.sound.play('vow-made');
          break;
        case 'heal':
        case 'maxHp':
          if (event.amount < 0) {
            this.hurt(-event.amount);
            break;
          }
          this.store.flashHp('heal');
          this.popup(`+${event.amount}`, 'heal');
          this.sound.play('heal');
          break;
        case 'hurt':
          this.hurt(event.amount);
          break;
        case 'got':
          if (event.what === 'relic') fresh.add(`relic:${event.id}`);
          if (event.what === 'potion') fresh.add(`potion:${this.run.potions.lastIndexOf(event.id)}:${event.id}`);
          break;
      }
    }
    if (fresh.size > 0) {
      this.sound.play('magic');
      this.store.setFresh(fresh);
      this.time.delayedCall(FRESH_MS, () => {
        if (this.store.fresh === fresh) this.store.setFresh(new Set());
      });
    }
  }

  /** A hurt outside a fight, shown as one in a fight: the HP bar shakes red, the stage flashes and shakes, the damage floats up. */
  private hurt(amount: number): void {
    this.store.flashHp('hurt');
    this.popup(`-${amount}`, 'hurt');
    this.sound.play('debuff');
    this.fx.play('player-hurt');
    if (!this.session.settings.reducedMotion) this.cameras.main.shake(250, 0.008);
  }

  private popup(text: string, kind: 'hurt' | 'heal'): void {
    const id = this.nextPopup++;
    this.store.addPopup({ id, text, kind });
    this.time.delayedCall(POPUP_MS, () => this.store.removePopup(id));
  }

  /** Copies how the run looks to the store, for the views. */
  private sync(): void {
    this.store.setView(weekView(this.run, WEEK, { picked: this.store.picked, cards: this.store.cards?.ids, prompt: this.store.prompt, icons: DEFAULT_ICONS, name: this.name }));
  }

  /**
   * What a week's ink reads and does: the run's HP, gold and build. Each
   * change shows in the game's UI and holds the story a moment (a technique
   * to pick, until it's picked), so the line after it comes once it's seen.
   */
  private get ink(): WeekInk {
    const act = (change: () => WeekEvent[]) => {
      const events = runInAction(change);
      this.session.save();
      if (events.length === 0) return;
      this.player.hold(async () => {
        this.present(events);
        await this.delay(events.some((e) => e.kind === 'hurt') ? HOLD_MS.hurt : HOLD_MS.other);
        await this.revealCards(events);
      });
    };
    /** Holds the story until the player picks a slot, then does something to it. */
    const change = (op: Exclude<SlotOp, 'place' | 'copy'>) => this.player.hold(async () => {
      const at = await this.askSlot(op, null);
      if (!at) return;
      const events = runInAction(() => changeSlot(this.run, WEEK, op, at));
      this.present(events);
      // an upgrade was shown as it was picked
      if (op === 'transform') await this.revealCards(events);
    });
    const place = async (id: string) => {
      const at = await this.askSlot('place', 'skip', id);
      if (at) this.present(runInAction(() => placeAction(this.run, WEEK, id, at)));
    };
    return {
      hp: () => this.run.hp,
      maxHp: () => this.run.maxHp,
      gold: () => this.run.gold,
      addHp: (amount) => act(() => addHp(this.run, amount)),
      addMaxHp: (amount) => act(() => addMaxHp(this.run, amount)),
      addGold: (amount) => act(() => addRunGold(this.run, amount)),
      potions: () => this.run.potions.length,
      losePotion: () => act(() => losePotion(this.run)),
      addTechnique: (id) => {
        const given = givenTechnique(this.run, WEEK, id);
        if (given) this.player.hold(() => place(given));
      },
      addRelic: (id) => act(() => addRelic(this.run, WEEK, id)),
      addPotion: (id) => act(() => addPotion(this.run, WEEK, id)),
      pickTechnique: () => {
        const offer = techniqueOffer(this.run, WEEK);
        if (offer.length === 0) return;
        this.player.hold(async () => {
          const id = await this.showCards({ ids: offer, mode: 'offer' });
          if (id) await place(id);
        });
      },
      can: (op) => slotsFor(this.run, WEEK, op).length > 0,
      change,
      copySlot: () => this.player.hold(async () => {
        const from = await this.askSlot('copy', null);
        const id = from && this.run.stances[from.stance].slots[from.slot];
        if (id) await place(id);
      }),
      upgradeRandom: (count) => act(() => upgradeRandom(this.run, WEEK, count)),
      injure: (id) => act(() => injure(this.run, WEEK, id)),
      treatAll: () => act(() => treatAll(this.run, WEEK)),
      startFight: (fight) => {
        this.event.fight = fight;
      },
      roll: (low, high) => inkRoll(this.run, low, high, this.event.rolls++),
    };
  }
  // #endregion
}
