import * as Phaser from 'phaser';
import type { Story } from 'inkjs/engine/Story';
import { compareStructural, reaction } from 'mobx';
import { createStory } from '../../assets/ink';
import { SFX } from '../../assets/manifest';
import { VOICES } from '../../data/characters';
import type { FxSystem } from '../../fx/FxSystem';
import { addCrt, removeCrt, type CrtFilter } from '../../fx/crt';
import { addImpact, type ImpactFilter } from '../../fx/impact';
import { ImpactState } from '../../fx/impactMotion';
import { IMPACT } from '../../data/battleLook';
import type { FxHandle } from '../../fx/FxHandle';
import type { FxTarget } from '../../fx/types';
import { CHARACTER_PARTS, parseSpeaker, parseTag, PLAYER_SPEAKER, type Speaker, type StageCommand, type Transition } from '../../model/storyTags';
import type GameSession from '../../plugins/GameSession';
import { STAGE_COLOR, type Stage } from '../../stage/Stage';
import { parseMarkup, plainText } from '../ui/markup';
import { bindGameFunctions, type WeekInk } from './inkBindings';
import { PLACES, type PlaceLook } from '../../data/places';
import { CARD_MS, type Card, Choice, Line, StoryStore } from './storyStore';
import { TAG_ASSETS } from './tagAssets';
import { resolveVoice, Voicebox } from './Voicebox';

/** A scene a story can play in: it has FX and the game session. */
export type StoryHost = Phaser.Scene & { fx: FxSystem; session: GameSession };

/** How long a closed iris is drawn before the camera comes back behind it, so the stage never shows through. */
const IRIS_SETTLE_MS = 50;

/** How long `#ambience` loops take to fade in and out. */
const AMBIENCE_FADE_MS = 1000;
/** How long the lights take to go back to `flat` after a story, in `reset`. */
const RESET_FADE_MS = 500;
/** What a transition card plays as it comes up. */
const CARD_SOUND = 'new-day';

/**
 * Typewriter speed: time per letter, plus a pause after punctuation that ends
 * a phrase, at normal text speed. The `textSpeed` setting divides both.
 */
export const LETTER_MS = 30;
const PUNCTUATION_PAUSE_MS: Record<string, number> = {
  '.': 250, '!': 250, '?': 250, '…': 250,
  ',': 120, ';': 120, ':': 120,
};

/** Delay before the next letter, once `revealed` letters show. Pauses only at the end of a run like `...`. */
const letterDelay = (text: string, revealed: number, speed: number): number => {
  const last = text[revealed - 1];
  const next = text[revealed];
  const endsRun = next === undefined || /\s/.test(next);
  return (LETTER_MS + (endsRun ? PUNCTUATION_PAUSE_MS[last] ?? 0 : 0)) / speed;
};

/** Parses a line's markup, warning about mistakes like an unclosed tag. */
export const toLine = (text: string): Line => {
  const { nodes, problems } = parseMarkup(text);
  problems.forEach((problem) => console.warn(`[story] ${problem} in: ${text}`));
  return { text, nodes };
};

/**
 * One thing the player does, read from ink in script order. Stage directions
 * (tags, parsed by `model/storyTags.ts`) run straight away; the rest block until
 * the player advances or picks a choice, so they always come last in a batch.
 */
type Command =
  | StageCommand
  | { kind: 'line'; text: string; speaker: Speaker; voice?: string }
  | { kind: 'choices'; choices: Choice[] }
  | { kind: 'end' };

/** Commands from `#wait` on, held until the wait is over. */
type Waiting = { timer: Phaser.Time.TimerEvent; rest: Command[] };

/**
 * Plays ink stories on a scene's stage and message box: lines typed out with
 * voices, choices, and tags (pictures, sounds, FX, lighting). Any scene with
 * a `Stage` can use one: Dialogue plays a single story; the duel week and
 * Battle play theirs between steps.
 *
 * `play` resolves when the story ends. Music and ambience stop then; the
 * stage and FX are left as the story left them until `reset`.
 */
export class StoryPlayer {
  readonly store: StoryStore;

