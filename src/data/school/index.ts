import type { SchoolData } from '../../model/school';
import { ACTIVITIES } from './activities';
import { EVENTS } from './events';
import { HANGOUTS } from './hangouts';
import { ITEMS } from './items';
import { LOCATIONS } from './locations';
import { STARS } from './stars';
import { STUDENTS } from './students';

/** Everything the school sim is made of. Checked at startup by `checkSchoolData`. */
export const SCHOOL: SchoolData = {
  items: ITEMS,
  locations: LOCATIONS,
  activities: ACTIVITIES,
  students: STUDENTS,
  hangouts: HANGOUTS,
  stars: STARS,
  events: EVENTS,
  briefing: 'friday-briefing',
  lostDays: { away: 'lost-away', injury: 'lost-injury' },
  // what each kind of scene plays in the black before it opens (`star`: a hangout or event that lights a star); a scene's own `music`, or its story's `#music`, replaces it
  music: {
    activity: 'upgrade',
    hangout: 'day-with-coffee',
    star: 'resonance',
    event: 'palace',
  },
};
