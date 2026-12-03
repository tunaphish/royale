import { describe, expect, it } from 'vitest';
import { checkSchoolData } from '../../src/model/schoolValidate';
import { when } from '../../src/model/conditions';
import type { SchoolData } from '../../src/model/school';

/** A hangout scene that gives bond, as every hangout must. */
const BOND = 'rena: Thanks.\n~ add_bond("rena", 1)';
/** A star scene lit with a student, which shows its rank-up. */
const RANK_UP = 'rena: Oh.\n~ rank_up("rena")';
const STORIES = { 'rena-1': RANK_UP, rain: '', 'rena-dishes': BOND, 'rena-plain': BOND };

const valid = (): SchoolData => ({
  items: { pie: { name: 'Pie', price: 5 } },
  locations: { cafeteria: { name: 'Cafeteria', background: 'bg' } },
  activities: {
    'hang-out': {
      name: 'Hang out',
      location: 'cafeteria',
      // free: no scene needed, so its rewards are data effects
      free: true,
      when: when.gold(1),
      effects: [{ kind: 'stat', stat: 'charm', points: 1 }],
    },
  },
  students: { rena: { location: 'cafeteria', available: when.band('cold'), hangout: 'rena-plain', greeting: 'Hey.', gifts: { loved: ['pie'], hated: [] } } },
  hangouts: { 'rena-dishes': { student: 'rena', scene: 'rena-dishes', gives: ['bond'] } },
  stars: { 'rena-1': { student: 'rena', name: 'One', hint: '', scene: 'rena-1', bond: 2, when: when.rank('charm', 2) } },
  events: { rain: { name: 'Rain', scene: 'rain' } },
});

