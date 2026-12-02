import type { EventDef } from '../../model/school';
import { when } from '../../model/conditions';

/**
 * What can happen at the start of a day (DAY_EVENT_CHANCE in model/school.ts).
 * Each plays the story of the same name in scripts/stories/, then its effects
 * apply. Events happen once unless they `repeat`; `always` events happen as
 * soon as they can, without a roll. Placeholder events.
 */
export const EVENTS: Record<string, EventDef> = {
  // The first Saturday: the orientation royale, told as a cutscene. Placeholder results.
  'event-opening': {
    name: 'Orientation',
    scene: 'event-opening',
    always: true,
    when: when.all(when.week(1), when.day('sat')),
    effects: [
      { kind: 'gold', amount: 10, line: 'An instructor drops a purse in your hand. "Your prize. Don\'t get used to it."' },
      { kind: 'history', student: 'thief', event: 'humiliated', line: 'The thief glares at you across the arena floor.' },
      { kind: 'disposition', student: 'thief', amount: -2, line: "thief: I won't forget this." },
    ],
  },
  'event-care-package': {
    name: 'Care package',
    scene: 'event-care-package',
    effects: [{ kind: 'gold', amount: 10, line: 'You tuck the coins from home away somewhere safe.' }],
  },
  'event-detention': {
    name: 'Detention',
    scene: 'event-detention',
    when: when.weekday(),
    effects: [{ kind: 'loseSlots', count: 1, line: 'Detention eats the rest of your morning.' }],
  },
  'event-rumor': {
    name: 'A rumor',
    scene: 'event-rumor',
    when: when.not(when.intel('match-rules')),
    effects: [{ kind: 'intel', intel: 'match-rules', line: "Half the school is whispering about Friday's rules. Now you know them too." }],
  },
  'event-scuffle': {
    name: 'Scuffle in the hall',
    scene: 'event-scuffle',
    when: when.all(when.weekday(), when.bandAtMost('cold', 'thief')),
    effects: [
      { kind: 'stat', stat: 'nerve', points: 1, line: "You didn't back down. That took some nerve." },
      { kind: 'disposition', student: 'thief', amount: -1, line: 'thief: Next time, I won\'t miss.' },
    ],
  },
};
