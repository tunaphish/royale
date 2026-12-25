import { BREATHS, type BreathId } from '../data/rigs/breathing';
import type { Duration, StagePoint } from '../fx/types';

/**
 * Ink tags: parsing and checking. Plain functions with no Phaser, so the
 * Dialogue scene, the startup check of every story and tests all read tags
 * the same way.
 *
 * The rules writers see (`docs/living/AUTHORING.md`):
 * - Pictures are removed with `none`: `#bg none`, `#enter none`, `#foreground none`, `#still none`.
 * - Sounds and effects are stopped with `stop`: `#music stop`, `#ambience stop`, `#fx stop`.
 */

/** Named spots on the stage for `#fx <id> at <spot>`, as fractions of its size. */
export const STAGE_SPOTS: Record<string, StagePoint> = {
  center: [0.5, 0.5],
  top: [0.5, 0.1],
  bottom: [0.5, 0.95],
  left: [0.15, 0.5],
  right: [0.85, 0.5],
  'top-left': [0.15, 0.1],
  'top-right': [0.85, 0.1],
  'bottom-left': [0.15, 0.95],
  'bottom-right': [0.85, 0.95],
};

/** Parts of a character for `#fx <id> at <character> [part]`: how far down the portrait, 0 top to 1 bottom. */
export const CHARACTER_PARTS = { face: 0.2, chest: 0.45, feet: 1 } as const;
export type CharacterPart = keyof typeof CHARACTER_PARTS;
export const DEFAULT_PART: CharacterPart = 'chest';

/** Where an FX plays: on a character (following them), or at a stage point. */
export type FxPlace = { character: string; part: CharacterPart } | { stage: StagePoint };

/** Default fade for `#light`, in ms. */
export const LIGHT_FADE_MS = 500;
/** Default time for `#fade in` and `#fade out`, in ms. */
export const STAGE_FADE_MS = 1000;

/** How the stage goes to black and back: `#transition <kind> <in|out> [ms]`. */
export const TRANSITIONS = ['fade', 'iris'] as const;
export type Transition = (typeof TRANSITIONS)[number];

/** How `#eyes` can hold a character's eyes. */
export const EYES_HELD = ['open', 'half', 'closed', 'blink'] as const;
export type EyesHeld = (typeof EYES_HELD)[number];

/** The closest `#camera` goes: past this the art is a handful of blocks. */
export const MAX_ZOOM = 6;

/** A stage direction: runs as soon as the story reaches it. */
export type StageCommand =
  | { kind: 'bg'; background: string | null }
  | { kind: 'enter'; portrait: { character: string; emotion?: string } | null }
  /** How the character on stage breathes, until someone else takes their place. */
  | { kind: 'breath'; breath: BreathId }
  | { kind: 'foreground'; foreground: string | null; backlit: boolean }
  | { kind: 'still'; still: string | null; cut?: boolean }
  /** Looks closer at a point of the stage in view, over `ms` (0 is a cut). Zoom 1 is the whole stage. */
  | { kind: 'camera'; zoom: number; at: StagePoint; ms: number }
  /** An impact frame: the stage in two flat colors with speed lines, for a blink. */
  | { kind: 'impact' }
  /** Holds the eyes of the character on stage, or lets them blink by themselves. */
  | { kind: 'eyes'; eyes: EyesHeld }
  /** The eyes of the character on stage light up, or go out. */
  | { kind: 'glow'; on: boolean }
  /** Empties the message box. */
  | { kind: 'clear' }
  | { kind: 'fx'; id: string; duration?: Duration; at?: FxPlace }
  | { kind: 'fxStop'; id?: string; now?: boolean }
  | { kind: 'light'; mood: string; fade: number }
  | { kind: 'music'; song: string | null }
  | { kind: 'ambience'; sound: string; volume: number }
  | { kind: 'ambienceStop'; sound?: string }
  | { kind: 'sfx'; sound: string; volume?: number }
  /**
   * The whole stage goes to black (`out`) or comes back from it (`in`), as a
   * transition: `fade`, or `iris` (a circle closing on the middle, or opening
   * from it). `#fade` is `#transition fade`.
   */
  | { kind: 'fade'; direction: 'in' | 'out'; ms: number; transition: Transition }
  /** Holds the story before what follows, unless the player taps. */
  | { kind: 'wait'; ms: number }
  /** In a story that plays itself to a song: holds it until this far in. Nothing in any other. */
  | { kind: 'at'; ms: number }
  /**
   * Sets the stage for a place in `data/places.ts`: its background,
   * foreground, mood and light FX, and its ambience, as the tags for each
   * would. Tags after it change any of them.
   */
  | { kind: 'place'; location: string }
  /** A transition card over the whole screen (`CARD_MS`), holding the story; taps don't skip it. */
  | { kind: 'card'; text: string };