describe('checkSchoolData', () => {
  it('passes valid data', () => {
    expect(checkSchoolData(valid(), STORIES, ['backgrounds/bg'])).toEqual([]);
  });

  it('wants a description for every place on the map', () => {
    const data = valid();
    data.locations.library = { name: 'Library', background: 'bg', map: [0.2, 1.5] };
    data.locations.cafeteria.map = [0.5, 0.5];
    data.locations.cafeteria.description = 'Busy.';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'location "library": is on the map, so it needs a description',
      'location "library": map spot must be fractions from 0 to 1',
    ]);
  });

  it('wants a scene for every activity that uses the day', () => {
    const data = valid();
    data.activities['hang-out'].free = false;
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toContain(
      'activity "hang-out": uses the day, so it needs a scene (only free activities, like the shop, have none)',
    );
  });

  it('finds missing IDs, stories and bad numbers', () => {
    const data = valid();
    data.activities['hang-out'].location = 'moon';
    data.students.rena.location = 'attic';
    data.students.rena.hangout = ' ';
    data.students.rena.greeting = '';
    data.hangouts['rena-dishes'] = { student: 'witch', scene: 'rena-dishes', gives: ['bond'], weight: 0 };
    data.stars['rena-1'].bond = -1;
    data.students.rena.gifts.hated.push('onion');
    data.stars['rena-1'].when = when.all(when.star('rena-0'), when.rank('charm', 6));
    data.events.rain.effects = [{ kind: 'item', item: 'umbrella', amount: 1 }];

    expect(checkSchoolData(data, { 'rena-1': RANK_UP, 'rena-dishes': BOND }, ['backgrounds/bg'])).toEqual([
      'activity "hang-out": no location "moon"',
      'student "rena": no location "attic"',
      'student "rena": needs a hangout story',
      'student "rena": needs a greeting',
      'student "rena" gifts: no item "onion"',
      'star "rena-1": bond can\'t be negative',
      'star "rena-1": no star "rena-0"',
      'star "rena-1": rank must be 1-5',
      'hangout "rena-dishes": no student "witch"',
      'hangout "rena-dishes": weight must be > 0',
      'event "rain": no item "umbrella"',
      'event "rain": no story "rain" (add scripts/stories/rain.ink)',
    ]);
  });

  it('finds lighting with a mood or FX that does not exist', () => {
    const data = valid();
    data.locations.cafeteria.lighting = { mood: 'dim', fx: ['candlelight'] };
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([]);

    data.locations.cafeteria.lighting = { mood: 'murky', fx: ['candlelite'] };
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'location "cafeteria": no mood "murky"',
      'location "cafeteria": no FX "candlelite"',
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
    data.stars['rena-2'] = { student: 'rena', name: 'Two', hint: '', scene: 'rena-1', when: when.star('rena-1') };
    data.stars['rena-1'].when = when.star('rena-2');
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'star "rena-1": needs itself (through the stars it needs), so it can never light',
      'star "rena-2": needs itself (through the stars it needs), so it can never light',
    ]);
  });

  it('wants rewards given in the scene, and listed in gives', () => {
    const data = valid();
    data.events.rain.effects = [{ kind: 'gold', amount: 5 }];
    data.activities['hang-out'].gives = ['stat'];
    data.stars['rena-1'].gives = ['gold'];
    const stories = { ...STORIES, 'rena-1': `${RANK_UP}\n~ add_stat("wit", 1)\n// ~ add_gold(3) in a comment`, rain: '' };
    expect(checkSchoolData(data, stories, ['backgrounds/bg'])).toEqual([
      'activity "hang-out": "gives" is for rewards a scene gives in ink, and this has no scene',
      'star "rena-1": gives gold, but rena-1.ink never calls add_gold',
      'star "rena-1": rena-1.ink calls add_stat; list "stat" in gives',
      'event "rain": a gold reward goes in its scene: call add_gold in rain.ink and list "gold" in gives',
    ]);
  });

  it('wants a rank-up in the scene of a star lit with a student, and nowhere else', () => {
    const data = valid();
    const stories = { ...STORIES, 'rena-1': 'rena: Oh.\n// ~ rank_up("rena") in a comment', rain: '~ rank_up("rena")' };
    expect(checkSchoolData(data, stories, ['backgrounds/bg'])).toEqual([
      'star "rena-1": rena-1.ink must show its rank-up: call rank_up("rena")',
      'event "rain": rain.ink calls rank_up("rena"), but only a star lit with rena shows a rank-up',
    ]);
    // an auto star lights on its own, like an event: no rank-up
    data.stars['rena-1'].auto = true;
    delete data.stars['rena-1'].bond;
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'star "rena-1": rena-1.ink calls rank_up("rena"), but only a star lit with rena shows a rank-up',
    ]);
  });

  it('wants the plain hangout story to exist and give bond', () => {
    const data = valid();
    expect(checkSchoolData(data, { ...STORIES, 'rena-plain': 'rena: Hi.' }, ['backgrounds/bg'])).toEqual([
      'student "rena" hangout: rena-plain.ink must give bond (add_bond)',
    ]);
    data.students.rena.hangout = 'rena-gone';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'student "rena" hangout: no story "rena-gone" (add scripts/stories/rena-gone.ink)',
    ]);
  });

  it('wants every hangout to give bond', () => {
    const data = valid();
    data.hangouts['rena-dishes'].gives = [];
    expect(checkSchoolData(data, { ...STORIES, 'rena-dishes': 'rena: Hi.' }, ['backgrounds/bg'])).toEqual([
      'hangout "rena-dishes": every hangout gives bond (add_bond in its scene, "bond" in gives)',
    ]);
  });

  it('finds auto stars that need bond', () => {
    const data = valid();
    data.stars['rena-1'].auto = true;
    expect(checkSchoolData(data, { ...STORIES, 'rena-1': '' }, ['backgrounds/bg'])).toEqual([
      'star "rena-1": auto stars don\'t play on hangouts, so they can\'t need bond',
    ]);
  });

  it('checks scene music: songs that exist, and only with a scene', () => {
    const data = valid();
    data.music = { star: 'theme', event: 'missing' };
    data.stars['rena-1'].music = 'theme';
    data.activities['hang-out'].music = 'theme';
    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'], ['theme'])).toEqual([
      'music for event scenes: no song "missing" in audio/music',
      'activity "hang-out": "music" is for a scene\'s song, and this has no scene',
    ]);
  });

  it('finds student conditions and effects where no student is involved', () => {
    const data = valid();
    data.events.rain.when = when.band('warm');
    data.events.rain.effects = [{ kind: 'disposition', amount: 1 }];
    data.activities['hang-out'].when = when.band('warm');
    data.activities['hang-out'].effects = [{ kind: 'disposition', amount: 1 }];

    expect(checkSchoolData(data, STORIES, ['backgrounds/bg'])).toEqual([
      'activity "hang-out": "band" condition needs a student; none is involved here',
      'activity "hang-out": "disposition" effect needs a student; none is involved here',
      'event "rain": "band" condition needs a student; none is involved here',
      'event "rain": "disposition" effect needs a student; none is involved here',
    ]);
  });
});
