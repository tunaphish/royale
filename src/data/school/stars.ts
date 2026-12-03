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
  },
  'thief-rematch': {
    student: 'thief',
    name: 'Rematch',
    hint: 'Spend time with the thief, who only respects nerve. (Nerve rank 2)',
    when: when.all(when.star('thief-sizing-up'), when.rank('nerve', 2)),
    bond: 2,
    scene: 'thief-rematch',
  },
  'thief-scars': {
    student: 'thief',
    name: 'Scars',
    hint: 'Spend time with the thief, and get on warmer terms.',
    when: when.all(when.star('thief-rematch'), when.band('warm')),
    bond: 3,
    scene: 'thief-scars',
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
  },
  'rena-the-ask': {
    student: 'rena',
    name: 'The ask',
    hint: 'Spend time with Rena, who likes people who can talk. (Charm rank 2)',
    when: when.all(when.star('rena-first-words'), when.rank('charm', 2)),
    bond: 2,
    scene: 'rena-the-ask',
  },
  'rena-day-off': {
    student: 'rena',
    name: 'Day off',
    hint: 'Spend time with Rena, and get on warmer terms.',
    when: when.all(when.star('rena-the-ask'), when.band('warm')),
    bond: 3,
    scene: 'rena-day-off',
    music: 'day-with-coffee',
  },
  'rena-spared': {
    student: 'rena',
    name: 'Spared',
    hint: 'Something has to happen between you in the royale.',
    when: when.all(when.star('rena-first-words'), when.history('spared')),
    scene: 'rena-spared',
  },

  // The witch
  'witch-cold-fire': {
    student: 'witch',
    name: 'Cold fire',
    hint: 'The witch keeps the library.',
    bond: 0,
    scene: 'witch-cold-fire',
  },
  'witch-the-price': {
    student: 'witch',
    name: 'The price',
    hint: 'Spend time with the witch, who has no time for fools. (Wit rank 2)',
    when: when.all(when.star('witch-cold-fire'), when.rank('wit', 2)),
    bond: 2,
    scene: 'witch-the-price',
  },
  'witch-her-room': {
    student: 'witch',
    name: 'Her room',
    hint: 'Spend time with the witch, and get on warmer terms.',
    when: when.all(when.star('witch-the-price'), when.band('warm')),
    bond: 3,
    scene: 'witch-her-room',
  },
  'witch-debt': {
    student: 'witch',
    name: 'Debt',
    hint: 'Do the witch a favor in the royale.',
    when: when.all(when.star('witch-cold-fire'), when.history('aided')),
    scene: 'witch-debt',
  },

  // The knight
  'knight-vigil': {
    student: 'knight',
    name: 'Vigil',
    hint: 'The knight drills the recruits on the training grounds.',
    bond: 0,
    scene: 'knight-vigil',
  },
  'knight-the-oath': {
    student: 'knight',
    name: 'The oath',
    hint: 'Spend time with the knight, who values courtesy. (Charm rank 2)',
    when: when.all(when.star('knight-vigil'), when.rank('charm', 2)),
    bond: 2,
    scene: 'knight-the-oath',
  },
  'knight-confession': {
    student: 'knight',
    name: 'Confession',
    hint: 'Spend time with the knight, and get on warmer terms.',
    when: when.all(when.star('knight-the-oath'), when.band('warm')),
    bond: 3,
    scene: 'knight-confession',
  },
  'knight-honor': {
    student: 'knight',
    name: 'Honor',
    hint: 'Show the knight mercy in the royale.',
    when: when.all(when.star('knight-vigil'), when.history('spared')),
    scene: 'knight-honor',
  },

  // The mage
  'mage-spilled-ink': {
    student: 'mage',
    name: 'Spilled ink',
    hint: 'The mage grades papers in the classroom.',
    bond: 0,
    scene: 'mage-spilled-ink',
  },
  'mage-study-group': {
    student: 'mage',
    name: 'Study group',
    hint: 'Spend time with the mage, who only shares notes with sharp minds. (Wit rank 2)',
    when: when.all(when.star('mage-spilled-ink'), when.rank('wit', 2)),
    bond: 2,
    scene: 'mage-study-group',
    music: 'day-with-coffee',
  },
  'mage-under-the-hat': {
    student: 'mage',
    name: 'Under the hat',
    hint: 'Spend time with the mage, and get on warmer terms.',
    when: when.all(when.star('mage-study-group'), when.band('warm')),
    bond: 3,
    scene: 'mage-under-the-hat',
  },
  'mage-backfire': {
    student: 'mage',
    name: 'Backfire',
    hint: 'Help the mage out in the royale.',
    when: when.all(when.star('mage-spilled-ink'), when.history('aided')),
    scene: 'mage-backfire',
  },
};
