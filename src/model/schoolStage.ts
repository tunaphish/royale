import type { SchoolData } from './school';

/** What decides School's stage, outside a story. Plain values, so the rules can be tested. */
export type StageInputs = {
  /** Where the player is. */
  place: string;
  /** The open menu tab, if any. */
  menu: string | null;
  /** The student whose profile the students tab shows. */
  selectedStudent: string | null;
  /** The student the player is hanging out with (a hangout or the star it plays). */
  withStudent: string | null;
  /** A day event is playing. */
  inEvent: boolean;
  /** On the campus map (or a card over it): the map is drawn over an empty stage. */
  onMap?: boolean;
};

/** What School's stage shows. `lighting` is the location whose mood and light FX are on, or null for `flat`. */
export type SchoolStage = {
  background: string | null;
  foreground: string | null;
  portrait: string | null;
  lighting: string | null;
};

const EMPTY: SchoolStage = { background: null, foreground: null, portrait: null, lighting: null };

/**
 * School's stage, most pressing first:
 * - a day event: blank (events happen anywhere; for now they bring their own stage)
 * - the menu: empty and flat, with the picked student on the students tab
 * - the campus map: empty and flat (the map is drawn over it)
 * - otherwise where the player is, lit and framed, with nobody on it until
 *   the player hangs out with a student
 */
export const stageFor = (data: SchoolData, inputs: StageInputs): SchoolStage => {
  if (inputs.inEvent) return EMPTY;
  if (inputs.menu) return { ...EMPTY, portrait: inputs.menu === 'students' ? inputs.selectedStudent : null };
  if (inputs.onMap) return EMPTY;
  const place = data.locations[inputs.place];
  return {
    background: place?.background ?? null,
    foreground: place?.foreground ?? null,
    portrait: inputs.withStudent,
    lighting: place ? inputs.place : null,
  };
};
