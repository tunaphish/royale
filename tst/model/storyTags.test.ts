import { describe, expect, it } from 'vitest';
import { checkStory, findTags, parseSpeaker, parseTag, STAGE_SPOTS, type TagAssets } from '../../src/model/storyTags';

/** A small, fixed world to check tags against. */
const assets: TagAssets = {
  image: (key) => ['backgrounds/forest', 'characters/rena', 'characters/thief', 'characters/thief-angry', 'layers/sakura', 'stills/witch-2'].includes(key),
  sound: (key) => ['fire', 'bomb'].includes(key),
  song: (key) => key === 'knight',
  fx: (id) => ['campfire', 'heal-burst', 'moonlight'].includes(id),
  mood: (id) => ['flat', 'night'].includes(id),
  voice: (key) => key === 'witch',
  place: (id) => id === 'library',
};

const command = (tag: string) => {
  const result = parseTag(tag, assets);
  if (!('command' in result)) throw new Error(`expected a command for #${tag}, got ${JSON.stringify(result)}`);
  return result.command;
};

const problem = (tag: string) => {
  const result = parseTag(tag, assets);
  if (!('problem' in result)) throw new Error(`expected a problem for #${tag}, got ${JSON.stringify(result)}`);
  return result.problem;
};

describe('parseTag: pictures', () => {
  it('sets the stage for a place, and shows a card', () => {
    expect(parseTag('place library', assets)).toEqual({ command: { kind: 'place', location: 'library' } });
    expect(parseTag('place moon', assets)).toHaveProperty('problem');
    expect(parseTag('place', assets)).toHaveProperty('problem');
    expect(parseTag('card That night', assets)).toEqual({ command: { kind: 'card', text: 'That night' } });
    expect(parseTag('card', assets)).toHaveProperty('problem');
  });

  it('sets and removes the background', () => {
    expect(command('bg forest')).toEqual({ kind: 'bg', background: 'forest' });
    expect(command('bg none')).toEqual({ kind: 'bg', background: null });
    expect(problem('bg forrest')).toContain('no image "forrest" in images/backgrounds');
  });

  it('sets how the character breathes', () => {
    expect(command('breath heavy')).toEqual({ kind: 'breath', breath: 'heavy' });
    expect(problem('breath toString')).toContain('needs one kind of breath');
    expect(problem('breath')).toContain('#breath <none|calm|deep|heavy>');
  });

  it('enters a character, with an emotion, and clears the stage', () => {
    expect(command('enter rena')).toEqual({ kind: 'enter', portrait: { character: 'rena', emotion: undefined } });
    expect(command('enter thief angry')).toEqual({ kind: 'enter', portrait: { character: 'thief', emotion: 'angry' } });
    expect(command('enter none')).toEqual({ kind: 'enter', portrait: null });
    expect(problem('enter thief sad')).toContain('no image "thief-sad"');
    expect(problem('enter none angry')).toContain('nothing can follow "none"');
  });

  it('takes a still or none', () => {
    expect(command('still witch-2')).toEqual({ kind: 'still', still: 'witch-2' });
    expect(command('still none')).toEqual({ kind: 'still', still: null });
    expect(problem('still witch-3')).toContain('no image "witch-3" in images/stills');
    expect(problem('still witch-2 slow')).toContain('can only be "cut"');
    expect(command('still witch-2 cut')).toEqual({ kind: 'still', still: 'witch-2', cut: true });
    expect(command('still none cut')).toEqual({ kind: 'still', still: null, cut: true });
  });

  it('moves the camera', () => {
    expect(command('camera 1')).toEqual({ kind: 'camera', zoom: 1, at: [0.5, 0.5], ms: 0 });
    expect(command('camera 2.5 at 0.4 .3 1500')).toEqual({ kind: 'camera', zoom: 2.5, at: [0.4, 0.3], ms: 1500 });
    expect(command('camera 2 800')).toEqual({ kind: 'camera', zoom: 2, at: [0.5, 0.5], ms: 800 });
    for (const wrong of ['camera', 'camera 0.5', 'camera 9']) expect(problem(wrong)).toContain('zoom must be');
    expect(problem('camera 2 at 0.4')).toContain('two numbers');
    expect(problem('camera 2 at 0.4 3')).toContain('two numbers');
    expect(problem('camera 2 slow')).toContain('number of ms');
    expect(problem('camera 2 800 900')).toContain('didn\'t understand');
  });

  it('holds and lights eyes, empties the box, and hits', () => {
    expect(command('eyes half')).toEqual({ kind: 'eyes', eyes: 'half' });
    expect(problem('eyes shut')).toContain('#eyes <open|half|closed|blink>');
    expect(command('glow on')).toEqual({ kind: 'glow', on: true });
    expect(problem('glow')).toContain('needs on or off');
    expect(command('clear')).toEqual({ kind: 'clear' });
    expect(command('impact')).toEqual({ kind: 'impact' });
    expect(problem('impact hard')).toContain('nothing can follow');
  });

  it('takes a foreground key, backlit, none or a URL', () => {
    expect(command('foreground layers/sakura backlit')).toEqual({ kind: 'foreground', foreground: 'layers/sakura', backlit: true });
    expect(command('foreground none')).toEqual({ kind: 'foreground', foreground: null, backlit: false });
    expect(command('foreground https://example.com/a.png')).toMatchObject({ foreground: 'https://example.com/a.png' });
    expect(problem('foreground layers/sakura glowing')).toContain('can only be "backlit"');
  });
});

