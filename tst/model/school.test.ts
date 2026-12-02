import { describe, expect, it, vi } from 'vitest';
import { GameState } from '../../src/state/gameState';
import { newGameState } from '../../src/data/new-game';
import { timeOf } from '../../src/model/calendar';
import { when } from '../../src/model/conditions';
import { seededRoll } from '../../src/model/random';
import {
  applyEffects, eventFlag, checkedPlace, scriptedEvent, finishScene, giftEffect, giveGift, sceneMusic, sceneStory, usesSlot, openLocations, optionsAt, pickDayEvent, possibleEvents,
  hangoutBond, hangoutFlag, meetingFor, nextBond, pickHangout, possibleHangouts, readyAutoStar, readyStarOf, starStatus, studentsAt, type SchoolData,
} from '../../src/model/school';

const DATA: SchoolData = {
  items: { pie: { name: 'Pie', price: 5 } },
  locations: {
    cafeteria: { name: 'Cafeteria', background: 'bg' },
    library: { name: 'Library', background: 'bg' },
    town: { name: 'Town', background: 'bg', open: when.weekend() },
  },
  home: 'cafeteria',
  activities: {
    study: { name: 'Study', location: 'library', effects: [{ kind: 'stat', stat: 'wit', points: 2 }] },
    chat: { name: 'Chat', location: 'cafeteria', effects: [{ kind: 'stat', stat: 'charm', points: 1 }] },
  },
  students: {
    rena: { location: 'cafeteria', hangout: 'You hang out.', greeting: 'Hey.', gifts: { loved: ['pie'], hated: ['onion'] } },
    thief: { location: 'cafeteria', hangout: 'You hang out.', greeting: 'Hey.', gifts: { loved: [], hated: [] } },
    // only in town, and not on Sundays
    mage: { location: 'town', available: when.not(when.day('sun')), hangout: 'You hang out.', greeting: 'Hey.', gifts: { loved: [], hated: [] } },
  },
  hangouts: {
    'rena-dishes': { student: 'rena', scene: 'rena-dishes' },
    'rena-gossip': { student: 'rena', scene: 'rena-gossip', weight: 3, effects: [{ kind: 'gold', amount: 1 }] },
    'rena-late': { student: 'rena', scene: 'rena-late', when: when.week(2) },
  },
  stars: {
    'rena-1': { student: 'rena', name: 'First words', hint: '', scene: 'rena-1', bond: 0 },
    'rena-2': { student: 'rena', name: 'Study date', hint: '', scene: 'rena-2', when: when.star('rena-1'), bond: 2 },
    'thief-1': { student: 'thief', name: 'Grudge', hint: '', scene: 'thief-1', auto: true, when: when.history('humiliated') },
  },
  events: {
    rain: { name: 'Rain', scene: 'rain' },
    fair: { name: 'Fair', scene: 'fair', when: when.weekday(), weight: 3 },
    bell: { name: 'Bell', scene: 'bell', repeats: true },
  },
};

const fresh = () => new GameState(newGameState());

describe('where students are', () => {
  it('are always at their location while it is open and they are available', () => {
    const state = fresh();
    expect(studentsAt(DATA, 'cafeteria', state)).toEqual(['rena', 'thief']);
    expect(studentsAt(DATA, 'town', state)).toEqual(['mage']);
    state.setTime(timeOf(1, 'sun', 'morning'));
    expect(studentsAt(DATA, 'town', state)).toEqual([]);
    state.setTime(timeOf(1, 'mon', 'morning'));
    expect(studentsAt(DATA, 'town', state)).toEqual([]);
    expect(studentsAt(DATA, 'cafeteria', state)).toEqual(['rena', 'thief']);
  });
});

describe('seededRoll', () => {
  it('is repeatable, in [0, 1), and differs by key', () => {
    expect(seededRoll(5, 'a', 1)).toBe(seededRoll(5, 'a', 1));
    expect(seededRoll(5, 'a', 1)).not.toBe(seededRoll(5, 'a', 2));
    for (let i = 0; i < 200; i++) {
      const roll = seededRoll(i, 'x');
      expect(roll).toBeGreaterThanOrEqual(0);
      expect(roll).toBeLessThan(1);
    }
  });
});