  private story?: Story;
  private onEnd?: () => void;
  private music?: Phaser.Sound.BaseSound;
  /** Loops started by `#ambience`, by sound key. */
  private ambience = new Map<string, Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound>();
  private typingTimer?: Phaser.Time.TimerEvent;
  /** FX started by `#fx`, by ID, so `#fx <id> stop` can find them. */
  private runningFx = new Map<string, FxHandle[]>();
  /** A `#wait` in progress, and what runs after it. */
  private waiting?: Waiting;
  /** The stage is faded to black (`#fade out`, or `fade('out')`). */
  private dark = false;
  /** The FX and ambience the last `#place` started, so the next one can stop them. */
  private place?: { fx: string[]; ambience: string[] };
  /** A `#card` is up: it holds the story, and taps do nothing. */
  private holding = false;
  private nextCard = 0;
  /** The impact frame (`#impact`), made the first time one is used. */
  private impact?: ImpactFilter | null;
  private readonly impactState = new ImpactState();

  /** The time of the song this story plays itself to, in ms, if it does (`PlayOptions.clock`). */
  private clock?: () => number;

  /** Blips in the voice of the line being typed. */
  private voicebox: Voicebox;

  /**
   * Called when a story starts a song with `#music`, so a screen with its own
   * music (the week) can pause it until the story ends.
   */
  onSong?: (song: string) => void;

  /** The duel week's ink functions, set by the Week scene. */
  week?: WeekInk;