describe('parseTag: sound', () => {
  it('plays and stops music', () => {
    expect(command('music knight')).toEqual({ kind: 'music', song: 'knight' });
    expect(command('music stop')).toEqual({ kind: 'music', song: null });
    expect(problem('music palace')).toContain('no song "palace"');
  });

  it('loops ambience with a volume, and stops one or all', () => {
    expect(command('ambience fire')).toEqual({ kind: 'ambience', sound: 'fire', volume: 1 });
    expect(command('ambience fire 0.4')).toEqual({ kind: 'ambience', sound: 'fire', volume: 0.4 });
    expect(command('ambience fire stop')).toEqual({ kind: 'ambienceStop', sound: 'fire' });
    expect(command('ambience stop')).toEqual({ kind: 'ambienceStop' });
    expect(problem('ambience fire 2')).toContain('volume must be a number from 0 to 1');
    expect(problem('ambience wind')).toContain('no sound "wind"');
  });

  it('plays a sound once', () => {
    expect(command('sfx bomb')).toEqual({ kind: 'sfx', sound: 'bomb' });
    expect(command('sfx bomb 0.4')).toEqual({ kind: 'sfx', sound: 'bomb', volume: 0.4 });
    expect(problem('sfx bomb 4')).toContain('volume must be');
    expect(problem('sfx boom')).toContain('no sound "boom"');
  });
});

describe('parseTag: lighting', () => {
  it('sets a mood with the default or a given fade', () => {
    expect(command('light night')).toEqual({ kind: 'light', mood: 'night', fade: 500 });
    expect(command('light night 2000')).toEqual({ kind: 'light', mood: 'night', fade: 2000 });
    expect(problem('light campfire')).toContain('no mood "campfire"');
    expect(problem('light night soon')).toContain('fade must be a number of ms');
  });
});

describe('parseTag: timing', () => {
  it('fades the stage in or out, over a default or given time', () => {
    expect(command('fade out')).toEqual({ kind: 'fade', direction: 'out', ms: 1000, transition: 'fade' });
    expect(command('fade in 600')).toEqual({ kind: 'fade', direction: 'in', ms: 600, transition: 'fade' });
    expect(problem('fade')).toContain('needs in or out');
    expect(command('transition iris out')).toEqual({ kind: 'fade', direction: 'out', ms: 1000, transition: 'iris' });
    expect(command('transition fade in 400')).toEqual({ kind: 'fade', direction: 'in', ms: 400, transition: 'fade' });
    expect(problem('transition wipe out')).toContain('needs a kind (fade, iris)');
    expect(problem('transition iris')).toContain('needs a kind');
    expect(problem('fade up')).toContain('needs in or out');
    expect(problem('fade in soon')).toContain('time must be a number of ms');
  });

  it('holds for a time in the song', () => {
    expect(command('at 4.05')).toEqual({ kind: 'at', ms: 4050 });
    expect(problem('at')).toContain('needs a time');
    expect(problem('at soon')).toContain('time must be a number of seconds');
  });

  it('waits for a time', () => {
    expect(command('wait 800')).toEqual({ kind: 'wait', ms: 800 });
    expect(problem('wait')).toContain('needs a time');
    expect(problem('wait 0')).toContain('time must be a number of ms');
  });
});