describe('openLocations', () => {
  it('opens town on weekends only', () => {
    const state = fresh();
    expect(openLocations(DATA, state)).toEqual(['cafeteria', 'library', 'town']);
    state.setTime(timeOf(1, 'mon', 'morning'));
    expect(openLocations(DATA, state)).toEqual(['cafeteria', 'library']);
  });
});

describe('checkedPlace', () => {
  it('keeps an open place, and goes home from one that has closed or does not exist', () => {
    const state = fresh();
    expect(checkedPlace(DATA, state, 'library')).toBe('library');
    state.setTime(timeOf(1, 'mon', 'afternoon'));
    expect(checkedPlace(DATA, state, 'town')).toBe('cafeteria');
    expect(checkedPlace(DATA, state, 'moon')).toBe('cafeteria');
  });
});

describe('optionsAt', () => {
  it('offers each student here, without saying whether a star is ready, then activities', () => {
    const state = fresh();
    expect(readyStarOf(DATA, 'rena', state)).toBe('rena-1');
    state.addDisposition('thief', -8);
    expect(optionsAt(DATA, 'cafeteria', state)).toEqual([
      { kind: 'hangout', student: 'rena' },
      { kind: 'hangout', student: 'thief' },
      { kind: 'activity', activity: 'chat' },
    ]);
  });
});

describe('meetingFor', () => {
  it('says a hangout is coming when no star is ready', () => {
    const state = fresh();
    state.lightStar('rena-1');
    expect(meetingFor(DATA, 'rena', state)).toEqual({ student: 'rena' });
  });

  it('says a star is coming once it is ready', () => {
    const state = fresh();
    state.lightStar('rena-1');
    state.addBond('rena', 2);
    expect(meetingFor(DATA, 'rena', state)).toEqual({ student: 'rena', star: 'rena-2' });
  });

  it('says why a Cold or Hostile student refuses, unless a star is ready', () => {
    const state = fresh();
    state.lightStar('rena-1');
    state.addDisposition('rena', -3);
    state.addDisposition('thief', -8);
    expect(meetingFor(DATA, 'rena', state)).toEqual({ student: 'rena', refused: 'cold' });
    expect(meetingFor(DATA, 'thief', state)).toEqual({ student: 'thief', refused: 'hostile' });
    state.addBond('rena', 2);
    expect(meetingFor(DATA, 'rena', state)).toEqual({ student: 'rena', star: 'rena-2' });
  });
});

describe('stars', () => {
  it('are dim, ready once their conditions and bond are met, then lit', () => {
    const state = fresh();
    expect(starStatus(DATA, 'rena-1', state)).toBe('ready');
    expect(starStatus(DATA, 'rena-2', state)).toBe('dim');
    state.lightStar('rena-1');
    expect(starStatus(DATA, 'rena-2', state)).toBe('dim');
    state.addBond('rena', 2);
    expect(starStatus(DATA, 'rena-2', state)).toBe('ready');
    state.lightStar('rena-2');
    expect(starStatus(DATA, 'rena-2', state)).toBe('lit');
  });

  it('finds the star a hangout will play, never an auto star', () => {
    const state = fresh();
    expect(readyStarOf(DATA, 'rena', state)).toBe('rena-1');
    state.addHistory('thief', 'humiliated');
    expect(readyStarOf(DATA, 'thief', state)).toBeUndefined();
    expect(readyAutoStar(DATA, state)).toBe('thief-1');
  });

  it('finds the bond the next star needs', () => {
    const state = fresh();
    expect(nextBond(DATA, 'rena', state)).toBe(0);
    state.lightStar('rena-1');
    expect(nextBond(DATA, 'rena', state)).toBe(2);
    state.lightStar('rena-2');
    expect(nextBond(DATA, 'rena', state)).toBeUndefined();
    expect(nextBond(DATA, 'thief', state)).toBeUndefined();
  });
});