/**
 * What exists, so tags can be checked against it. The scene and the startup
 * check build this from the asset manifest and `data/`.
 */
export interface TagAssets {
  /** An image key, e.g. `backgrounds/forest`, `characters/thief`. */
  image(key: string): boolean;
  /** A key in `audio/sfx`. */
  sound(key: string): boolean;
  /** A key in `audio/music`. */
  song(key: string): boolean;
  fx(id: string): boolean;
  mood(id: string): boolean;
  voice(key: string): boolean;
  /** A place in `data/places.ts`. */
  place(id: string): boolean;
}

/** What a tag turned out to be. A tag with a problem does nothing. */
export type TagResult =
  | { command: StageCommand }
  | { modifier: 'voice'; voice: string }
  | { problem: string };

const USAGE: Record<string, string> = {
  bg: '#bg <background|none>',
  enter: '#enter <character> [emotion], #enter them (a royale storylet\'s student), or #enter none',
  breath: `#breath <${Object.keys(BREATHS).join('|')}>`,
  foreground: '#foreground <key|none> [backlit]',
  still: '#still <key|none> [cut]',
  camera: '#camera <zoom> [at <x> <y>] [ms]',
  impact: '#impact',
  eyes: `#eyes <${EYES_HELD.join('|')}>`,
  glow: '#glow <on|off>',
  clear: '#clear',
  fx: '#fx <id> [ms|infinite] [at <character> [face|chest|feet] | at <spot> | at <x> <y>], #fx <id> stop [now], or #fx stop [now]',
  light: '#light <mood> [fade ms]',
  music: '#music <song|stop>',
  ambience: '#ambience <sound> [volume 0-1], #ambience <sound> stop, or #ambience stop',
  sfx: '#sfx <sound> [volume 0-1]',
  voice: '#voice <key|none>',
  fade: '#fade <in|out> [ms]',
  transition: `#transition <${TRANSITIONS.join('|')}> <in|out> [ms]`,
  wait: '#wait <ms>',
  at: '#at <seconds>',
  place: '#place <location>',
  card: '#card <text>',
};

/** Every tag name writers can use. */
export const TAG_NAMES = Object.keys(USAGE);

const isNumber = (word: string | undefined): boolean => word !== undefined && /^-?\d*\.?\d+$/.test(word);

