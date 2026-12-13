import { describe, expect, it, vi } from 'vitest';
import { GameState } from '../../src/state/gameState';
import { newGameState } from '../../src/data/new-game';
import { timeOf } from '../../src/model/calendar';
import { when } from '../../src/model/conditions';
import { seededRoll } from '../../src/model/random';
import {
  ON_MAP, applyEffects, eventFlag, checkedPlace, scriptedEvent, finishScene, giftEffect, giveGift, sceneMusic, sceneOf, sceneStar, sceneStudent, usesSlot, openLocations, optionsAt, pickDayEvent, possibleEvents,
  hangoutFlag, meetingFor, nextBond, pickHangout, possibleHangouts, readyStarOf, starEvent, starStatus, studentsAt, type SchoolData,
} from '../../src/model/school';

const DATA: SchoolData = {
  items: { pie: { name: 'Pie', price: 5 } },
  locations: {
    cafeteria: { name: 'Cafeteria', background: 'bg' },
    library: { name: 'Library', background: 'bg' },
    town: { name: 'Town', background: 'bg', open: when.weekend() },
  },
  activities: {
    study: { name: 'Study', location: 'library', scene: 'study' },
    chat: { name: 'Chat', location: 'cafeteria', scene: 'chat' },
    shop: { name: 'Shop', location: 'cafeteria', scene: 'shop', free: true },
  },
  students: {
    rena: { location: 'cafeteria', greeting: 'greet-rena', gifts: { loved: ['pie'], hated: ['onion'] } },
    thief: { location: 'cafeteria', greeting: 'greet-thief', gifts: { loved: [], hated: [] } },
    // only in town, and not on Sundays
    mage: { location: 'town', available: when.not(when.day('sun')), greeting: 'greet-mage', gifts: { loved: [], hated: [] } },
  },
  hangouts: {
    'rena-dishes': { student: 'rena', scene: 'rena-dishes' },
    'rena-gossip': { student: 'rena', scene: 'rena-gossip', weight: 3 },
    'rena-late': { student: 'rena', scene: 'rena-late', when: when.week(2) },
    'rena-plain': { student: 'rena', scene: 'rena-plain', repeats: true },
    'rena-1': { student: 'rena', scene: 'rena-1', star: 'rena-1' },
    'rena-2': { student: 'rena', scene: 'rena-2', star: 'rena-2' },
  },
  stars: {
    'rena-1': { student: 'rena', name: 'First words', hint: '', bond: 0 },
    'rena-2': { student: 'rena', name: 'Study date', hint: '', when: when.star('rena-1'), bond: 2 },
    'thief-1': { student: 'thief', name: 'Grudge', hint: '', when: when.history('humiliated') },
  },
  events: {
    rain: { scene: 'rain' },
    fair: { scene: 'fair', when: when.weekday(), weight: 3 },
    bell: { scene: 'bell', repeats: true },
    grudge: { scene: 'thief-1', star: 'thief-1' },
  },
  briefing: 'briefing',
  lostDays: { away: 'lost' },
};

const fresh = () => new GameState(newGameState());

describe('where students are', () => {
  it('are always at their location while it is open and they are available', () => {
    const state = fresh();
    expect(studentsAt(DATA, 'cafeteria', state)).toEqual(['rena', 'thief']);
    expect(studentsAt(DATA, 'town', state)).toEqual(['mage']);
    state.setTime(timeOf(1, 'sun', 'day'));
    expect(studentsAt(DATA, 'town', state)).toEqual([]);
    state.setTime(timeOf(1, 'mon', 'day'));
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
    state.setTime(timeOf(1, 'mon', 'day'));
    expect(openLocations(DATA, state)).toEqual(['cafeteria', 'library']);
  });
});

