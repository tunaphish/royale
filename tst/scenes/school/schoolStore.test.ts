import { describe, expect, it } from 'vitest';
import { SchoolStore } from '../../../src/scenes/school/schoolStore';

describe('SchoolStore', () => {
  it('starts on the map, free to pick, with nobody on stage', () => {
    const store = new SchoolStore();
    expect(store.screen).toEqual({ kind: 'map' });
    expect(store.busy).toBe(false);
    expect(store.inStory).toBe(false);
    expect(store.withStudent).toBeNull();
    expect(store.inEvent).toBe(false);
  });

  it('is busy on every screen but the place and the map', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'map', picked: 'library' });
    expect(store.busy).toBe(false);
    store.setScreen({ kind: 'meeting', student: 'rena' });
    expect(store.busy).toBe(true);
    store.setScreen({ kind: 'friday', friday: { stage: 'briefing' } });
    expect(store.busy).toBe(true);
  });

  it('puts the student met, hung out with, or just done something with on stage', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'meeting', student: 'rena' });
    expect(store.withStudent).toBe('rena');
    store.setScreen({ kind: 'scene', student: 'knight', event: false });
    expect(store.withStudent).toBe('knight');
    expect(store.inStory).toBe(true);
    store.setScreen({ kind: 'here' });
    expect(store.withStudent).toBeNull();
  });

  it('keeps the stage blank for a day event', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'scene', event: true });
    expect(store.inEvent).toBe(true);
    expect(store.withStudent).toBeNull();
  });

  it('locks the menu during cards and while a story is in the box, not elsewhere', () => {
    const store = new SchoolStore();
    expect(store.menuLocked).toBe(false);
    store.setScreen({ kind: 'here' });
    expect(store.menuLocked).toBe(false);
    store.setScreen({ kind: 'card' });
    expect(store.menuLocked).toBe(true);
    expect(store.busy).toBe(true);
    store.setScreen({ kind: 'scene', event: false });
    expect(store.menuLocked).toBe(true);
    // a greeting, a place's description and the briefing are stories in the box too
    store.setScreen({ kind: 'meeting', student: 'rena' });
    expect(store.talking).toBe(true);
    expect(store.menuLocked).toBe(true);
    store.setScreen({ kind: 'map', picked: 'library' });
    expect(store.menuLocked).toBe(true);
    store.setScreen({ kind: 'friday', friday: { stage: 'briefing' } });
    expect(store.menuLocked).toBe(true);
  });

});