/** Reads one tag (without its `#`), e.g. `enter thief angry`. */
export function parseTag(tag: string, assets: TagAssets): TagResult {
  const [name, ...args] = tag.trim().split(/\s+/);
  const problem = (text: string): TagResult => ({ problem: `#${tag}: ${text}. Expects: ${USAGE[name]}` });
  const count = (min: number, max = min): boolean => args.length >= min && args.length <= max;

  switch (name) {
    case 'display':
      return { problem: `#display is gone: start the line with who says it instead, e.g. "thief: You're late."` };

    case 'voice': {
      if (!count(1)) return problem('needs one voice');
      const voice = args[0];
      if (voice !== 'none' && !assets.voice(voice)) return problem(`no voice "${voice}" in data/characters.ts`);
      return { modifier: 'voice', voice };
    }

    case 'bg': {
      if (!count(1)) return problem('needs one background');
      if (args[0] === 'none') return { command: { kind: 'bg', background: null } };
      if (!assets.image(`backgrounds/${args[0]}`)) return problem(`no image "${args[0]}" in images/backgrounds`);
      return { command: { kind: 'bg', background: args[0] } };
    }

    case 'enter': {
      if (!count(1, 2)) return problem('needs a character, and maybe an emotion');
      const [character, emotion] = args;
      if (character === 'none') {
        return emotion ? problem('nothing can follow "none"') : { command: { kind: 'enter', portrait: null } };
      }
      // a royale storylet's student, whoever they are this run
      if (character === 'them') return { command: { kind: 'enter', portrait: { character, emotion } } };
      const file = `${character}${emotion ? `-${emotion}` : ''}`;
      if (!assets.image(`characters/${file}`)) return problem(`no image "${file}" in images/characters`);
      return { command: { kind: 'enter', portrait: { character, emotion } } };
    }

    case 'breath': {
      if (!count(1) || !Object.hasOwn(BREATHS, args[0])) return problem('needs one kind of breath');
      return { command: { kind: 'breath', breath: args[0] as BreathId } };
    }

    case 'foreground': {
      if (!count(1, 2)) return problem('needs an image, or none');
      if (args[1] !== undefined && args[1] !== 'backlit') return problem('the second word can only be "backlit"');
      const [key] = args;
      if (key === 'none') {
        return args[1] ? problem('nothing can follow "none"') : { command: { kind: 'foreground', foreground: null, backlit: false } };
      }
      const isUrl = /^https?:/.test(key);
      if (!isUrl && !assets.image(`foregrounds/${key}`) && !assets.image(key)) {
        return problem(`no image "${key}" in images/foregrounds (or any image key)`);
      }
      return { command: { kind: 'foreground', foreground: key, backlit: args[1] === 'backlit' } };
    }

    case 'still': {
      if (!count(1, 2)) return problem('needs one still, or none');
      if (args[1] !== undefined && args[1] !== 'cut') return problem('the second word can only be "cut"');
      const cut = args[1] === 'cut' ? { cut: true } : {};
      if (args[0] === 'none') return { command: { kind: 'still', still: null, ...cut } };
      if (!assets.image(`stills/${args[0]}`)) return problem(`no image "${args[0]}" in images/stills`);
      return { command: { kind: 'still', still: args[0], ...cut } };
    }

    case 'camera': {
      const [zoom, ...rest] = args;
      if (!isNumber(zoom) || Number(zoom) < 1 || Number(zoom) > MAX_ZOOM) return problem(`zoom must be a number from 1 to ${MAX_ZOOM}`);
      let at: StagePoint = [0.5, 0.5];
      if (rest[0] === 'at') {
        const [, x, y] = rest.splice(0, 3);
        // down past 1 is what the message box covers, brought up into view
        const within = (n: string | undefined, most: number): boolean => isNumber(n) && Number(n) >= 0 && Number(n) <= most;
        if (!within(x, 1) || !within(y, 1.5)) return problem('"at <x> <y>" needs two numbers, x from 0 to 1 and y from 0 to 1.5');
        at = [Number(x), Number(y)];
      }
      if (rest.length > 1) return problem(`didn't understand "${rest[1]}"`);
      if (rest.length === 1 && !/^\d+$/.test(rest[0])) return problem('time must be a number of ms');
      return { command: { kind: 'camera', zoom: Number(zoom), at, ms: Number(rest[0] ?? 0) } };
    }

    case 'impact':
      return count(0) ? { command: { kind: 'impact' } } : problem('nothing can follow it');

    case 'clear':
      return count(0) ? { command: { kind: 'clear' } } : problem('nothing can follow it');

    case 'eyes': {
      const eyes = EYES_HELD.find((held) => held === args[0]);
      return count(1) && eyes ? { command: { kind: 'eyes', eyes } } : problem('needs one way to hold them');
    }

    case 'glow':
      if (!count(1) || (args[0] !== 'on' && args[0] !== 'off')) return problem('needs on or off');
      return { command: { kind: 'glow', on: args[0] === 'on' } };

    case 'light': {
      if (!count(1, 2)) return problem('needs a mood, and maybe a fade time');
      if (!assets.mood(args[0])) return problem(`no mood "${args[0]}" in data/lighting.ts`);
      const fade = args[1] === undefined ? LIGHT_FADE_MS : Number(args[1]);
      if (!Number.isFinite(fade) || fade < 0) return problem('fade must be a number of ms');
      return { command: { kind: 'light', mood: args[0], fade } };
    }

    case 'music': {
      if (!count(1)) return problem('needs a song, or stop');
      if (args[0] === 'stop') return { command: { kind: 'music', song: null } };
      if (!assets.song(args[0])) return problem(`no song "${args[0]}" in audio/music`);
      return { command: { kind: 'music', song: args[0] } };
    }

    case 'sfx': {
      if (!count(1, 2)) return problem('needs one sound, and maybe a volume');
      if (!assets.sound(args[0])) return problem(`no sound "${args[0]}" in audio/sfx`);
      if (args[1] === undefined) return { command: { kind: 'sfx', sound: args[0] } };
      if (!isNumber(args[1]) || Number(args[1]) < 0 || Number(args[1]) > 1) return problem('volume must be a number from 0 to 1');
      return { command: { kind: 'sfx', sound: args[0], volume: Number(args[1]) } };
    }

    case 'ambience': {
      const [sound, option] = args;
      if (!count(1, 2)) return problem('needs a sound, and maybe a volume or stop');
      if (sound === 'stop') return option === undefined ? { command: { kind: 'ambienceStop' } } : problem('nothing can follow "stop"');
      if (!assets.sound(sound) && !assets.song(sound)) return problem(`no sound "${sound}" in audio`);
      if (option === 'stop') return { command: { kind: 'ambienceStop', sound } };
      const volume = option === undefined ? 1 : Number(option);
      if (!Number.isFinite(volume) || volume < 0 || volume > 1) return problem('volume must be a number from 0 to 1');
      return { command: { kind: 'ambience', sound, volume } };
    }

    case 'fade': {
      if (!count(1, 2) || (args[0] !== 'in' && args[0] !== 'out')) return problem('needs in or out, and maybe a time');
      const ms = args[1] === undefined ? STAGE_FADE_MS : Number(args[1]);
      if (!Number.isFinite(ms) || ms < 0) return problem('time must be a number of ms');
      return { command: { kind: 'fade', direction: args[0], ms, transition: 'fade' } };
    }

    case 'transition': {
      const transition = TRANSITIONS.find((kind) => kind === args[0]);
      if (!count(2, 3) || !transition || (args[1] !== 'in' && args[1] !== 'out')) {
        return problem(`needs a kind (${TRANSITIONS.join(', ')}), then in or out, and maybe a time`);
      }
      const ms = args[2] === undefined ? STAGE_FADE_MS : Number(args[2]);
      if (!Number.isFinite(ms) || ms < 0) return problem('time must be a number of ms');
      return { command: { kind: 'fade', direction: args[1], ms, transition } };
    }

    case 'wait': {
      if (!count(1)) return problem('needs a time in ms');
      const ms = Number(args[0]);
      if (!Number.isFinite(ms) || ms <= 0) return problem('time must be a number of ms');
      return { command: { kind: 'wait', ms } };
    }

    case 'at': {
      if (!count(1)) return problem('needs a time in seconds');
      // below 0: before the song starts
      if (!isNumber(args[0])) return problem('time must be a number of seconds');
      return { command: { kind: 'at', ms: Math.round(Number(args[0]) * 1000) } };
    }

    case 'place': {
      if (!count(1)) return problem('needs a place');
      if (!assets.place(args[0])) return problem(`no place "${args[0]}" in data/places.ts`);
      return { command: { kind: 'place', location: args[0] } };
    }

    case 'card': {
      if (args.length === 0) return problem('needs the text to show');
      return { command: { kind: 'card', text: args.join(' ') } };
    }

    case 'fx':
      return parseFx(args, assets, problem);

    default:
      return { problem: `#${tag}: unknown tag. Tags: ${TAG_NAMES.map((t) => `#${t}`).join(', ')}` };
  }
}

function parseFx(args: string[], assets: TagAssets, problem: (text: string) => TagResult): TagResult {
  const [id, ...rest] = args;
  if (!id) return problem('needs an FX id');
  /** Reads what comes after `stop`: nothing, or `now`. */
  const stop = (after: string[], which: { id?: string }): TagResult => {
    if (after.length === 0) return { command: { kind: 'fxStop', ...which } };
    if (after.length === 1 && after[0] === 'now') return { command: { kind: 'fxStop', ...which, now: true } };
    return problem('only "now" can follow "stop"');
  };
  if (id === 'stop') return stop(rest, {});
  if (!assets.fx(id)) return problem(`no FX "${id}" in data/fx.ts`);
  if (rest[0] === 'stop') return stop(rest.slice(1), { id });

  const command: StageCommand & { kind: 'fx' } = { kind: 'fx', id };
  for (let i = 0; i < rest.length; i++) {
    const word = rest[i];
    if (word === 'at') {
      const where = rest[i + 1];
      if (!where) return problem('"at" needs a character, a spot or x and y');
      if (isNumber(where) || isNumber(rest[i + 2])) {
        if (!isNumber(where) || !isNumber(rest[i + 2])) return problem('"at <x> <y>" needs two numbers');
        command.at = { stage: [Number(where), Number(rest[i + 2])] };
        i += 2;
      } else if (where in STAGE_SPOTS) {
        command.at = { stage: STAGE_SPOTS[where] };
        i += 1;
      } else {
        if (!assets.image(`characters/${where}`)) {
          return problem(`"${where}" isn't a spot (${Object.keys(STAGE_SPOTS).join(', ')}) or a character in images/characters`);
        }
        const part = rest[i + 2];
        if (part !== undefined && part in CHARACTER_PARTS) {
          command.at = { character: where, part: part as CharacterPart };
          i += 2;
        } else {
          command.at = { character: where, part: DEFAULT_PART };
          i += 1;
        }
      }
    } else if (word === 'infinite') {
      command.duration = 'infinite';
    } else if (/^\d+$/.test(word) && Number(word) > 0) {
      command.duration = Number(word);
    } else {
      return problem(`didn't understand "${word}"`);
    }
  }
  return { command };
}

/** The speaker name for the player's own lines: `you: I can't sleep.` */
export const PLAYER_SPEAKER = 'you';

/** Who says a line: a character's key (`thief`), the player, or nobody (narration). */
export type Speaker = string | null;

/** `name: text` at the start of a line. `else:` is ink's, not a speaker. */
const SPEAKER_PREFIX = /^([a-z][a-z0-9_-]*):\s*/;

/** A speaker key names someone: the player, or a character with art in images/characters. */
const isSpeaker = (key: string, assets: TagAssets): boolean =>
  key === PLAYER_SPEAKER || assets.image(`characters/${key}`);

/**
 * Splits a line into who says it and what they say: `thief: You're late.` is
 * the thief, `you: Who are you?` the player. A line without a known speaker
 * is narration and is left whole (so `Note: ...` stays text).
 */
export function parseSpeaker(text: string, assets: TagAssets): { speaker: Speaker; text: string } {
  const match = SPEAKER_PREFIX.exec(text);
  if (!match || !isSpeaker(match[1], assets)) return { speaker: null, text };
  return { speaker: match[1], text: text.slice(match[0].length) };
}

/** A tag in a story's source, with its 1-based line number. */
export interface SourceTag {
  line: number;
  tag: string;
}

/**
 * Finds every tag in ink source, the way ink reads them: `#` starts a tag that
 * runs to the next `#` or the end of the line; `//` and block comments are
 * ignored, and `\#` is a plain `#`. Tags with `{` (dynamic tags) are skipped,
 * since their text is only known when the story runs.
 */
export function findTags(source: string): SourceTag[] {
  const found: SourceTag[] = [];
  codeLines(source).forEach((line, index) => {
    const parts = line.replace(/\\#/g, '').split('#');
    parts.slice(1).forEach((part) => {
      const tag = part.trim();
      if (tag && !tag.includes('{')) found.push({ line: index + 1, tag });
    });
  });
  return found;
}

/** A story's lines with comments (`//` and block comments) blanked out; same count, so indexes are line numbers. */
function codeLines(source: string): string[] {
  let inBlockComment = false;
  return source.split('\n').map((raw) => {
    let line = raw;
    if (inBlockComment) {
      const end = line.indexOf('*/');
      if (end < 0) return '';
      line = line.slice(end + 2);
      inBlockComment = false;
    }
    line = line.replace(/\/\*.*?\*\//g, '');
    const blockStart = line.indexOf('/*');
    if (blockStart >= 0) {
      line = line.slice(0, blockStart);
      inBlockComment = true;
    }
    const comment = line.indexOf('//');
    return comment >= 0 ? line.slice(0, comment) : line;
  });
}

/**
 * Finds `name:` at the start of lines whose name isn't a speaker, most likely
 * a typo (`theif: Hi`). Looks past ink's choice and gather marks (`* `, `- `).
 */
function findUnknownSpeakers(source: string, assets: TagAssets): { line: number; key: string }[] {
  const found: { line: number; key: string }[] = [];
  codeLines(source).forEach((line, index) => {
    const text = line.replace(/^[\s*+-]*(\([\w-]+\)\s*)?/, '');
    const key = SPEAKER_PREFIX.exec(text)?.[1];
    if (key && key !== 'else' && !isSpeaker(key, assets)) found.push({ line: index + 1, key });
  });
  return found;
}

/** A problem with a tag in a story. */
export interface TagProblem {
  story: string;
  line: number;
  problem: string;
}

/** Checks every tag in a story's source, and the speakers at the start of its lines. */
export function checkStory(story: string, source: string, assets: TagAssets): TagProblem[] {
  const problems: TagProblem[] = [];
  for (const { line, tag } of findTags(source)) {
    const result = parseTag(tag, assets);
    if ('problem' in result) problems.push({ story, line, problem: result.problem });
  }
  for (const { line, key } of findUnknownSpeakers(source, assets)) {
    problems.push({
      story, line,
      problem: `"${key}:" isn't a speaker: use "${PLAYER_SPEAKER}:" or a character in images/characters. As narration, the line shows "${key}:" as written`,
    });
  }
  return problems.sort((a, b) => a.line - b.line);
}