describe('checkedPlace', () => {
  it('keeps an open place, and goes to the map from one that has closed or does not exist', () => {
    const state = fresh();
    expect(checkedPlace(DATA, state, 'library')).toBe('library');
    state.setTime(timeOf(1, 'mon', 'day'));
    expect(checkedPlace(DATA, state, 'town')).toBe(ON_MAP);
    expect(checkedPlace(DATA, state, 'moon')).toBe(ON_MAP);
    expect(checkedPlace(DATA, state, ON_MAP)).toBe(ON_MAP);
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
      { kind: 'activity', activity: 'shop' },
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

  it('finds the star a hangout will light, never one an event lights', () => {
    const state = fresh();
    expect(readyStarOf(DATA, 'rena', state)).toBe('rena-1');
    state.addHistory('thief', 'humiliated');
    expect(readyStarOf(DATA, 'thief', state)).toBeUndefined();
    expect(starEvent(DATA, state)).toBe('grudge');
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
  it('play the one that lights a ready star first', () => {
    expect(pickHangout(DATA, 'rena', fresh(), 0)).toEqual({ kind: 'hangout', hangout: 'rena-1' });
  });

  it('then an unplayed hangout by weight, the same for the same roll', () => {
    const state = fresh();
    state.lightStar('rena-1');
    expect(possibleHangouts(DATA, 'rena', state)).toEqual(['rena-dishes', 'rena-gossip']);
    // dishes 1, gossip 3: rolls split 0-0.25, 0.25-1
    expect(pickHangout(DATA, 'rena', state, 0.1)).toEqual({ kind: 'hangout', hangout: 'rena-dishes' });
    expect(pickHangout(DATA, 'rena', state, 0.5)).toEqual({ kind: 'hangout', hangout: 'rena-gossip' });
    state.setFlag(hangoutFlag('rena-gossip'), true);
    expect(possibleHangouts(DATA, 'rena', state)).toEqual(['rena-dishes']);
  });

  it('then the one that repeats once every other has played', () => {
    const state = fresh();
    state.lightStar('rena-1');
    state.setFlag(hangoutFlag('rena-dishes'), true);
    state.setFlag(hangoutFlag('rena-gossip'), true);
    expect(possibleHangouts(DATA, 'rena', state)).toEqual(['rena-plain']);
    expect(pickHangout(DATA, 'rena', state, 0.5)).toEqual({ kind: 'hangout', hangout: 'rena-plain' });
    state.setFlag(hangoutFlag('rena-plain'), true);
    expect(pickHangout(DATA, 'rena', state, 0.5)).toEqual({ kind: 'hangout', hangout: 'rena-plain' });
  });

  it('play nothing for a student with none', () => {
    expect(pickHangout(DATA, 'mage', fresh(), 0.5)).toBeUndefined();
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
    state.setTime(timeOf(1, 'mon', 'day'));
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
    events: { ...DATA.events, opening: { scene: 'opening', always: true, when: when.week(1) } },
  };

  it('happen without a roll, ahead of random events, until they have happened', () => {
    const state = fresh();
    expect(scriptedEvent(data, state)).toBe('opening');
    expect(pickDayEvent(data, state, [0.99, 0])).toBe('opening');
    state.setFlag(eventFlag('opening'), true);
    expect(pickDayEvent(data, state, [0.1, 0.1])).toBe('rain');
  });

  it('include events that light a star, once it is ready, never rolled', () => {
    const state = fresh();
    expect(possibleEvents(DATA, state)).not.toContain('grudge');
    state.addHistory('thief', 'humiliated');
    expect(scriptedEvent(DATA, state)).toBe('grudge');
    expect(pickDayEvent(DATA, state, [0.99, 0])).toBe('grudge');
    state.lightStar('thief-1');
    expect(starEvent(DATA, state)).toBeUndefined();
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
  it('finds a scene, its star, its student, and whether it uses the slot', () => {
    expect(sceneOf(DATA, { kind: 'hangout', hangout: 'rena-1' }).scene).toBe('rena-1');
    expect(sceneOf(DATA, { kind: 'event', event: 'rain' }).scene).toBe('rain');
    expect(sceneOf(DATA, { kind: 'activity', activity: 'study' }).scene).toBe('study');
    expect(sceneStar(DATA, { kind: 'hangout', hangout: 'rena-1' })).toBe('rena-1');
    expect(sceneStar(DATA, { kind: 'event', event: 'grudge' })).toBe('thief-1');
    expect(sceneStar(DATA, { kind: 'hangout', hangout: 'rena-plain' })).toBeUndefined();
    expect(sceneStudent(DATA, { kind: 'hangout', hangout: 'rena-1' })).toBe('rena');
    expect(sceneStudent(DATA, { kind: 'event', event: 'grudge' })).toBeUndefined();
    expect(usesSlot(DATA, { kind: 'hangout', hangout: 'rena-plain' })).toBe(true);
    expect(usesSlot(DATA, { kind: 'hangout', hangout: 'rena-1' })).toBe(true);
    expect(usesSlot(DATA, { kind: 'event', event: 'grudge' })).toBe(false);
    expect(usesSlot(DATA, { kind: 'activity', activity: 'study' })).toBe(true);
    expect(usesSlot(DATA, { kind: 'activity', activity: 'shop' })).toBe(false);
  });

  it("starts a scene with its own song, else its kind's (star for one that lights a star), else none", () => {
    const data: SchoolData = {
      ...DATA,
      music: { star: 'stars', event: 'events' },
      events: { ...DATA.events, fair: { ...DATA.events.fair, music: 'fanfare' } },
    };
    expect(sceneMusic(data, { kind: 'hangout', hangout: 'rena-1' })).toBe('stars');
    expect(sceneMusic(data, { kind: 'event', event: 'grudge' })).toBe('stars');
    expect(sceneMusic(data, { kind: 'event', event: 'fair' })).toBe('fanfare');
    expect(sceneMusic(data, { kind: 'event', event: 'rain' })).toBe('events');
    expect(sceneMusic(data, { kind: 'hangout', hangout: 'rena-dishes' })).toBeUndefined();
    expect(sceneMusic(DATA, { kind: 'hangout', hangout: 'rena-1' })).toBeUndefined();
  });

  it('lights the star a hangout lights, resetting bond if it needs some', () => {
    const state = fresh();
    state.addBond('rena', 3);
    finishScene(DATA, state, { kind: 'hangout', hangout: 'rena-2' });
    expect(state.hasStar('rena-2')).toBe(true);
    expect(state.bond('rena')).toBe(0);
    expect(state.flag(hangoutFlag('rena-2'))).toBe(true);
  });

  it('lights the star an event lights, leaving bond alone', () => {
    const state = fresh();
    state.addBond('thief', 3);
    finishScene(DATA, state, { kind: 'event', event: 'grudge' });
    expect(state.hasStar('thief-1')).toBe(true);
    expect(state.bond('thief')).toBe(3);
  });

  it('marks an event as having happened', () => {
    const state = fresh();
    finishScene(DATA, state, { kind: 'event', event: 'rain' });
    expect(possibleEvents(DATA, state)).not.toContain('rain');
  });

  it('marks a hangout as played, leaving its bond to ink', () => {
    const state = fresh();
    state.lightStar('rena-1');
    finishScene(DATA, state, { kind: 'hangout', hangout: 'rena-gossip' });
    expect(state.flag(hangoutFlag('rena-gossip'))).toBe(true);
    expect(state.bond('rena')).toBe(0);
  });
});
