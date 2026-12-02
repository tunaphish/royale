import type { StarDef } from '../../model/school';
import { when } from '../../model/conditions';

/**
 * The constellation: authored scenes with each student. A star's scene is the
 * story of the same name in scripts/stories/. Its `hint` shows while it's dim.
 * A ready star plays the next time the player hangs out with its student,
 * where the student is (the message box cues it first); `auto` stars play on
 * their own. `bond` is how many points of hanging out it needs since the
 * student's last star. Placeholder stars and scenes, four per student.
 */
export const STARS: Record<string, StarDef> = {
  // The thief
  'thief-sizing-up': {
    student: 'thief',
    name: 'Sizing up',
    hint: 'The thief runs a black market out of the dorm.',
    bond: 0,
    scene: 'thief-sizing-up',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'thief-rematch': {
    student: 'thief',
    name: 'Rematch',
    hint: 'Spend time with the thief, who only respects nerve. (Nerve rank 2)',
    when: when.all(when.star('thief-sizing-up'), when.rank('nerve', 2)),
    bond: 2,
    scene: 'thief-rematch',
    effects: [{ kind: 'disposition', amount: 2 }],
  },
  'thief-scars': {
    student: 'thief',
    name: 'Scars',
    hint: 'Spend time with the thief, and get on warmer terms.',
    when: when.all(when.star('thief-rematch'), when.band('warm')),
    bond: 3,
    scene: 'thief-scars',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'thief-grudge': {
    student: 'thief',
    name: 'Grudge',
    hint: 'Something has to happen between you in the royale.',
    when: when.history('humiliated'),
    auto: true,
    scene: 'thief-grudge',
  },

  // Rena
  'rena-first-words': {
    student: 'rena',
    name: 'First words',
    hint: 'Rena works the cafeteria counter.',
    bond: 0,
    scene: 'rena-first-words',
    music: 'day-with-coffee',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'rena-the-ask': {
    student: 'rena',
    name: 'The ask',
    hint: 'Spend time with Rena, who likes people who can talk. (Charm rank 2)',
    when: when.all(when.star('rena-first-words'), when.rank('charm', 2)),
    bond: 2,
    scene: 'rena-the-ask',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'rena-day-off': {
    student: 'rena',
    name: 'Day off',
    hint: 'Spend time with Rena, and get on warmer terms.',
    when: when.all(when.star('rena-the-ask'), when.band('warm')),
    bond: 3,
    scene: 'rena-day-off',
    music: 'day-with-coffee',
    effects: [{ kind: 'disposition', amount: 2 }],
  },
  'rena-spared': {
    student: 'rena',
    name: 'Spared',
    hint: 'Something has to happen between you in the royale.',
    when: when.all(when.star('rena-first-words'), when.history('spared')),
    scene: 'rena-spared',
    effects: [{ kind: 'disposition', amount: 2 }],
  },

  // The witch
  'witch-cold-fire': {
    student: 'witch',
    name: 'Cold fire',
    hint: 'The witch keeps the library.',
    bond: 0,
    scene: 'witch-cold-fire',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'witch-the-price': {
    student: 'witch',
    name: 'The price',
    hint: 'Spend time with the witch, who has no time for fools. (Wit rank 2)',
    when: when.all(when.star('witch-cold-fire'), when.rank('wit', 2)),
    bond: 2,
    scene: 'witch-the-price',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'witch-her-room': {
    student: 'witch',
    name: 'Her room',
    hint: 'Spend time with the witch, and get on warmer terms.',
    when: when.all(when.star('witch-the-price'), when.band('warm')),
    bond: 3,
    scene: 'witch-her-room',
    effects: [{ kind: 'disposition', amount: 2 }],
  },
  'witch-debt': {
    student: 'witch',
    name: 'Debt',
    hint: 'Do the witch a favor in the royale.',
    when: when.all(when.star('witch-cold-fire'), when.history('aided')),
    scene: 'witch-debt',
    effects: [{ kind: 'disposition', amount: 2 }],
  },

  // The knight
  'knight-vigil': {
    student: 'knight',
    name: 'Vigil',
    hint: 'The knight drills the recruits on the training grounds.',
    bond: 0,
    scene: 'knight-vigil',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'knight-the-oath': {
    student: 'knight',
    name: 'The oath',
    hint: 'Spend time with the knight, who values courtesy. (Charm rank 2)',
    when: when.all(when.star('knight-vigil'), when.rank('charm', 2)),
    bond: 2,
    scene: 'knight-the-oath',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'knight-confession': {
    student: 'knight',
    name: 'Confession',
    hint: 'Spend time with the knight, and get on warmer terms.',
    when: when.all(when.star('knight-the-oath'), when.band('warm')),
    bond: 3,
    scene: 'knight-confession',
    effects: [{ kind: 'disposition', amount: 2 }],
  },
  'knight-honor': {
    student: 'knight',
    name: 'Honor',
    hint: 'Show the knight mercy in the royale.',
    when: when.all(when.star('knight-vigil'), when.history('spared')),
    scene: 'knight-honor',
    effects: [{ kind: 'disposition', amount: 2 }],
  },

  // The mage
  'mage-spilled-ink': {
    student: 'mage',
    name: 'Spilled ink',
    hint: 'The mage grades papers in the classroom.',
    bond: 0,
    scene: 'mage-spilled-ink',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'mage-study-group': {
    student: 'mage',
    name: 'Study group',
    hint: 'Spend time with the mage, who only shares notes with sharp minds. (Wit rank 2)',
    when: when.all(when.star('mage-spilled-ink'), when.rank('wit', 2)),
    bond: 2,
    scene: 'mage-study-group',
    music: 'day-with-coffee',
    effects: [{ kind: 'disposition', amount: 1 }],
  },
  'mage-under-the-hat': {
    student: 'mage',
    name: 'Under the hat',
    hint: 'Spend time with the mage, and get on warmer terms.',
    when: when.all(when.star('mage-study-group'), when.band('warm')),
    bond: 3,
    scene: 'mage-under-the-hat',
    effects: [{ kind: 'disposition', amount: 2 }],
  },
  'mage-backfire': {
    student: 'mage',
    name: 'Backfire',
    hint: 'Help the mage out in the royale.',
    when: when.all(when.star('mage-spilled-ink'), when.history('aided')),
    scene: 'mage-backfire',
    effects: [{ kind: 'disposition', amount: 2 }],
  },
};
