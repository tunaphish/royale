import * as Phaser from 'phaser';
import * as React from 'react';
import { motion } from 'framer-motion';

import styles from './boot.module.css';
import ReactOverlay from '../../plugins/ReactOverlay';
import { compileStories } from '../../assets/ink';
import { checkFxData } from '../../fx/validate';
import { checkSchoolData } from '../../model/schoolValidate';
import { BATTLE_CONTENT, checkBattleData } from '../battle/battleValidate';
import { FX } from '../../data/fx';
import { LIGHTING } from '../../data/lighting';
import { renderBlip, voiceSoundKey } from '../../model/blip';
import { VOICES } from '../../data/characters';
import { SCHOOL } from '../../data/school';
import { ROYALE } from '../../data/royale';
import { ENEMIES } from '../../data/enemies';
import { CHARACTERS } from '../../data/characters';
import { checkRoyaleData } from '../../model/royale/royaleValidate';
import { IMAGES, INK_INCLUDES, INK_STORIES, MUSIC, SFX } from '../../assets/manifest';
import { checkStory, type TagProblem } from '../../model/storyTags';
import { TAG_ASSETS } from '../story/tagAssets';

type StartTarget = { scene: string; data: Record<string, string> };

/** Where the game goes once loading finishes. */
const DEFAULT_START: StartTarget = { scene: 'MainMenu', data: {} };

/** Data for scenes that need some, when `?scene=` gives none. */
const SCENE_DEFAULTS: Record<string, Record<string, string>> = {
  Dialogue: { storyKey: 'final-battle' },
};

/** URL params that aren't scene data. */
const RESERVED_PARAMS = ['scene', 'newgame'];

/**
 * Dev builds only: `?scene=School` jumps straight to a scene after loading.
 * Other params become the scene's data, e.g. `?scene=Dialogue&storyKey=final-battle`.
 * Without data, a scene gets its `SCENE_DEFAULTS`.
 * Production builds always use DEFAULT_START.
 */
const readStartTarget = (sceneKeys: string[]): StartTarget => {
  if (!import.meta.env.DEV) return DEFAULT_START;

  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  if (!scene) return DEFAULT_START;

  if (!sceneKeys.includes(scene)) {
    console.warn(`[Boot] ?scene=${scene} isn't a scene. Scenes: ${sceneKeys.join(', ')}`);
    return DEFAULT_START;
  }

  RESERVED_PARAMS.forEach((param) => params.delete(param));
  const data = Object.fromEntries(params);
  return { scene, data: { ...SCENE_DEFAULTS[scene], ...data } };
};

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Boot',
};

/**
 * Dev builds only: every tag in every story, checked at once (unknown tags,
 * missing images and sounds, bad arguments), so mistakes in untested branches
 * show up before anyone plays them.
 */
const checkStoryTags = (): TagProblem[] =>
  import.meta.env.DEV
    ? Object.entries(INK_STORIES).flatMap(([key, source]) => checkStory(key, source, TAG_ASSETS))
    : [];

/** Lists the stories' tag problems over the loading screen, until the player taps to go on. */
const TagProblems = ({ problems, onContinue }: { problems: TagProblem[]; onContinue: () => void }) => (
  <div className={styles.problems}>
    <div className={styles.problemsTitle}>
      {problems.length} problem{problems.length === 1 ? '' : 's'} in story tags
    </div>
    <ul className={styles.problemList}>
      {problems.map(({ story, line, problem }, i) => (
        <li key={i}>
          <span className={styles.problemWhere}>{story}.ink:{line}</span> {problem}
        </li>
      ))}
    </ul>
    <div className={styles.problemsHint}>Tags with problems do nothing when the story plays. Also in the console.</div>
    <button className={styles.continueButton} onClick={onContinue}>continue anyway</button>
  </div>
);

export class Boot extends Phaser.Scene {
  reactOverlay: ReactOverlay
  /** Set in `create`: problems with story tags (dev builds only). */
  private storyProblems: TagProblem[] = [];

  constructor() {
    super(sceneConfig);
  }