  constructor(private scene: StoryHost, readonly stage: Stage, store = new StoryStore()) {
    this.store = store;
    this.voicebox = new Voicebox(scene);
    this.warnMissingVoiceSounds();
    const stops = [...this.syncStage(), this.syncCrt()];
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stops.forEach((stop) => stop());
      this.typingTimer?.remove();
      this.waiting?.timer.remove();
      this.stopMusic();
      this.stopAmbience(undefined, true);
      this.voicebox.destroy();
    });
  }

  /** Puts the CRT filter on the stage's camera while the `crt` setting is on, following changes to it. */
  private syncCrt(): () => void {
    let filter: CrtFilter | undefined;
    return reaction(
      () => this.scene.session.settings.crt,
      (on) => {
        if (on && !filter) filter = addCrt(this.scene);
        if (!on && filter) {
          removeCrt(filter);
          filter = undefined;
        }
      },
      { fireImmediately: true },
    );
  }

  get playing(): boolean {
    return this.store.playing;
  }

  /**
   * Plays a story from the top. Resolves when it ends. `music` starts a song
   * before the story's first line, as if it began with `#music`; the story's
   * own `#music` replaces it.
   */
  play(storyKey: string, { music, them, knot, clock }: PlayOptions = {}): Promise<void> {
    this.clock = clock;
    this.story = createStory(this.scene.cache, storyKey);
    bindGameFunctions(this.story, this.scene.session.state, { week: this.week });
    if (them !== undefined) this.story.variablesState['them'] = them;
    if (knot) this.story.ChoosePathString(knot);
    this.store.clearText();
    this.store.setPlaying(true, clock !== undefined);
    if (music) this.playSong(music);
    return new Promise((resolve) => {
      this.onEnd = resolve;
      this.continueStory();
    });
  }

  /**
   * Puts things back after a story, for screens that carry on afterwards:
   * stops its FX and sounds, fades the lights back to `flat`, clears the
   * foreground, the still and the text, and looks at the whole stage again. The background and character are the caller's.
   */
  reset(): void {
    this.finishTyping();
    this.cancelWait();
    this.place = undefined;
    this.stopFx();
    this.stopMusic();
    this.stopAmbience();
    this.scene.fx.setMood('flat', { fade: RESET_FADE_MS });
    this.store.setForeground(null);
    this.store.setStill(null);
    this.stage.setShot();
    this.stage.setEyes('blink');
    this.stage.setGlow(0);
    this.store.setIris(null);
    this.store.clearText();
  }

  /**
   * Ends the story now, without its ending (no autosave, its sounds left
   * playing): for a screen that moves on mid-story, like the campus map
   * moving to another place while one is asking "Go here?". `play` resolves.
   */
  stop(): void {
    if (!this.store.playing) return;
    this.finishTyping();
    this.cancelWait();
    this.store.clearText();
    this.store.setPlaying(false);
    const onEnd = this.onEnd;
    this.onEnd = undefined;
    onEnd?.();
  }

  /**
   * Shows a transition card over the whole screen, like `#card`: it plays
   * the card sound, fades in, holds and fades out (`CardView`), and resolves
   * after `CARD_MS`.
   */
  async showCard(card: Omit<Card, 'id'>): Promise<void> {
    const shown = { ...card, id: this.nextCard++ };
    this.store.setCard(shown);
    this.playSound(CARD_SOUND);
    await this.delay(CARD_MS);
    if (this.store.card?.id === shown.id) this.store.setCard(null);
  }

  /** Whether the stage is faded to black. */
  get isDark(): boolean {
    return this.dark;
  }

  /**
   * Takes the stage to black or back from it with a transition, like
   * `#transition`. `fade` fades the camera; `iris` draws a closing or opening
   * circle over the stage (`StageView`) and snaps the camera at its black
   * end, so the camera's fade stays the one record of whether the stage is
   * dark. Resolves when it's done; does nothing if it's already that way.
   */
  async transition(transition: Transition, direction: 'in' | 'out', ms: number): Promise<void> {
    if (transition === 'fade') return this.fade(direction, ms);
    if ((direction === 'out') === this.dark) return;
    const iris = { direction, ms, id: this.nextIris++ };
    this.store.setIris(iris);
    if (direction === 'out') {
      await this.delay(ms);
      await this.fade('out', 0);
    } else {
      // the closed iris is drawn first, so the camera can come back behind it
      await this.delay(IRIS_SETTLE_MS);
      await this.fade('in', 0);
      await this.delay(ms);
    }
    if (this.store.iris?.id === iris.id) this.store.setIris(null);
  }

  private nextIris = 0;

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  /**
   * Fades the whole stage (the main camera) to black, or back from it, like
   * `#fade`. Resolves when it's done; does nothing if it's already that way.
   */
  fade(direction: 'in' | 'out', ms: number): Promise<void> {
    if ((direction === 'out') === this.dark) return Promise.resolve();
    this.dark = direction === 'out';
    const camera = this.scene.cameras.main;
    // Phaser's fade can't take 0 ms
    const duration = Math.max(1, ms);
    const { r, g, b } = STAGE_COLOR;
    if (direction === 'out') camera.fadeOut(duration, r, g, b);
    else camera.fadeIn(duration, r, g, b);
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // #region Player input
  advance(): void {
    const { store } = this;
    if (!store.playing || store.choices || this.holding || this.clock) return;

    // a tap during a #wait ends it
    if (this.waiting) {
      this.endWait();
      return;
    }

    // a tap while a line is typing finishes the line; the next tap continues
    if (store.typing) {
      this.finishTyping();
      return;
    }

    this.playSound('window-advance');
    this.continueStory();
  }

  selectChoice(choice: Choice): void {
    if (!this.story || !this.store.playing) return;
    this.playSound('choice-select');
    this.store.setMessage(null);
    // gone at once, so nothing else can be picked while a hold plays out
    this.store.setChoices(null);
    this.story.ChooseChoiceIndex(choice.index);
    this.continueStory();
  }
  // #endregion

  /** The store says what's on stage; the stage draws it. Returns the reactions' disposers. */
  private syncStage(): (() => void)[] {
    const { store, stage } = this;
    return [
      reaction(() => store.background, (bg) => stage.setBackground(bg), { fireImmediately: true }),
      // the same character and emotion again doesn't re-enter (or fade in again)
      reaction(() => store.portrait, (portrait) => stage.setPortrait(portrait), { fireImmediately: true, equals: compareStructural }),
      reaction(
        () => [store.foreground, store.foregroundBacklit] as const,
        ([foreground, backlit]) => stage.setForeground(foreground, { backlit }),
        { fireImmediately: true, equals: compareStructural },
      ),
      reaction(() => store.still, (still) => stage.setStill(still, store.stillCut ? 0 : undefined), { fireImmediately: true }),
    ];
  }

  /**
   * Holds the story until `task` is done: for what ink's functions show in
   * the game's own UI (a hurt, a card to pick) before the next line. Called
   * while ink runs (an external function); tasks run in order, once the
   * commands so far have been read, and taps don't skip them.
   */
  hold(task: () => Promise<void>): void {
    this.holds.push(task);
  }

  private holds: (() => Promise<void>)[] = [];

  /** Reads ink up to the next blocking moment, then runs what it found, after anything held. */
  private continueStory(): void {
    const commands = this.collectCommands();
    if (this.holds.length === 0) {
      this.runCommands(commands);
      return;
    }
    const tasks = this.holds;
    this.holds = [];
    this.holding = true;
    void (async () => {
      for (const task of tasks) await task();
      this.holding = false;
      if (this.store.playing) this.runCommands(commands);
    })();
  }

  /** Runs commands in order; a `#wait` holds the rest until it's over. */
  private runCommands(commands: Command[]): void {
    for (let i = 0; i < commands.length; i++) {
      const command = commands[i];
      if (command.kind === 'wait') {
        const timer = this.scene.time.delayedCall(command.ms, () => this.endWait());
        this.waiting = { timer, rest: commands.slice(i + 1) };
        return;
      }
      if (command.kind === 'at') {
        const { clock } = this;
        if (!clock || clock() >= command.ms) continue;
        const timer = this.scene.time.addEvent({ delay: 1, loop: true, callback: () => {
          if (clock() >= command.ms) this.endWait();
        } });
        this.waiting = { timer, rest: commands.slice(i + 1) };
        return;
      }
      if (command.kind === 'card') {
        // a card holds the story, and taps don't skip it
        const rest = commands.slice(i + 1);
        this.holding = true;
        void this.showCard({ text: command.text }).then(() => {
          this.holding = false;
          this.runCommands(rest);
        });
        return;
      }
      this.runCommand(command);
      // a story that plays itself goes straight on to what it holds for next
      if (command.kind === 'line' && this.clock) this.continueStory();
    }
  }

  /** Ends a `#wait` early or on time, and runs what was held. */
  private endWait(): void {
    const rest = this.waiting?.rest ?? [];
    this.cancelWait();
    this.runCommands(rest);
  }

  /** Drops a `#wait` and what it held (leaving the story). */
  private cancelWait(): void {
    this.waiting?.timer.remove();
    this.waiting = undefined;
  }

  /**
   * Reads ink until the next line, choices or the end, keeping every tag on
   * the way as a command. The blocking command is always last.
   */
  private collectCommands(): Command[] {
    const story = this.story!;
    const commands: Command[] = [];
    // #voice applies to the next line of text, even from a tag-only line above it
    let voice: string | undefined;

    while (story.canContinue) {
      const text = story.Continue()?.trim() ?? '';
      for (const tag of story.currentTags ?? []) {
        const result = parseTag(tag, TAG_ASSETS);
        if ('problem' in result) console.warn(`[story] ${result.problem}`);
        else if ('command' in result) commands.push(result.command);
        else voice = result.voice;
      }

      if (!text) continue;

      commands.push({ kind: 'line', ...parseSpeaker(text, TAG_ASSETS), voice });
      return commands;
    }

    const choices = story.currentChoices.map(({ index, text }) => ({ index, nodes: toLine(text).nodes }));
    commands.push(choices.length > 0 ? { kind: 'choices', choices } : { kind: 'end' });
    return commands;
  }

  private runCommand(command: Command): void {
    const { store } = this;

    switch (command.kind) {
      case 'bg':
        store.setBackground(command.background);
        break;
      case 'enter': {
        // `#enter them`: whoever the story is about (`PlayOptions.them`)
        const portrait = command.portrait?.character === 'them'
          ? (this.story?.variablesState['them'] ? { ...command.portrait, character: String(this.story.variablesState['them']) } : null)
          : command.portrait;
        store.setPortrait(portrait);
        break;
      }
      case 'breath':
        this.stage.setBreath(command.breath);
        break;
      case 'foreground':
        store.setForeground(command.foreground, command.backlit);
        break;
      case 'still':
        store.setStill(command.still, command.cut);
        break;
      case 'camera':
        this.stage.setShot({ zoom: command.zoom, x: command.at[0], y: command.at[1] }, command.ms);
        break;
      case 'impact':
        this.showImpact();
        break;
      case 'eyes':
        this.stage.setEyes(command.eyes);
        break;
      case 'glow':
        this.stage.setGlow(command.on ? 1 : 0);
        break;
      case 'clear':
        this.finishTyping();
        store.clearText();
        break;
      case 'fx':
        this.playFx(command);
        break;
      case 'fxStop':
        this.stopFx(command.id, command.now);
        break;
      case 'light':
        this.scene.fx.setMood(command.mood, { fade: command.fade });
        break;
      case 'music':
        if (command.song) this.playSong(command.song);
        else this.stopMusic();
        break;
      case 'ambience':
        this.playAmbience(command.sound, command.volume);
        break;
      case 'ambienceStop':
        this.stopAmbience(command.sound);
        break;
      case 'sfx':
        this.scene.sound.play(command.sound, { volume: command.volume ?? 1 });
        break;
      case 'fade':
        void this.transition(command.transition, command.direction, command.ms);
        break;
      case 'wait':
      case 'at':
      case 'card':
        // handled by runCommands
        break;
      case 'place':
        this.showPlace(command.location);
        break;
      case 'line': {
        const line = toLine(command.text);
        store.setMessage({ ...line, speaker: command.speaker });
        // characters speak in their own voice; the player and narration in the player's
        const speaker = command.speaker === PLAYER_SPEAKER ? null : command.speaker;
        this.startTyping(line, resolveVoice(command.voice ?? speaker ?? 'player'), speaker);
        break;
      }
      case 'choices':
        store.setChoices(command.choices);
        break;
      case 'end': {
        // the end of a story is an autosave checkpoint
        this.stopMusic();
        this.stopAmbience();
        this.scene.session.save();
        store.setPlaying(false);
        const onEnd = this.onEnd;
        this.onEnd = undefined;
        onEnd?.();
        break;
      }
    }
  }

  private playFx({ id, duration, at }: StageCommand & { kind: 'fx' }): void {
    let target: FxTarget | undefined;
    if (at && 'stage' in at) {
      // fractions of the part in view, above the message box
      const [x, y] = at.stage;
      target = { stage: [x, (y * this.stage.viewHeight) / this.stage.height] };
    } else if (at) {
      const follow = this.stage.characterImage(at.character);
      // a point on the portrait, e.g. its chest, as fractions of the image (x across, y down)
      if (follow) target = { follow, point: [0.5, CHARACTER_PARTS[at.part]] };
      else console.warn(`[story] #fx ${id} at ${at.character}: ${at.character} isn't on stage; playing in the middle`);
    }
    const handle = this.scene.fx.play(id, { duration, at: target });
    const handles = (this.runningFx.get(id) ?? []).filter((h) => !h.isFinished);
    this.runningFx.set(id, [...handles, handle]);
  }

  /**
   * Sets the stage for a place, like `#place`: its background, foreground,
   * mood (at once: places are set in the black) and light FX, and its
   * ambience. The last place's FX and ambience stop first. A place in `data/places.ts`.
   */
  showPlace(id: string): void {
    const place = placeLook(id);
    if (!place) return;
    this.place?.fx.forEach((fx) => this.stopFx(fx));
    this.place?.ambience.forEach((sound) => this.stopAmbience(sound));
    this.store.setBackground(place.background);
    this.store.setForeground(place.foreground ?? null, false);
    this.scene.fx.setMood(place.mood ?? 'flat', { fade: 0 });
    const fx = place.fx ?? [];
    fx.forEach((fxId) => this.playFx({ kind: 'fx', id: fxId, duration: 'infinite' }));
    const ambience = place.ambience ?? [];
    ambience.forEach(({ sound, volume }) => this.playAmbience(sound, volume));
    this.place = { fx, ambience: ambience.map(({ sound }) => sound) };
  }

  /** An impact frame from the middle of the part in view, as on a fight's biggest blows (`IMPACT`). A full-screen flash: none with reduced motion. */
  private showImpact(): void {
    const { scene, stage } = this;
    if (scene.fx.reducedMotion) return;
    if (this.impact === undefined) this.impact = addImpact(scene);
    const { impact } = this;
    if (!impact || !this.impactState.start(IMPACT, scene.time.now)) return;
    // it's the flash: one from an FX on the same beat would fill the frame with paper
    scene.cameras.main.flashEffect.reset();
    impact.aim(stage.width / 2, stage.viewHeight / 2, { ...IMPACT.looks.blow, cutoff: IMPACT.cutoff });
    impact.active = true;
    impact.flipped = false;
    scene.time.delayedCall(IMPACT.holdMs, () => { impact.flipped = true; });
    scene.time.delayedCall(IMPACT.holdMs + IMPACT.flipMs, () => { impact.active = false; });
  }

  /** Stops one FX by ID (every copy of it running), or all of them, lights included. `now` clears what's still in the air too. */
  private stopFx(id?: string, now = false): void {
    if (!id) {
      this.scene.fx.stopAll({ immediate: now });
      this.runningFx.clear();
      return;
    }
    this.runningFx.get(id)?.forEach((handle) => handle.stop({ immediate: now }));
    this.runningFx.delete(id);
  }

  /**
   * Types a line out one letter at a time; `finishTyping` shows the rest at once.
   * If `speaker` is on stage, their mouth moves with the letters and rests at the pauses.
   */
  private startTyping(line: Line, voice: string | null, speaker: string | null): void {
    this.typingTimer?.remove();
    this.stage.setTalking(false);
    this.voicebox.voice = voice;
    const text = plainText(line.nodes);
    if (text.length === 0) {
      this.store.setTyping(null);
      return;
    }

    this.store.setTyping({ revealed: 0, length: text.length });

    const typeNext = () => {
      const revealed = (this.store.typing?.revealed ?? 0) + 1;
      if (revealed >= text.length) {
        this.finishTyping();
        return;
      }
      this.store.setRevealed(revealed);
      this.voicebox.blip(text[revealed - 1]);
      const delay = letterDelay(text, revealed, this.textSpeed);
      const pausing = delay > LETTER_MS / this.textSpeed || /[.…]/.test(text[revealed - 1]);
      this.stage.setTalking(!pausing && speaker !== null && this.stage.characterImage(speaker) !== undefined);
      this.typingTimer = this.scene.time.delayedCall(delay, typeNext);
    };
    this.typingTimer = this.scene.time.delayedCall(LETTER_MS / this.textSpeed, typeNext);
  }

  /** The `textSpeed` setting, read per letter so a change applies straight away. */
  private get textSpeed(): number {
    // timed to a song: the same for everyone
    if (this.clock) return 1;
    return Math.max(0.1, this.scene.session.settings.textSpeed);
  }

  private finishTyping(): void {
    this.typingTimer?.remove();
    this.typingTimer = undefined;
    this.stage.setTalking(false);
    this.store.setTyping(null);
  }

  /** Warns once per player about voices that point at sounds that don't exist. */
  private warnMissingVoiceSounds(): void {
    Object.entries(VOICES).forEach(([key, voice]) => {
      if ('sound' in voice && !(voice.sound in SFX)) {
        console.warn(`[story] voice "${key}": no sound "${voice.sound}" in src/assets/audio/sfx`);
      }
    });
  }

  /** One-off sounds; Phaser removes them once they finish playing. */
  private playSound(key: string): void {
    if (this.scene.cache.audio.exists(key)) this.scene.sound.play(key);
  }

  private playSong(songKey: string): void {
    this.stopMusic();
    if (!this.scene.cache.audio.exists(songKey)) {
      console.warn(`[story] no song loaded with key: ${songKey}`);
      return;
    }
    this.music = this.scene.sound.add(songKey, { loop: true });
    this.music.play();
    this.onSong?.(songKey);
  }

  /** Starts a looping ambience sound, fading in. If it's already playing, fades to the new volume. */
  private playAmbience(key: string, volume: number): void {
    if (!this.scene.cache.audio.exists(key)) {
      console.warn(`[story] no sound loaded with key: ${key}`);
      return;
    }
    let sound = this.ambience.get(key);
    if (!sound) {
      sound = this.scene.sound.add(key, { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound;
      sound.play();
      this.ambience.set(key, sound);
    }
    this.scene.tweens.killTweensOf(sound);
    this.scene.tweens.add({ targets: sound, volume, duration: AMBIENCE_FADE_MS });
  }

  /** Fades out one ambience sound, or every one. `immediate` cuts them off (leaving the scene). */
  private stopAmbience(key?: string, immediate = false): void {
    const keys = key ? [key] : [...this.ambience.keys()];
    keys.forEach((k) => {
      const sound = this.ambience.get(k);
      if (!sound) return;
      this.ambience.delete(k);
      this.scene.tweens.killTweensOf(sound);
      const destroy = () => {
        sound.stop();
        sound.destroy();
      };
      if (immediate) destroy();
      else this.scene.tweens.add({ targets: sound, volume: 0, duration: AMBIENCE_FADE_MS, onComplete: destroy });
    });
  }

  private stopMusic(): void {
    this.music?.stop();
    this.music?.destroy();
    this.music = undefined;
  }
}

export type PlayOptions = {
  /** A song before the story's first line, as if it began with `#music`. */
  music?: string;
  /** Who the story is about (the week's opponent, Battle's enemy): ink's `them`. */
  them?: string;
  /** Starts at this knot instead of the top. */
  knot?: string;
  /** Plays itself, holding at each `#at` until this (the time of a song, in ms) gets there. Taps do nothing. */
  clock?: () => number;
};

/** How a place looks, for `#place` and `showPlace`. */
export const placeLook = (id: string): PlaceLook | undefined => PLACES[id];
