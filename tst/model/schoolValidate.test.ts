import { describe, expect, it } from 'vitest';
import { checkSchoolData } from '../../src/model/schoolValidate';
import { when } from '../../src/model/conditions';
import type { SchoolData } from '../../src/model/school';

/** A hangout scene that gives bond, as every hangout without a star must. */
const BOND = 'rena: Thanks.\n~ add_bond("rena", 1)';
/** A hangout that lights a star with Rena, which shows its rank-up. */
const RANK_UP = 'rena: Oh.\n~ rank_up("rena")';
const STORIES = {
  'rena-1': RANK_UP,
  rain: '',
  grudge: '',
  study: '',
  'rena-dishes': BOND,
  'rena-plain': BOND,
  'greet-rena': '',
  'place-cafeteria': '',
  briefing: '',
  lost: '',
};

const valid = (): SchoolData => ({
  items: { pie: { name: 'Pie', price: 5 } },
  locations: { cafeteria: { name: 'Cafeteria', background: 'bg' } },
  activities: {
    study: { name: 'Study', location: 'cafeteria', scene: 'study', when: when.gold(1) },
  },
  students: { rena: { location: 'cafeteria', available: when.band('cold'), greeting: 'greet-rena', gifts: { loved: ['pie'], hated: [] } } },
  hangouts: {
    'rena-dishes': { student: 'rena', scene: 'rena-dishes' },
    'rena-plain': { student: 'rena', scene: 'rena-plain', repeats: true },
    'rena-1': { student: 'rena', scene: 'rena-1', star: 'rena-1' },
  },
  stars: {
    'rena-1': { student: 'rena', name: 'One', hint: '', bond: 2, when: when.rank('charm', 2) },
    grudge: { student: 'rena', name: 'Grudge', hint: '', when: when.history('humiliated') },
  },
  events: {
    rain: { scene: 'rain' },
    grudge: { scene: 'grudge', star: 'grudge' },
  },
  briefing: 'briefing',
  lostDays: { away: 'lost' },
});

