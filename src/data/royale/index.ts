import type { RoyaleData } from '../../model/royale/types';
import { ARENA } from './arena';
import { FAUNA, RELICS, REWARDS, STUDENTS } from './content';
import { STORYLETS } from './storylets';
import { TUNING } from './tuning';

/** Everything the royale is made of. Checked at startup by `checkRoyaleData`. */
export const ROYALE: RoyaleData = {
  tuning: TUNING,
  stories: { intro: 'royale-intro', arrive: 'royale-arrive', bell: 'royale-bell', results: 'royale-results', news: 'royale-news', way: 'royale-way' },
  arena: ARENA,
  storylets: STORYLETS,
  fauna: FAUNA,
  relics: RELICS,
  rewards: REWARDS,
  students: STUDENTS,
};