  public preload(): void {
    const Ui = () => {
      const [percent, setPercent] = React.useState<number>(0);
      const [fileKey, setFileKey] = React.useState<string>('');
      const [opacity, setOpacity]  = React.useState<number>(1);
      const [problems, setProblems] = React.useState<TagProblem[]>([]);
      const start = () => {
        const { scene, data } = readStartTarget(Object.keys(this.game.scene.keys));
        this.scene.start(scene, data);
      };

      React.useEffect(() => {    
        this.load.on('progress', (value: number) => (setPercent(Math.trunc(value * 100))));
        this.load.on('fileprogress', (file: Phaser.Loader.File) => (setFileKey(file.key)));
        this.load.on('complete', () => setOpacity(0));
      });

      return (
          <motion.div 
            animate={{opacity}} 
            transition={{ duration: .2 }} 
            className={styles.loadingContainer} 
            onAnimationComplete={(definition: { opacity: number }) => {  
              if (definition.opacity !== 0) return;
              // wait on the player if the stories have tag problems
              if (this.storyProblems.length > 0) {
                setProblems(this.storyProblems);
                setOpacity(1);
              } else {
                start();
              }
            }}
          >
            {problems.length > 0 && <TagProblems problems={problems} onContinue={start} />}
            <div className={styles.spinner}>
              <div className={styles.cube1}></div>
              <div className={styles.cube2}></div>
            </div>
            <div className={styles.loadingText}>{percent}%</div>
            <div className={styles.loadingText}>Loading: {fileKey}</div>
        </motion.div>
      );
    }
    this.reactOverlay.create(<Ui/>, this);

    this.loadAssets();
  }

  /** Queues every sound, song and image from the asset manifest. */
  private loadAssets(): void {
    Object.entries(SFX).forEach(([key, url]) => this.load.audio(key, url));
    Object.entries(MUSIC).forEach(([key, url]) => this.load.audio(key, url));
    Object.entries(IMAGES).forEach(([key, url]) => this.load.image(key, url));
  }

  /**
   * Renders every synthesized voice into the audio cache, so blips play like
   * any other sound, through Phaser's volume and mute. Only Web Audio can take
   * generated sounds; without it, synthesized voices are silent.
   */
  private registerBlips(): void {
    const { sound } = this;
    if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) {
      console.warn('[Boot] no Web Audio: synthesized voices are silent');
      return;
    }
    const { context } = sound;
    Object.entries(VOICES).forEach(([key, voice]) => {
      if ('sound' in voice) return;
      const samples = renderBlip(voice, context.sampleRate);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.copyToChannel(samples, 0);
      this.cache.audio.add(voiceSoundKey(key, voice), buffer);
    });
  }

  public create(): void {
    const compiled = compileStories(INK_STORIES, INK_INCLUDES);
    Object.entries(compiled).forEach(([key, json]) => this.cache.json.add(key, json));
    this.registerBlips();
    // Bad FX or lighting data fails here, not halfway through a story.
    checkFxData(this.textures);
    // Same for the school sim's data: students, stars, events and the stories they play.
    const schoolProblems = checkSchoolData(SCHOOL, INK_STORIES, Object.keys(IMAGES), Object.keys(MUSIC), Object.keys(SFX));
    if (schoolProblems.length > 0) {
      throw new Error(`[Boot] school data has ${schoolProblems.length} problem(s):\n${schoolProblems.join('\n')}`);
    }
    // And the battle's: FX, sounds, art and numbers it points at.
    const battleProblems = checkBattleData(BATTLE_CONTENT, {
      fx: Object.keys(FX),
      sounds: Object.keys(SFX),
      music: Object.keys(MUSIC),
      images: Object.keys(IMAGES),
      stories: INK_STORIES,
    });
    if (battleProblems.length > 0) {
      throw new Error(`[Boot] battle data has ${battleProblems.length} problem(s):\n${battleProblems.join('\n')}`);
    }
    // And the royale's: the arena, stories, fights and students it points at.
    const royaleProblems = checkRoyaleData(ROYALE, {
      stories: INK_STORIES,
      enemies: Object.keys(ENEMIES),
      characters: Object.keys(CHARACTERS),
      images: Object.keys(IMAGES),
      moods: Object.keys(LIGHTING),
      fx: Object.keys(FX),
    });
    if (royaleProblems.length > 0) {
      throw new Error(`[Boot] royale data has ${royaleProblems.length} problem(s):\n${royaleProblems.join('\n')}`);
    }
    this.storyProblems = checkStoryTags();
    if (this.storyProblems.length > 0) {
      console.warn(`[Boot] story tag problems:\n${this.storyProblems.map((p) => `${p.story}.ink:${p.line} ${p.problem}`).join('\n')}`);
    }
  }
}
