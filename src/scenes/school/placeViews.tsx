import * as React from 'react';
import { WorldMap, type MapSpot } from '../ui/WorldMap';
import { Lines } from '../ui/Lines';
import { observer } from 'mobx-react-lite';
import styles from './school.module.css';
import { SCHOOL } from '../../data/school';
import { SCHOOL_TEXT as T } from '../../data/school/text';
import { studentName } from '../../model/schoolText';
import { Choice, ChoiceList } from '../ui/Choices';
import { RewardView } from '../ui/RewardView';
import { Face, type Props } from './viewParts';

/**
 * The box outside the menu and stories: the places to pick on the map, and
 * what can be done at a place. Everything said in the box (greetings, a
 * place's description, the briefing) is a story, played in the `StoryBox`.
 */

/**
 * The campus map, over the (empty) stage: a marker for each place on it,
 * with the faces of who's there. Picking one moves the map to it and
 * highlights it, while its description story asks "Go here?".
 */
export const CampusMap = observer(({ school }: Props) => {
  const { screen } = school.store;
  const open = school.openLocations;
  const spots: MapSpot[] = Object.entries(SCHOOL.locations).flatMap(([id, location]) => {
    if (!location.map) return [];
    const isOpen = open.includes(id);
    return [{
      id,
      name: location.name,
      at: location.map,
      disabled: !isOpen,
      aside: isOpen && school.studentsAt(id).length > 0 && (
        <span className={styles.mapFaces}>
          {school.studentsAt(id).map((student) => <Face key={student} school={school} student={student} />)}
        </span>
      ),
    }];
  });
  return <WorldMap spots={spots} picked={screen.kind === 'map' ? screen.picked : undefined} onPick={(id) => school.pickPlace(id)} art={CAMPUS_ART} />;
});

/** The campus, drawn: the ground, the paths, the river (placeholder art). */
const CAMPUS_ART = (
  <>
    <path d="M8 18 Q30 8 52 14 T94 10 L96 92 Q60 98 30 92 T4 94 Z" className={styles.mapGround} />
    <path d="M30 30 Q42 42 55 52 T45 82 M55 52 Q66 38 75 22 M55 52 Q70 64 82 78 M30 30 Q24 46 22 62" className={styles.mapPath} />
    <path d="M70 6 Q74 40 92 56" className={styles.mapRiver} />
  </>
);

/** The box on the map: every place to pick (no faces: the map shows who's where). */
export const MapBox = observer(({ school }: Props) => {
  const open = school.openLocations;
  return (
    <>
      <Lines lines={[T.map.whereTo]} dim />
      <ChoiceList>
        {Object.entries(SCHOOL.locations).filter(([, location]) => location.map).map(([id, location]) => {
          const isOpen = open.includes(id);
          return (
            <Choice key={id} onPick={() => school.pickPlace(id)} disabled={!isOpen} note={isOpen ? undefined : T.place.closed}>
              {location.name}
            </Choice>
          );
        })}
      </ChoiceList>
    </>
  );
});

/**
 * Where the player is: who's here and what they're doing, what can be done
 * here, and the way to somewhere else. Whether a student's star is ready only
 * shows in the star's scene.
 */
export const Here = observer(({ school }: Props) => {
  const location = school.place;
  const options = school.options(location);
  const lines = [SCHOOL.locations[location].name + '.'];
  for (const option of options) {
    if (option.kind !== 'hangout') continue;
    const name = studentName(option.student);
    const role = SCHOOL.students[option.student].role;
    lines.push(T.place.isHere(name, role));
  }
  if (lines.length === 1) lines.push(T.place.nobodyHere);
  return (
    <>
      <Lines lines={lines} />
      <ChoiceList>
        {options.map((option, i) => {
          const free = option.kind === 'activity' && SCHOOL.activities[option.activity].free;
          return (
            <Choice key={i} onPick={() => school.pick(option)} note={free ? T.place.free : undefined}>
              {school.optionName(option)}
            </Choice>
          );
        })}
        <Choice onPick={() => school.toMap()}>{T.place.goElsewhere}</Choice>
      </ChoiceList>
    </>
  );
});

/** Rewards over the stage. While the menu is open, the corner shows the player's gold (the pop-up takes its place when gold changes). */
export const RewardOverlay = observer(({ school }: Props) => (
  <RewardView rewards={school.stage.rewards.store} gold={school.store.menu !== null && !school.store.menuLocked ? school.state.gold : null} />
));
