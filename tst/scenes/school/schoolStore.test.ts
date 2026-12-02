import { describe, expect, it } from 'vitest';
import { SchoolStore, type Beats } from '../../../src/scenes/school/schoolStore';

const beats = (over: Partial<Beats> = {}): Beats => ({
  list: [{ text: 'One' }, { text: 'Two' }],
  index: 0,
  student: 'rena',
  giftGiven: false,
  usedSlot: true,
  event: false,
  ...over,
});

describe('SchoolStore', () => {
  it('starts at the place, free to pick, with nobody on stage', () => {
    const store = new SchoolStore();
    expect(store.screen).toEqual({ kind: 'here' });
    expect(store.busy).toBe(false);
    expect(store.inStory).toBe(false);
    expect(store.withStudent).toBeNull();
    expect(store.inEvent).toBe(false);
  });

  it('is busy on every screen but the place and the list of places', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'places' });
    expect(store.busy).toBe(false);
    store.setScreen({ kind: 'meeting', meeting: { student: 'rena' } });
    expect(store.busy).toBe(true);
    store.setScreen({ kind: 'friday', friday: { stage: 'briefing' } });
    expect(store.busy).toBe(true);
  });

  it('puts the student met, hung out with, or just done something with on stage', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'meeting', meeting: { student: 'rena', star: 'rena-1' } });
    expect(store.withStudent).toBe('rena');
    store.setScreen({ kind: 'scene', student: 'knight', event: false });
    expect(store.withStudent).toBe('knight');
    expect(store.inStory).toBe(true);
    store.setScreen({ kind: 'beats', beats: beats({ student: 'mage' }) });
    expect(store.withStudent).toBe('mage');
  });

  it('keeps the stage blank for a day event and its beats', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'scene', event: true });
    expect(store.inEvent).toBe(true);
    expect(store.withStudent).toBeNull();
    store.setScreen({ kind: 'beats', beats: beats({ student: undefined, event: true }) });
    expect(store.inEvent).toBe(true);
  });

  it('steps through beats, and shows a gift next with no more gifts after', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'beats', beats: beats() });
    store.nextBeat();
    store.addGiftBeats([{ text: 'Rena loves it.' }]);
    expect(store.screen).toEqual({
      kind: 'beats',
      beats: beats({ list: [{ text: 'One' }, { text: 'Two' }, { text: 'Rena loves it.' }], index: 2, giftGiven: true }),
    });
  });

  it('ignores beat steps on other screens', () => {
    const store = new SchoolStore();
    store.nextBeat();
    store.addGiftBeats([{ text: 'x' }]);
    expect(store.screen).toEqual({ kind: 'here' });
  });
});
