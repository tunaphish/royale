import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './school.module.css';
import { SCHOOL } from '../../data/school';
import { INTEL } from '../../data/school/intel';
import { ordinal, ROYALE_SIZE } from '../../model/royaleStub';
import { intelName, meetingLine, studentName } from '../../model/schoolText';
import { Choice, ChoiceList } from '../ui/Choices';
import { Face, Lines, type Props } from './viewParts';

/** The box outside the menu: where the player is, where they can go, what just happened, Friday. */

/** "Go somewhere else…": every other place, with the faces of who's there. */
export const PlaceList = observer(({ school }: Props) => {
  const open = school.openLocations;
  return (
    <>
      <Lines lines={['Where to?']} dim />
      <ChoiceList>
        {Object.entries(SCHOOL.locations).filter(([id]) => id !== school.place).map(([id, location]) => {
          const isOpen = open.includes(id);
          const faces = school.studentsAt(id).map((student) => <Face key={student} school={school} student={student} />);
          return (
            <Choice
              key={id}
              onPick={() => school.goTo(id)}
              onHover={() => school.hover()}
              disabled={!isOpen}
              note={isOpen ? undefined : '(closed)'}
              aside={isOpen && faces.length > 0 ? faces : undefined}
            >
              {location.name}
            </Choice>
          );
        })}
        <Choice onPick={() => school.choosePlace(false)} onHover={() => school.hover()}>Back</Choice>
      </ChoiceList>
    </>
  );
});

/**
 * Where the player is: who's here and what they're doing, what can be done
 * here, and the way to somewhere else. Whether a student's star is ready only
 * shows once the player goes up to them (`Meeting`).
 */
export const Here = observer(({ school }: Props) => {
  const location = school.place;
  const options = school.options(location);
  const lines = [SCHOOL.locations[location].name + '.'];
  for (const option of options) {
    if (option.kind !== 'hangout') continue;
    const name = studentName(option.student);
    const role = SCHOOL.students[option.student].role;
    lines.push(role ? `${name} is here, ${role}.` : `${name} is here.`);
  }
  if (lines.length === 1) lines.push('Nobody else is here.');
  const notice = school.store.notice;
  return (
    <>
      <Lines lines={lines} />
      {notice && notice.length > 0 && <Lines lines={notice.map(school.describe)} dim />}
      <ChoiceList>
        {options.map((option, i) => {
          const free = option.kind === 'activity' && SCHOOL.activities[option.activity].free;
          return (
            <Choice key={i} onPick={() => school.pick(option)} onHover={() => school.hover()} note={free ? '(free)' : undefined}>
              {school.optionName(option)}
            </Choice>
          );
        })}
        <Choice onPick={() => school.choosePlace(true)} onHover={() => school.hover()}>Go somewhere else…</Choice>
      </ChoiceList>
    </>
  );
});

/**
 * Going up to a student: their greeting, then whether the bond will deepen
 * (a star) or not yet (a hangout), or that they won't hang out. Back returns
 * to the place without using the slot.
 */
export const Meeting = observer(({ school }: Props) => {
  const meeting = school.store.meeting!;
  const { greeting } = SCHOOL.students[meeting.student];
  return (
    <>
      <Lines lines={[`${studentName(meeting.student)}: “${greeting}”`]} />
      <div className={`${styles.lines} ${meeting.star ? styles.starMark : styles.dimLines}`}>{meetingLine(meeting)}</div>
      <ChoiceList>
        {!meeting.refused && <Choice onHover={() => school.hover()} onPick={() => school.meet()}>Continue</Choice>}
        <Choice onHover={() => school.hover()} onPick={() => school.meet(false)}>Back</Choice>
      </ChoiceList>
    </>
  );
});

/** What the slot's activity or hangout did, a gift for the student hung out with, and on to the next slot. */
export const Result = observer(({ school }: Props) => {
  const result = school.store.result!;
  const gifts = Object.keys(school.state.inventory);
  const canGift = result.student && !result.giftGiven && gifts.length > 0;
  const changes = result.changes.map(school.describe);
  const lines = result.lines.length + changes.length > 0 ? [...result.lines, ...changes] : ['Nothing much came of it.'];
  return (
    <>
      <Lines lines={[`${result.title}.`]} dim />
      <Lines lines={lines} />
      <ChoiceList>
        {canGift && gifts.map((item) => (
          <Choice key={item} onHover={() => school.hover()} onPick={() => school.gift(item)} note={`×${school.state.items(item)}`}>
            Give {studentName(result.student!)} the {SCHOOL.items[item].name.toLowerCase()}
          </Choice>
        ))}
        <Choice onHover={() => school.hover()} onPick={() => school.continue()}>
          {result.usedSlot && school.now.lastOfWeek ? 'On to Friday' : 'Continue'}
        </Choice>
      </ChoiceList>
    </>
  );
});

/** Thursday night: everything the player learned about Friday's match. */
export const Briefing = observer(({ school }: Props) => {
  const intel = school.state.intel;
  return (
    <>
      <Lines lines={['The night before the royale. What you know about Friday:']} dim />
      <Lines lines={intel.length === 0 ? ['Nothing. You go in blind.'] : intel.map((id) => intelName(SCHOOL, INTEL, id))} />
      <ChoiceList>
        <Choice onHover={() => school.hover()} onPick={() => school.continue()}>To the royale</Choice>
      </ChoiceList>
    </>
  );
});

/** Friday's results. Made up by `stubRoyale` until the royale exists. */
export const RoyaleResults = observer(({ school }: Props) => {
  const friday = school.store.friday;
  if (friday?.stage !== 'results') return null;
  const { result } = friday;
  return (
    <>
      <Lines lines={['Friday: the royale. (Placeholder results until the royale exists.)']} dim />
      <Lines lines={[
        `You placed ${ordinal(result.placement)} of ${ROYALE_SIZE}. ELO ${result.elo >= 0 ? '+' : ''}${result.elo}, now ${school.state.elo}. Gold +${result.gold}.`,
        ...result.history.map(({ student, event }) => `${studentName(student)} won't forget: ${event}.`),
      ]} />
      <ChoiceList>
        <Choice onHover={() => school.hover()} onPick={() => school.continue()}>On to week {school.now.week}</Choice>
      </ChoiceList>
    </>
  );
});

