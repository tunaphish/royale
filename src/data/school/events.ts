import type { EventDef } from '../../model/school';
import { when } from '../../model/conditions';

/**
 * What can happen at the start of a day (DAY_EVENT_CHANCE in model/school.ts).
 * Each plays the story of the same name in scripts/stories/, which says what
 * happened and does it, in ink (rewards, history, intel, lost days). Events
 * happen once unless they `repeat`; `always` events, and events that light a
 * `star`, happen as soon as they can, without a roll. Placeholder events.
 */
export const EVENTS: Record<string, EventDef> = {
  // The first Saturday: the orientation royale, told as a cutscene. Placeholder results.
  'event-opening': {
    scene: 'event-opening',
    always: true,
    // the prize and the thief's grudge (add_history) are given in the scene
    when: when.all(when.week(1), when.day('sat')),
  },
  'event-care-package': { scene: 'event-care-package' },
  'event-detention': {
    scene: 'event-detention',
    when: when.weekday(),
  },
  'event-rumor': {
    scene: 'event-rumor',
    when: when.not(when.intel('match-rules')),
  },
  'event-scuffle': {
    scene: 'event-scuffle',
    // the nerve and the thief's grudge are given in the scene
    when: when.all(when.weekday(), when.bandAtMost('cold', 'thief')),
  },
  // the thief's grudge: lights its star on its own, once the royale gives them a reason
  'thief-grudge': { scene: 'thief-grudge', star: 'thief-grudge' },
};
