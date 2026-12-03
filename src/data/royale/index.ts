import type { RoyaleData } from '../../model/royale/types';
import { ENCOUNTERS, EVENTS, FAUNA, RELICS, REWARDS } from './content';
import { TUNING } from './tuning';

/** Everything the royale is made of. Checked at startup by `checkRoyaleData`. */
export const ROYALE: RoyaleData = {
  tuning: TUNING,
  fauna: FAUNA,
  relics: RELICS,
  rewards: REWARDS,
  events: EVENTS,
  encounters: ENCOUNTERS,
  students: Object.keys(ENCOUNTERS),
};
