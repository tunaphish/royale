import { describe, expect, it } from 'vitest';
import { checkSchoolData } from '../../src/model/schoolValidate';
import { when } from '../../src/model/conditions';
import type { SchoolData } from '../../src/model/school';

const valid = (): SchoolData => ({
  items: { pie: { name: 'Pie', price: 5 } },
  locations: { cafeteria: { name: 'Cafeteria', background: 'bg' } },
  home: 'cafeteria',
  activities: {
    'hang-out': {
      name: 'Hang out',
      location: 'cafeteria',
      when: when.gold(1),
      effects: [{ kind: 'stat', stat: 'charm', points: 1 }],
    },
  },
  students: { rena: { location: 'cafeteria', available: when.band('cold'), hangout: 'You hang out.', greeting: 'Hey.', gifts: { loved: ['pie'], hated: [] } } },
  hangouts: { 'rena-dishes': { student: 'rena', scene: 'rena-dishes', effects: [{ kind: 'bond', amount: 1 }] } },
  stars: { 'rena-1': { student: 'rena', name: 'One', hint: '', scene: 'rena-1', bond: 2, when: when.rank('charm', 2) } },
  events: { rain: { name: 'Rain', scene: 'rain' } },
});

describe('checkSchoolData', () => {
  it('passes valid data', () => {
    expect(checkSchoolData(valid(), ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([]);
  });

  it('finds missing IDs, stories and bad numbers', () => {
    const data = valid();
    data.activities['hang-out'].location = 'moon';
    data.students.rena.location = 'attic';
    data.students.rena.hangout = ' ';
    data.students.rena.greeting = '';
    data.hangouts['rena-dishes'] = { student: 'witch', scene: 'rena-dishes', weight: 0 };
    data.stars['rena-1'].bond = -1;
    data.students.rena.gifts.hated.push('onion');
    data.stars['rena-1'].when = when.all(when.star('rena-0'), when.rank('charm', 6));
    data.events.rain.effects = [{ kind: 'item', item: 'umbrella', amount: 1 }];

    expect(checkSchoolData(data, ['rena-1', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'activity "hang-out": no location "moon"',
      'student "rena": no location "attic"',
      'student "rena": needs a hangout line',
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
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([]);

    data.locations.cafeteria.lighting = { mood: 'murky', fx: ['candlelite'] };
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'location "cafeteria": no mood "murky"',
      'location "cafeteria": no FX "candlelite"',
    ]);
  });

  it('needs a home that exists and is always open', () => {
    const data = valid();
    data.home = 'attic';
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual(['home: no location "attic"']);
    data.home = 'cafeteria';
    data.locations.cafeteria.open = when.weekend();
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'home "cafeteria" must always be open (no "open" condition)',
    ]);
  });

  it('finds a foreground image that does not exist', () => {
    const data = valid();
    data.locations.cafeteria.foreground = 'layers/vines';
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg', 'layers/vines'])).toEqual([]);
    data.locations.cafeteria.foreground = 'curtains';
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg', 'foregrounds/curtains'])).toEqual([]);

    data.locations.cafeteria.foreground = 'layers/vine';
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'location "cafeteria": no foreground "layers/vine" (in images/foregrounds/, or any image key)',
    ]);
  });

  it('finds stars that need themselves', () => {
    const data = valid();
    data.stars['rena-2'] = { student: 'rena', name: 'Two', hint: '', scene: 'rena-1', when: when.star('rena-1') };
    data.stars['rena-1'].when = when.star('rena-2');
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'star "rena-1": needs itself (through the stars it needs), so it can never light',
      'star "rena-2": needs itself (through the stars it needs), so it can never light',
    ]);
  });

  it('finds auto stars that need bond', () => {
    const data = valid();
    data.stars['rena-1'].auto = true;
    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'star "rena-1": auto stars don\'t play on hangouts, so they can\'t need bond',
    ]);
  });

  it('finds student conditions and effects where no student is involved', () => {
    const data = valid();
    data.events.rain.when = when.band('warm');
    data.events.rain.effects = [{ kind: 'disposition', amount: 1 }];
    data.activities['hang-out'].when = when.band('warm');
    data.activities['hang-out'].effects = [{ kind: 'disposition', amount: 1 }];

    expect(checkSchoolData(data, ['rena-1', 'rain', 'rena-dishes'], ['backgrounds/bg'])).toEqual([
      'activity "hang-out": "band" condition needs a student; none is involved here',
      'activity "hang-out": "disposition" effect needs a student; none is involved here',
      'event "rain": "band" condition needs a student; none is involved here',
      'event "rain": "disposition" effect needs a student; none is involved here',
    ]);
  });
});