describe('parseTag: fx', () => {
  it('plays with a duration or forever', () => {
    expect(command('fx heal-burst')).toEqual({ kind: 'fx', id: 'heal-burst' });
    expect(command('fx heal-burst 800')).toEqual({ kind: 'fx', id: 'heal-burst', duration: 800 });
    expect(command('fx campfire infinite')).toEqual({ kind: 'fx', id: 'campfire', duration: 'infinite' });
  });

  it('plays on a character, on their chest unless a part is given', () => {
    expect(command('fx heal-burst at rena')).toMatchObject({ at: { character: 'rena', part: 'chest' } });
    expect(command('fx heal-burst at rena face')).toMatchObject({ at: { character: 'rena', part: 'face' } });
    expect(command('fx heal-burst 800 at rena feet')).toEqual({
      kind: 'fx', id: 'heal-burst', duration: 800, at: { character: 'rena', part: 'feet' },
    });
  });

  it('plays at a named spot or exact fractions', () => {
    expect(command('fx campfire at bottom')).toMatchObject({ at: { stage: STAGE_SPOTS.bottom } });
    expect(command('fx campfire at top-left')).toMatchObject({ at: { stage: STAGE_SPOTS['top-left'] } });
    expect(command('fx campfire at 0.5 0.97')).toMatchObject({ at: { stage: [0.5, 0.97] } });
    expect(problem('fx campfire at 0.5')).toContain('needs two numbers');
    expect(problem('fx campfire at nowhere')).toContain('"nowhere" isn\'t a spot');
  });

  it('stops one FX or every FX', () => {
    expect(command('fx moonlight stop')).toEqual({ kind: 'fxStop', id: 'moonlight' });
    expect(command('fx stop')).toEqual({ kind: 'fxStop' });
    expect(command('fx stop now')).toEqual({ kind: 'fxStop', now: true });
    expect(command('fx moonlight stop now')).toEqual({ kind: 'fxStop', id: 'moonlight', now: true });
    expect(problem('fx moonlight stop later')).toContain('only "now" can follow "stop"');
    expect(problem('fx sparkles')).toContain('no FX "sparkles"');
  });
});

describe('parseTag: line modifiers and unknown tags', () => {
  it('reads #voice as a modifier', () => {
    expect(parseTag('voice witch', assets)).toEqual({ modifier: 'voice', voice: 'witch' });
    expect(parseTag('voice none', assets)).toEqual({ modifier: 'voice', voice: 'none' });
    expect(problem('voice nobody')).toContain('no voice "nobody"');
  });

  it('names an unknown tag and lists the real ones', () => {
    expect(problem('vioce')).toMatch(/unknown tag.*#voice/);
  });

  it('points #display, which is gone, at speakers', () => {
    expect(problem('display')).toContain('thief: You\'re late.');
  });
});

describe('findTags', () => {
  it('finds tags the way ink reads them, with line numbers', () => {
    const source = [
      'INCLUDE game.ink',
      '#bg forest',
      'Hello there. #sfx fire #voice witch',
      'A comment // #not-a-tag',
      'Escaped \\# hash',
      '/* block #hidden',
      'still #hidden */ #sfx bomb',
      '* [Choice] #music knight',
      'Dynamic #{flag}',
    ].join('\n');
    expect(findTags(source)).toEqual([
      { line: 2, tag: 'bg forest' },
      { line: 3, tag: 'sfx fire' },
      { line: 3, tag: 'voice witch' },
      { line: 7, tag: 'sfx bomb' },
      { line: 8, tag: 'music knight' },
    ]);
  });
});

describe('checkStory', () => {
  it('reports each problem with its story and line', () => {
    const source = ['#bg forrest', 'Fine. #voice witch', '#light campfire'].join('\n');
    expect(checkStory('test', source, assets)).toEqual([
      { story: 'test', line: 1, problem: expect.stringContaining('forrest') },
      { story: 'test', line: 3, problem: expect.stringContaining('campfire') },
    ]);
  });

  it('finds speakers that are not characters, past choice marks and comments', () => {
    const source = [
      'thief: Fine.',
      'you: Fine.',
      'theif: Fine.',
      '* [Ask] rena: What?',
      '  * (asked) renna: What?',
      '- else:',
      '// nobdy: a comment',
      'Note: plain narration',
    ].join('\n');
    expect(checkStory('test', source, assets)).toEqual([
      { story: 'test', line: 3, problem: expect.stringContaining('"theif:" isn\'t a speaker') },
      { story: 'test', line: 5, problem: expect.stringContaining('"renna:"') },
    ]);
  });
});

describe('parseSpeaker', () => {
  it('splits off a character or the player', () => {
    expect(parseSpeaker('thief: You\'re late.', assets)).toEqual({ speaker: 'thief', text: 'You\'re late.' });
    expect(parseSpeaker('you: Who are you?', assets)).toEqual({ speaker: 'you', text: 'Who are you?' });
    expect(parseSpeaker('thief:no space', assets)).toEqual({ speaker: 'thief', text: 'no space' });
  });

  it('leaves narration and unknown names whole', () => {
    expect(parseSpeaker('The fire crackles.', assets)).toEqual({ speaker: null, text: 'The fire crackles.' });
    expect(parseSpeaker('Note: it rains.', assets)).toEqual({ speaker: null, text: 'Note: it rains.' });
    expect(parseSpeaker('nobody: hi', assets)).toEqual({ speaker: null, text: 'nobody: hi' });
  });
});
