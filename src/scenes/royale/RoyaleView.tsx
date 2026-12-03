import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './royale.module.css';
import { ROYALE } from '../../data/royale';
import { ROYALE_TEXT as T } from '../../data/royale/text';
import { neighbours } from '../../model/royale/map';
import { nodeName, wayTo } from '../../model/royale/narrate';
import { ordinal } from '../../model/royale/results';
import { atRestSite, studentsLeft } from '../../model/royale/run';
import { safeNodes, shrunk } from '../../model/royale/zones';
import type { MeetOption } from '../../model/royale/types';
import { StageView, StoryBox } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MapView } from './mapView';
import type { Royale } from './Royale';

export type Props = { royale: Royale };

/** The story screen's layout: the map and the run's status over the stage, the box below. */
export const RoyaleView = observer(({ royale }: Props): React.JSX.Element => {
  const { store, run } = royale;
  // the map shows unless someone's on stage (a meeting, a fight) or a story plays
  const showMap = !store.inStory && !run.pending && !royale.over;
  return (
    <motion.div className={story.container} initial={{ opacity: 0 }} animate={{ opacity: store.leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
      <StageView player={royale.player}>
        {showMap && <MapView royale={royale} />}
        {!store.inStory && <Hud royale={royale} />}
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          <BoxContent royale={royale} />
        </div>
      </div>
    </motion.div>
  );
});

const Lines = ({ lines, dim }: { lines: string[]; dim?: boolean }) =>
  lines.length === 0 ? null : (
    <div className={`${styles.lines} ${dim ? styles.dimLines : ''}`}>
      {lines.map((line, i) => <div key={i}>{line}</div>)}
    </div>
  );

/** HP, gold, the tick, and what's coming: always in view on the map. */
const Hud = observer(({ royale }: Props) => {
  const { run, state } = royale;
  const { you } = run;
  const nextOut = run.zones.find((zone) => zone.outAt > run.tick);
  const { shrinkAt } = ROYALE.tuning.zones;
  const outside = !you.out && !safeNodes(run, ROYALE.tuning).has(you.node);
  return (
    <div className={styles.hud}>
      <div className={styles.hpRow}>
        <span>{T.hud.hp}</span>
        <span className={styles.hpTrack}><span className={styles.hpFill} style={{ width: `${(you.hp / you.maxHp) * 100}%` }} /></span>
        <span>{you.hp}</span>
      </div>
      <div>{[`${state.gold}g`, T.hud.potions(run.loot.potions), T.hud.left(studentsLeft(run) + (you.out ? 0 : 1))].join('  |  ')}</div>
      <div className={styles.dim}>
        {T.hud.tick(run.tick)}  |  {nextOut ? T.hud.nextOut(nextOut.outAt - run.tick) : !shrunk(run, ROYALE.tuning) ? T.hud.shrinking(shrinkAt - run.tick) : ''}
      </div>
      {outside && <div className={styles.danger}>{T.hud.outside}</div>}
    </div>
  );
});

/** What the box shows: the story while one plays, else where the run is. */
const BoxContent = observer(({ royale }: Props) => {
  const { run, store } = royale;
  if (store.inStory) return <StoryBox player={royale.player} />;
  if (royale.over) return <Results royale={royale} />;
  if (run.notices.length > 0) return <Notice royale={royale} />;
  const { pending } = run;
  if (pending?.kind === 'meeting') return <Meeting royale={royale} student={pending.student} options={pending.options} />;
  if (pending?.kind === 'passing') return <Passing royale={royale} student={pending.student} />;
  if (pending?.kind === 'fight') return <FightIntro royale={royale} />;
  // a scene about to play
  if (pending?.kind === 'scene') return <Lines lines={store.lines} />;
  if (store.moving) return <MoveList royale={royale} />;
  return <Here royale={royale} />;
});

/** On the map: where the player is, what just happened, what can be done. */
const Here = observer(({ royale }: Props) => {
  const { run, store } = royale;
  const actions: { action: Parameters<Royale['do']>[0]; label: string }[] = [
    { action: { kind: 'investigate' }, label: T.actions.investigate },
    { action: { kind: 'scout' }, label: T.actions.scout },
    { action: { kind: 'hide' }, label: T.actions.hide },
    { action: { kind: 'stay' }, label: T.actions.stay },
  ];
  if (atRestSite(run)) {
    actions.push({ action: { kind: 'rest' }, label: T.actions.rest });
    actions.push({ action: { kind: 'buy' }, label: T.actions.buy(ROYALE.tuning.potion.price) });
  }
  if (run.loot.potions > 0) actions.push({ action: { kind: 'potion' }, label: T.actions.potion });
  return (
    <>
      <Lines lines={[T.here(nodeName(run, run.you.node)), ...(run.you.hidden ? [T.hidden] : [])]} />
      <Lines lines={store.lines} dim />
      <ChoiceList>
        <Choice onPick={() => royale.chooseMove(true)} onHover={() => royale.hover()}>{T.actions.move}</Choice>
        {actions.map(({ action, label }) => (
          <Choice
            key={action.kind}
            onPick={() => royale.do(action)}
            onHover={() => royale.hover()}
            disabled={!royale.canAct(action)}
            aside={<span className={styles.ticks}>{T.actions.ticks(royale.ticks(action))}</span>}
          >
            {label}
          </Choice>
        ))}
      </ChoiceList>
    </>
  );
});

/** Picking where to go: the linked nodes, then fast or careful. */
const MoveList = observer(({ royale }: Props) => {
  const { run, store } = royale;
  const { selected } = store;
  if (selected) {
    return (
      <>
        <Lines lines={[nodeName(run, selected)]} />
        <ChoiceList>
          <Choice onPick={() => royale.do({ kind: 'move', to: selected })} onHover={() => royale.hover()} aside={<span className={styles.ticks}>{T.actions.ticks(1)}</span>}>
            {T.actions.go}
          </Choice>
          <Choice
            onPick={() => royale.do({ kind: 'move', to: selected, careful: true })}
            onHover={() => royale.hover()}
            note={T.actions.carefulNote}
            aside={<span className={styles.ticks}>{T.actions.ticks(2)}</span>}
          >
            {T.actions.goCarefully}
          </Choice>
          <Choice onPick={() => royale.select(null)} onHover={() => royale.hover()}>{T.actions.back}</Choice>
        </ChoiceList>
      </>
    );
  }
  return (
    <>
      <Lines lines={[T.actions.whereTo]} dim />
      <ChoiceList>
        {neighbours(run.map, run.you.node).map((id) => (
          <Choice key={id} onPick={() => royale.select(id)} onHover={() => royale.hover()} note={`(${wayTo(run, id)})`}>
            {nodeName(run, id)}
          </Choice>
        ))}
        <Choice onPick={() => royale.chooseMove(false)} onHover={() => royale.hover()}>{T.actions.back}</Choice>
      </ChoiceList>
    </>
  );
});

const Meeting = observer(({ royale, student, options }: Props & { student: string; options: MeetOption[] }) => {
  const name = royale.name(student);
  const hostile = options.length === 1;
  return (
    <>
      <Lines lines={royale.store.lines} dim />
      <Lines lines={[hostile ? T.meeting.hostile(name) : T.meeting.greets(name)]} />
      <ChoiceList>
        {options.map((option) => (
          <Choice key={option} onPick={() => royale.meet(option)} onHover={() => royale.hover()} note={option === 'bet' ? T.meeting.betNote : undefined}>
            {T.meeting.options[option]}
          </Choice>
        ))}
      </ChoiceList>
    </>
  );
});

const Passing = observer(({ royale, student }: Props & { student: string }) => (
  <>
    <Lines lines={[T.meeting.passing(royale.name(student))]} />
    <ChoiceList>
      <Choice onPick={() => royale.passing(true)} onHover={() => royale.hover()}>{T.meeting.ambush}</Choice>
      <Choice onPick={() => royale.passing(false)} onHover={() => royale.hover()}>{T.meeting.letPass}</Choice>
    </ChoiceList>
  </>
));

/** A fight about to start: who, and who ambushed whom. Tapping on goes into Battle. */
const FightIntro = observer(({ royale }: Props) => {
  const { pending } = royale.run;
  if (pending?.kind !== 'fight') return null;
  const { enemy, ambush } = pending;
  let line: string;
  if (enemy.kind === 'fauna') line = T.fight.fauna(royale.name(ROYALE.fauna[enemy.fauna].enemy));
  else if (ambush === 'them') line = T.fight.ambushedBy(royale.name(enemy.student));
  else if (ambush === 'you') line = T.fight.ambushing(royale.name(enemy.student));
  else line = T.fight.student(royale.name(enemy.student));
  return (
    <>
      <Lines lines={royale.store.lines} dim />
      <Lines lines={[line]} />
      <ChoiceList>
        <Choice onPick={() => royale.fight()} onHover={() => royale.hover()}>{T.fight.start}</Choice>
      </ChoiceList>
    </>
  );
});

/** A rest site went out: who has fallen since the last notice. */
const Notice = observer(({ royale }: Props) => {
  const notice = royale.run.notices[0];
  return (
    <>
      <Lines lines={royale.store.lines} dim />
      <Lines lines={[T.notice.title, T.notice.fallen(notice.fallen.map(royale.name))]} />
      <ChoiceList>
        <Choice onPick={() => royale.dismissNotice()} onHover={() => royale.hover()}>{T.actions.continue}</Choice>
      </ChoiceList>
    </>
  );
});

/** The end: placement, ELO, gold, what happened with whom, an injury. */
const Results = observer(({ royale }: Props) => {
  const result = royale.result!;
  const { state } = royale;
  const sign = (n: number) => `${n >= 0 ? '+' : ''}${n}`;
  const parts = T.results.eloParts(result.eloParts.bets, result.eloParts.fled);
  const loot = [
    ...result.loot.relics.map((id) => ROYALE.relics[id]?.name ?? id),
    ...result.loot.rewards.map((id) => ROYALE.rewards[id]?.name ?? id),
  ];
  const lines = [
    result.placement === 1 ? T.results.won : T.results.placed(ordinal(result.placement), result.size),
    ...(result.winner !== 'you' ? [T.results.winner(royale.name(result.winner))] : []),
    `${T.results.elo(sign(result.elo), state.elo + result.elo)}${parts ? ` (${parts})` : ''}`,
    T.results.gold(result.gold, state.gold),
    ...result.history.map(({ student, event }) => T.history[event]?.(royale.name(student)) ?? `${royale.name(student)}: ${event}`),
    ...(loot.length > 0 ? [T.results.loot(loot)] : []),
    ...(result.injured ? [T.results.injured] : []),
  ];
  return (
    <>
      <Lines lines={royale.store.lines} dim />
      <Lines lines={[T.results.title]} dim />
      <Lines lines={lines} />
      <ChoiceList>
        <Choice onPick={() => royale.finish()} onHover={() => royale.hover()}>{T.results.nextWeek(result.week + 1)}</Choice>
      </ChoiceList>
    </>
  );
});
