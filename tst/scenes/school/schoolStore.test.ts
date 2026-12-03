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
    store.setScreen({ kind: 'meeting', meeting: { student: 'rena' }, step: 'greeting' });
    expect(store.busy).toBe(true);
    store.setScreen({ kind: 'friday', friday: { stage: 'briefing' } });
    expect(store.busy).toBe(true);
  });

  it('puts the student met, hung out with, or just done something with on stage', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'meeting', meeting: { student: 'rena', star: 'rena-1' }, step: 'ask' });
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

  it('locks the menu during cards and stories, not elsewhere', () => {
    const store = new SchoolStore();
    expect(store.menuLocked).toBe(false);
    store.setScreen({ kind: 'card', card: { text: 'Afternoon' } });
    expect(store.menuLocked).toBe(true);
    expect(store.busy).toBe(true);
    store.setScreen({ kind: 'scene', event: false });
    expect(store.menuLocked).toBe(true);
    store.setScreen({ kind: 'meeting', meeting: { student: 'rena' }, step: 'greeting' });
    expect(store.menuLocked).toBe(false);
  });

  it('steps a meeting from the greeting to the question, only on a meeting', () => {
    const store = new SchoolStore();
    store.setScreen({ kind: 'meeting', meeting: { student: 'rena' }, step: 'greeting' });
    store.setMeetingStep('ask');
    expect(store.screen).toEqual({ kind: 'meeting', meeting: { student: 'rena' }, step: 'ask' });
    store.setScreen({ kind: 'map' });
    store.setMeetingStep('ask');
    expect(store.screen).toEqual({ kind: 'map' });
  });
});
