import { describe, expect, it } from 'vitest';
import { stageFor, type StageInputs } from '../../src/model/schoolStage';
import type { SchoolData } from '../../src/model/school';

const DATA = {
  locations: {
    room: { name: 'Your room', background: 'indoor-dorm' },
    training: { name: 'Training grounds', background: 'forest', foreground: 'layers/forest-foreground' },
  },
} as unknown as SchoolData;

const at = (inputs: Partial<StageInputs>): StageInputs => ({
  place: 'room', menu: null, selectedStudent: null, withStudent: null, inEvent: false, ...inputs,
});

describe('stageFor', () => {
  it('shows where the player is, lit and framed, with nobody on it', () => {
    expect(stageFor(DATA, at({ place: 'training' }))).toEqual({
      background: 'forest', foreground: 'layers/forest-foreground', portrait: null, lighting: 'training',
    });
  });

  it('puts the student the player is with on the stage', () => {
    expect(stageFor(DATA, at({ withStudent: 'thief' })).portrait).toBe('thief');
  });

  it('is empty and flat in the menu, with the picked student on the students tab', () => {
    const empty = { background: null, foreground: null, portrait: null, lighting: null };
    expect(stageFor(DATA, at({ menu: 'status', withStudent: 'thief' }))).toEqual(empty);
    expect(stageFor(DATA, at({ menu: 'students', selectedStudent: 'rena' }))).toEqual({ ...empty, portrait: 'rena' });
  });

  it('is empty on the campus map (drawn over it), unless the menu is open', () => {
    const empty = { background: null, foreground: null, portrait: null, lighting: null };
    expect(stageFor(DATA, at({ place: 'training', onMap: true }))).toEqual(empty);
    expect(stageFor(DATA, at({ onMap: true, menu: 'students', selectedStudent: 'rena' }))).toEqual({ ...empty, portrait: 'rena' });
  });

  it('is blank during a day event, whatever else is going on', () => {
    expect(stageFor(DATA, at({ inEvent: true, menu: 'students', selectedStudent: 'rena', withStudent: 'thief' }))).toEqual({
      background: null, foreground: null, portrait: null, lighting: null,
    });
  });
});
