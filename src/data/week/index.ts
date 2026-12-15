import type { WeekData } from '../../model/week/types';
import { WEEK_CONTENT } from './content';
import { WEEK_TUNING } from './tuning';

/** Everything a duel week reads: its content and its numbers. */
export const WEEK: WeekData = { ...WEEK_CONTENT, tuning: WEEK_TUNING };