describe('hangouts', () => {
  it('give one more bond with Warm students', () => {
    expect(hangoutBond(0)).toBe(1);
    expect(hangoutBond(3)).toBe(2);
  });

  it('play a ready star first', () => {
    expect(pickHangout(DATA, 'rena', fresh(), 0)).toEqual({ kind: 'star', star: 'rena-1' });
  });

  it('then an unplayed hangout by weight, the same for the same roll', () => {
    const state = fresh();
    state.lightStar('rena-1');
    expect(possibleHangouts(DATA, 'rena', state)).toEqual(['rena-dishes', 'rena-gossip']);
    // dishes 1, gossip 3: rolls split 0-0.25, 0.25-1
    expect(pickHangout(DATA, 'rena', state, 0.1)).toEqual({ kind: 'hangout', student: 'rena', hangout: 'rena-dishes' });
    expect(pickHangout(DATA, 'rena', state, 0.5)).toEqual({ kind: 'hangout', student: 'rena', hangout: 'rena-gossip' });
    state.setFlag(hangoutFlag('rena-gossip'), true);
    expect(possibleHangouts(DATA, 'rena', state)).toEqual(['rena-dishes']);
  });

  it('then the plain hangout once every hangout has played', () => {
    const state = fresh();
    state.lightStar('rena-1');
    state.setFlag(hangoutFlag('rena-dishes'), true);
    state.setFlag(hangoutFlag('rena-gossip'), true);
    expect(pickHangout(DATA, 'rena', state, 0.5)).toEqual({ kind: 'hangout', student: 'rena' });
  });
});

describe('events', () => {
  it('only offers events whose conditions hold and that have not happened', () => {
    const state = fresh();
    expect(possibleEvents(DATA, state)).toEqual(['rain', 'bell']);
    state.setFlag(eventFlag('rain'), true);
    state.setFlag(eventFlag('bell'), true);
    expect(possibleEvents(DATA, state)).toEqual(['bell']);
  });

  it('picks nothing above the chance, else by weight', () => {
    const state = fresh();
    state.setTime(timeOf(1, 'mon', 'morning'));
    expect(pickDayEvent(DATA, state, [0.5, 0], 0.4)).toBeUndefined();
    // rain 1, fair 3, bell 1: rolls split 0-0.2, 0.2-0.8, 0.8-1
    expect(pickDayEvent(DATA, state, [0.1, 0.1], 0.4)).toBe('rain');
    expect(pickDayEvent(DATA, state, [0.1, 0.5], 0.4)).toBe('fair');
    expect(pickDayEvent(DATA, state, [0.1, 0.9], 0.4)).toBe('bell');
  });
});

describe('scripted events', () => {
  const data: SchoolData = {
    ...DATA,
    events: { ...DATA.events, opening: { name: 'Opening', scene: 'opening', always: true, when: when.week(1) } },
  };

  it('happen without a roll, ahead of random events, until they have happened', () => {
    const state = fresh();
    expect(scriptedEvent(data, state)).toBe('opening');
    expect(pickDayEvent(data, state, [0.99, 0])).toBe('opening');
    state.setFlag(eventFlag('opening'), true);
    expect(pickDayEvent(data, state, [0.1, 0.1])).toBe('rain');
  });
});

