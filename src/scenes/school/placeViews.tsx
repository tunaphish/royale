import * as React from 'react';
import { observer } from 'mobx-react-lite';
import { AnimatePresence, motion } from 'framer-motion';
import styles from './school.module.css';
import { SCHOOL } from '../../data/school';
import { INTEL } from '../../data/school/intel';
import { ordinal, ROYALE_SIZE } from '../../model/royaleStub';
import { intelName, meetingLine, studentName } from '../../model/schoolText';
import { parseSpeaker, PLAYER_SPEAKER } from '../../model/storyTags';
import { characterName } from '../../data/characters';
import { TAG_ASSETS } from '../story/tagAssets';
import { Choice, ChoiceList } from '../ui/Choices';
import { Face, Lines, type Props } from './viewParts';
import type { Beats as BeatsState, Friday } from './schoolStore';
import type { Change, Meeting as MeetingState } from '../../model/school';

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
export const Here = observer(({ school, notice }: Props & { notice?: Change[] }) => {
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
  return (
    <>
      <Lines lines={lines} />
      {notice && notice.length > 0 && <Lines lines={notice.map(school.narrate)} dim />}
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
export const Meeting = observer(({ school, meeting }: Props & { meeting: MeetingState }) => {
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

/**
 * What the slot just played did, one beat at a time (its reward plays as it
 * shows). The last beat offers gifts for the student it was done with, then
 * moves on.
 */
export const Beats = observer(({ school, beats }: Props & { beats: BeatsState }) => {
  const beat = beats.list[beats.index];
  const last = beats.index === beats.list.length - 1;
  const gifts = Object.keys(school.state.inventory);
  const canGift = last && beats.student && !beats.giftGiven && gifts.length > 0;
  const star = beat?.reward?.kind === 'stat' || beat?.reward?.kind === 'rank';
  // a line can be a character's, written like ink's: `thief: I won't forget this.`
  const { speaker, text } = beat ? parseSpeaker(beat.text, TAG_ASSETS) : { speaker: null, text: '' };
  return (
    <>
      {beat && (
        <div className={`${styles.lines} ${star ? styles.starMark : ''}`}>
          {speaker && speaker !== PLAYER_SPEAKER ? `${characterName(speaker)}: “${text}”` : speaker ? `“${text}”` : text}
        </div>
      )}
      <ChoiceList>
        {canGift && gifts.map((item) => (
          <Choice key={item} onHover={() => school.hover()} onPick={() => school.gift(item)} note={`×${school.state.items(item)}`}>
            Give {studentName(beats.student!)} the {SCHOOL.items[item].name.toLowerCase()}
          </Choice>
        ))}
        <Choice onHover={() => school.hover()} onPick={() => school.nextBeat()}>
          {last && beats.usedSlot && school.now.lastOfWeek ? 'On to Friday' : 'Continue'}
        </Choice>
      </ChoiceList>
    </>
  );
});

/** Rewards over the stage: the gold pop-up in the top-left corner, and the stat banner. */
export const RewardOverlay = observer(({ school }: Props) => {
  const { goldPop, banners } = school.rewards.store;
  const banner = banners[0];
  return (
    <>
      <AnimatePresence>
        {goldPop && (
          <motion.div
            key={goldPop.id}
            className={styles.goldPop}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            <span className={styles.goldPopAmount}>{goldPop.amount >= 0 ? '+' : ''}{goldPop.amount}g</span>
            <span className={styles.goldPopTotal}>{goldPop.total}g</span>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            className={styles.banner}
            initial={{ opacity: 0, x: '-110%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '40%' }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            <span className={styles.bannerText}>{banner.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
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
export const RoyaleResults = observer(({ school, friday }: Props & { friday: Friday & { stage: 'results' } }) => {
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