describe('checkSchoolData', () => {
  it('passes valid data', () => {
    expect(checkSchoolData(valid(), STORIES, ['backgrounds/bg'])).toEqual([]);
  });

  it('wants a description story for every place on the map', () => {
    const data = valid();
    data.locations.library = { name: 'Library', background: 'bg', map: [0.2, 1.5] };
    data.locations.cafeteria.map = [0.5, 0.5];
    data.locations.cafeteria.description = 'place-cafeteria';
    data.locations.town = { name: 'Town', background: 'bg', map: [0.5, 0.5], description: 'place-town' };
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'location "library": is on the map, so it needs a description story',
      'location "library": map spot must be fractions from 0 to 1',
      'location "town" description: no story "place-town" (add scripts/stories/place-town.ink)',
    ]);
  });

  it('finds missing IDs, stories and bad numbers', () => {
    const data = valid();
    data.activities.study.location = 'moon';
    data.students.rena.location = 'attic';
    data.students.rena.greeting = ' ';
    data.hangouts['rena-dishes'] = { student: 'witch', scene: 'rena-dishes', weight: 0 };
    data.stars['rena-1'].bond = -1;
    data.students.rena.gifts.hated.push('onion');
    data.stars['rena-1'].when = when.all(when.star('rena-0'), when.rank('charm', 6));
    data.events.rain.scene = 'storm';
    data.briefing = 'nothing';

    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'activity "study": no location "moon"',
      'student "rena": no location "attic"',
      'student "rena" greeting: needs a story',
      'student "rena" gifts: no item "onion"',
      'hangout "rena-dishes": no student "witch"',
      'hangout "rena-dishes": weight must be > 0',
      'event "rain": no story "storm" (add scripts/stories/storm.ink)',
      'star "rena-1": bond can\'t be negative',
      'star "rena-1": no star "rena-0"',
      'star "rena-1": rank must be 1-5',
      'the Friday briefing: no story "nothing" (add scripts/stories/nothing.ink)',
    ]);
  });

  it('finds lighting with a mood or FX that does not exist, and ambience that does not', () => {
    const data = valid();
    data.locations.cafeteria.lighting = { mood: 'dim', fx: ['candlelight'] };
    data.locations.cafeteria.ambience = [{ sound: 'crowd', volume: 0.3 }];
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'], undefined, ['crowd'])).toEqual([]);

    data.locations.cafeteria.lighting = { mood: 'murky', fx: ['candlelite'] };
    data.locations.cafeteria.ambience = [{ sound: 'crowds', volume: 2 }];
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'], undefined, ['crowd'])).toEqual([
      'location "cafeteria": no mood "murky"',
      'location "cafeteria": no FX "candlelite"',
      'location "cafeteria": no sound "crowds" in audio/sfx for its ambience',
      'location "cafeteria": ambience volume must be 0-1',
    ]);
  });

  it('finds a foreground image that does not exist', () => {
    const data = valid();
    data.locations.cafeteria.foreground = 'layers/vines';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg', 'layers/vines'])).toEqual([]);
    data.locations.cafeteria.foreground = 'curtains';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg', 'foregrounds/curtains'])).toEqual([]);

    data.locations.cafeteria.foreground = 'layers/vine';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'location "cafeteria": no foreground "layers/vine" (in images/foregrounds/, or any image key)',
    ]);
  });

  it('finds stars that need themselves', () => {
    const data = valid();
    data.stars['rena-2'] = { student: 'rena', name: 'Two', hint: '', when: when.star('rena-1') };
    data.hangouts['rena-2'] = { student: 'rena', scene: 'rena-1', star: 'rena-2' };
    data.stars['rena-1'].when = when.star('rena-2');
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'star "rena-1": needs itself (through the stars it needs), so it can never light',
      'star "rena-2": needs itself (through the stars it needs), so it can never light',
    ]);
  });

  it('wants every star lit by exactly one scene, with its student', () => {
    const data = valid();
    data.stars.lonely = { student: 'rena', name: 'Lonely', hint: '' };
    data.hangouts.twice = { student: 'rena', scene: 'rena-1', star: 'rena-1' };
    data.stars.witch = { student: 'witch', name: 'Witch', hint: '' };
    data.hangouts['witch-1'] = { student: 'rena', scene: 'rena-1', star: 'witch', repeats: true };
    const problems = checkSchoolData(data, STORIES, ['backgrounds/bg']);
    expect(problems).toContain('hangout "witch-1": lights witch, a star with witch, not rena');
    expect(problems).toContain('hangout "witch-1": plays when its star is ready, so it can\'t repeat or have a weight');
    expect(problems).toContain('star "rena-1": lit by more than one scene (hangout "rena-1", hangout "twice")');
    expect(problems).toContain('star "lonely": nothing lights it (a hangout or an event with star: "lonely")');
  });

  it('wants a rank-up in a hangout that lights a star, and nowhere else', () => {
    const data = valid();
    const stories = { ...STORIES, 'rena-1': 'rena: Oh.\n// ~ rank_up("rena") in a comment', rain: '~ rank_up("rena")', grudge: '~ rank_up("rena")' };
    expect(checkSchoolData(data, stories, ['backgrounds/bg'])).toEqual([
      'hangout "rena-1": rena-1.ink must show its rank-up: call rank_up("rena")',
      'event "rain": rain.ink calls rank_up("rena"), but only a hangout that lights a star with rena shows a rank-up',
      // an event that lights a star happens on its own: no rank-up
      'event "grudge": grudge.ink calls rank_up("rena"), but only a hangout that lights a star with rena shows a rank-up',
    ]);
  });

  it('wants every hangout without a star to give bond, and every student one that repeats', () => {
    const data = valid();
    expect(checkSchoolData(data, { ...STORIES, 'rena-dishes': 'rena: Hi.' }, ['backgrounds/bg'])).toEqual([
      'hangout "rena-dishes": rena-dishes.ink must give bond (add_bond)',
    ]);
    delete data.hangouts['rena-plain'];
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'student "rena": needs a hangout that repeats, for when the others are used up',
    ]);
  });

  it('finds events that light a star needing bond, or that are also rolled', () => {
    const data = valid();
    data.stars.grudge.bond = 1;
    data.events.grudge.weight = 2;
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'event "grudge": lights a star, so it happens as soon as it can: no always or weight',
      'event "grudge": lights grudge on its own, so that star can\'t need bond',
    ]);
  });

  it('checks scene music: songs that exist', () => {
    const data = valid();
    data.music = { star: 'theme', event: 'missing' };
    data.hangouts['rena-1'].music = 'theme';
    data.activities.study.music = 'gone';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'], ['theme'])).toEqual([
      'music for event scenes: no song "missing" in audio/music',
      'activity "study": no song "gone" in audio/music',
    ]);
  });

  it('finds items that stories give or take but do not exist', () => {
    expect(checkSchoolData(valid(), { ...STORIES, shop: '~ add_item("pie", 1)\n~ add_item("tart", 1)' }, ['backgrounds/bg'])).toEqual([
      'shop.ink: no item "tart"',
    ]);
  });

  it('finds student conditions where no student is involved', () => {
    const data = valid();
    data.events.rain.when = when.band('warm');
    data.activities.study.when = when.band('warm');
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'activity "study": "band" condition needs a student; none is involved here',
      'event "rain": "band" condition needs a student; none is involved here',
    ]);
  });
});