describe('applyEffects', () => {
  it('changes the state and reports rank and band changes', () => {
    const state = fresh();
    state.addStat('wit', 3);
    state.addDisposition('rena', 1);
    const changes = applyEffects(state, [
      { kind: 'stat', stat: 'wit', points: 2 },
      { kind: 'disposition', amount: 1 },
      { kind: 'gold', amount: 5 },
      { kind: 'item', item: 'pie', amount: 1 },
      { kind: 'flag', flag: 'helped' },
      { kind: 'intel', intel: 'rules' },
    ], 'rena');

    expect(changes).toEqual([
      { kind: 'stat', stat: 'wit', points: 2, rankBefore: 1, rankAfter: 2 },
      { kind: 'disposition', student: 'rena', amount: 1, bandBefore: 'neutral', bandAfter: 'warm' },
      { kind: 'gold', amount: 5 },
      { kind: 'item', item: 'pie', amount: 1 },
      { kind: 'intel', intel: 'rules' },
    ]);
    expect(state.flag('helped')).toBe(true);
    expect(state.items('pie')).toBe(1);
  });

  it("carries an effect's line onto what it did", () => {
    const state = fresh();
    expect(applyEffects(state, [
      { kind: 'stat', stat: 'nerve', points: 2, line: 'Braver.' },
      { kind: 'disposition', amount: -1, line: "thief: I won't forget this." },
    ], 'thief')).toEqual([
      { kind: 'stat', stat: 'nerve', points: 2, rankBefore: 1, rankAfter: 1, line: 'Braver.' },
      { kind: 'disposition', student: 'thief', amount: -1, bandBefore: 'neutral', bandAfter: 'neutral', line: "thief: I won't forget this." },
    ]);
  });

  it('records history for the student involved', () => {
    const state = fresh();
    expect(applyEffects(state, [{ kind: 'history', event: 'spared' }], 'rena')).toEqual([
      { kind: 'history', student: 'rena', event: 'spared' },
    ]);
    expect(state.hasHistory('rena', 'spared')).toBe(true);
  });

  it('loses the next slots of the week', () => {
    const state = fresh();
    state.setTime(9);
    expect(applyEffects(state, [{ kind: 'loseSlots', count: 3 }])).toEqual([{ kind: 'loseSlots', times: [10, 11] }]);
    expect(state.calendar.lostSlots).toEqual([10, 11]);
  });

  it('skips student effects with no student, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const state = fresh();
    expect(applyEffects(state, [{ kind: 'disposition', amount: 1 }])).toEqual([]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('names intel after the student involved', () => {
    const state = fresh();
    expect(applyEffects(state, [{ kind: 'intel', intel: 'deck', ofStudent: true }], 'thief')).toEqual([
      { kind: 'intel', intel: 'deck:thief' },
    ]);
    expect(state.knowsIntel('deck:thief')).toBe(true);
  });

  it('does not report intel already known', () => {
    const state = fresh();
    state.learnIntel('rules');
    expect(applyEffects(state, [{ kind: 'intel', intel: 'rules' }])).toEqual([]);
  });
});

describe('giftEffect', () => {
  it('is +2 loved, -2 hated, +1 otherwise', () => {
    const rena = DATA.students.rena;
    expect(giftEffect(rena, 'pie')).toBe(2);
    expect(giftEffect(rena, 'onion')).toBe(-2);
    expect(giftEffect(rena, 'tea')).toBe(1);
  });
});

describe('giveGift', () => {
  it('uses up the item and moves disposition', () => {
    const state = fresh();
    state.addItem('pie', 1);
    expect(giveGift(DATA, state, 'rena', 'pie')).toEqual([
      { kind: 'item', item: 'pie', amount: -1 },
      { kind: 'disposition', student: 'rena', amount: 2, bandBefore: 'neutral', bandAfter: 'warm', line: 'rena: I love it!' },
    ]);
    expect(state.items('pie')).toBe(0);
    expect(giveGift(DATA, state, 'rena', 'pie')).toEqual([]);
  });
});

describe('scenes', () => {
  it('finds the story a scene plays, and whether it uses the slot', () => {
    expect(sceneStory(DATA, { kind: 'star', star: 'rena-1' })).toBe('rena-1');
    expect(sceneStory(DATA, { kind: 'event', event: 'rain' })).toBe('rain');
    expect(sceneStory(DATA, { kind: 'activity', activity: 'study' })).toBeUndefined();
    expect(sceneStory(DATA, { kind: 'hangout', student: 'rena', hangout: 'rena-dishes' })).toBe('rena-dishes');
    expect(sceneStory(DATA, { kind: 'hangout', student: 'rena' })).toBeUndefined();
    expect(usesSlot(DATA, { kind: 'hangout', student: 'rena' })).toBe(true);
    expect(usesSlot(DATA, { kind: 'star', star: 'rena-1' })).toBe(true);
    expect(usesSlot(DATA, { kind: 'star', star: 'thief-1' })).toBe(false);
    expect(usesSlot(DATA, { kind: 'event', event: 'rain' })).toBe(false);
    expect(usesSlot(DATA, { kind: 'activity', activity: 'study' })).toBe(true);
  });

  it("starts a scene with its own song, else its kind's, else none", () => {
    const data: SchoolData = {
      ...DATA,
      music: { star: 'stars', event: 'events' },
      events: { ...DATA.events, fair: { ...DATA.events.fair, music: 'fanfare' } },
    };
    expect(sceneMusic(data, { kind: 'star', star: 'rena-1' })).toBe('stars');
    expect(sceneMusic(data, { kind: 'event', event: 'fair' })).toBe('fanfare');
    expect(sceneMusic(data, { kind: 'event', event: 'rain' })).toBe('events');
    expect(sceneMusic(data, { kind: 'hangout', student: 'rena', hangout: 'rena-dishes' })).toBeUndefined();
    expect(sceneMusic(DATA, { kind: 'star', star: 'rena-1' })).toBeUndefined();
  });

  it('lights a star and applies its effects for its student', () => {
    const data: SchoolData = {
      ...DATA,
      stars: { ...DATA.stars, 'rena-1': { ...DATA.stars['rena-1'], effects: [{ kind: 'disposition', amount: 2 }] } },
    };
    const state = fresh();
    expect(finishScene(data, state, { kind: 'star', star: 'rena-1' })).toEqual([
      { kind: 'star', star: 'rena-1' },
      { kind: 'disposition', student: 'rena', amount: 2, bandBefore: 'neutral', bandAfter: 'warm' },
    ]);
    expect(state.hasStar('rena-1')).toBe(true);
  });

  it('resets bond when a star that needs bond lights, and not otherwise', () => {
    const state = fresh();
    state.addBond('rena', 3);
    finishScene(DATA, state, { kind: 'star', star: 'rena-2' });
    expect(state.bond('rena')).toBe(0);
    state.addBond('thief', 3);
    finishScene(DATA, state, { kind: 'star', star: 'thief-1' });
    expect(state.bond('thief')).toBe(3);
  });

  it('marks an event as having happened', () => {
    const data: SchoolData = { ...DATA, events: { ...DATA.events, rain: { ...DATA.events.rain, effects: [{ kind: 'gold', amount: 3 }] } } };
    const state = fresh();
    expect(finishScene(data, state, { kind: 'event', event: 'rain' })).toEqual([{ kind: 'gold', amount: 3 }]);
    expect(possibleEvents(data, state)).not.toContain('rain');
  });

  it('applies an activity', () => {
    const state = fresh();
    expect(finishScene(DATA, state, { kind: 'activity', activity: 'study' })).toEqual([
      { kind: 'stat', stat: 'wit', points: 2, rankBefore: 1, rankAfter: 1 },
    ]);
  });

  it('marks a hangout story as played and applies its effects, leaving its bond to ink', () => {
    const state = fresh();
    state.lightStar('rena-1');
    expect(finishScene(DATA, state, { kind: 'hangout', student: 'rena', hangout: 'rena-gossip' })).toEqual([
      { kind: 'gold', amount: 1 },
    ]);
    expect(state.flag(hangoutFlag('rena-gossip'))).toBe(true);
    expect(state.bond('rena')).toBe(0);
  });

  it('gives the plain hangout its bond', () => {
    const state = fresh();
    expect(finishScene(DATA, state, { kind: 'hangout', student: 'rena' })).toEqual([
      { kind: 'bond', student: 'rena', amount: 1 },
    ]);
  });
});
