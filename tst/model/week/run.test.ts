import { describe, expect, it } from 'vitest';
import { WEEK } from '../../../src/data/week';
import {
  addHp, addMaxHp, buy, burnGives, changeSlot, choices, claimReward, drink, endOf, enter, finishStory, injure, inkRoll, join, leaveRewards, leaveShop, losePotion,
  newWeekRun, nextSlot, nextStep, pickStance, placeAction, resolveFight, restSaturday, sessionOf, slotsFor, startDuel, swapSlots, swapStances, techniqueOffer, treatAll,
  upgradeRandom, atInfirmary,
} from '../../../src/model/week/run';
import { weekView } from '../../../src/model/week/view';
import type { WeekRun } from '../../../src/model/week/types';

/** Plays a run through, always taking the first choice and winning every fight at the HP it had. */
const playThrough = (run: WeekRun, pick: (options: ReturnType<typeof choices>) => string = (o) => o[0].id): string[] => {
  const steps: string[] = [];
  for (let guard = 0; guard < 300; guard++) {
    const step = nextStep(run);
    steps.push(step);
    if (step === 'over') break;
    if (step === 'story') finishStory(run, WEEK);
    else if (step === 'stance' && run.pending?.kind === 'stance') pickStance(run, WEEK, run.pending.offer[0]);
    else if (step === 'pick') join(run, pick(choices(run)));
    else if (step === 'enter') enter(run, WEEK);
    else if (step === 'fight') resolveFight(run, WEEK, { outcome: 'won', hp: run.hp });
    else if (step === 'reward') leaveRewards(run, WEEK);
    else if (step === 'shop') leaveShop(run, WEEK);
    else if (step === 'infirmary') atInfirmary(run, WEEK, 'heal');
    else if (step === 'rest') restSaturday(run);
    else if (step === 'duel') startDuel(run, WEEK);
  }
  return steps;
};

const named = (run: WeekRun) => run.stances.map((s) => s.named);

describe('a duel week', () => {
  it('opens on Sunday with three named stances to pick from; the pick goes to the stance it suits', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const run = newWeekRun(seed, WEEK);
      expect(WEEK.enemies.duel).toContain(run.opponent);
      expect(nextStep(run)).toBe('stance');
      expect(run).toMatchObject({ hp: 80, maxHp: 100, equipped: [0, 1, 2] });
      expect(named(run)).toEqual([null, null, null]);
      const { offer } = run.pending as { offer: string[] };
      expect(new Set(offer).size).toBe(3);
      for (const id of offer) seen.add(id);
      expect(pickStance(run, WEEK, 'nope')).toBe(false);
      expect(pickStance(run, WEEK, offer[1])).toBe(true);
      expect(named(run).filter(Boolean)).toEqual([offer[1]]);
      expect(named(run)[WEEK.stances[offer[1]].home]).toBe(offer[1]);
      expect(run.phase).toBe('week');
      expect(nextStep(run)).toBe('pick');
    }
    expect([...seen].sort()).toEqual(Object.keys(WEEK.stances).sort());
  });

  it('opens on the duel master’s story first, when the intro is on', () => {
    const data = { ...WEEK, tuning: { ...WEEK.tuning, intro: true } };
    const run = newWeekRun(7, data);
    expect(run.pending).toEqual({ kind: 'story', story: WEEK.masters[run.master].sunday });
    finishStory(run, data);
    expect(nextStep(run)).toBe('stance');
  });

  it('plays all fifteen slots, Saturday’s infirmary, then the duel', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const pick of [(o: ReturnType<typeof choices>) => o[0].id, (o: ReturnType<typeof choices>) => o[o.length - 1].id]) {
        const run = newWeekRun(seed, WEEK);
        const steps = playThrough(run, pick);
        expect(run.phase).toBe('won');
        expect(run.played).toHaveLength(15);
        expect(steps.filter((s) => s === 'rest')).toHaveLength(1);
        expect(steps.lastIndexOf('rest')).toBeLessThan(steps.lastIndexOf('duel'));
      }
    }
  });

  /** A run on Monday morning, past Sunday. */
  const monday = (seed: number): WeekRun => {
    const run = newWeekRun(seed, WEEK);
    pickStance(run, WEEK, (run.pending as { offer: string[] }).offer[0]);
    return run;
  };

  it('offers the sessions running now, started or not, and plays a joined one from there to its end', () => {
    let midway = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const run = monday(seed);
      for (let guard = 0; guard < 100 && run.phase === 'week'; guard++) {
        const step = nextStep(run);
        if (step === 'pick') {
          const now = nextSlot(run);
          const running = run.schedule.sessions.filter((s) => s.start <= now && now <= endOf(s));
          expect(choices(run)).toEqual(running);
          expect(running.length).toBeGreaterThanOrEqual(WEEK.tuning.schedule.options);
          // one that's over or hasn't started can't be joined
          for (const s of run.schedule.sessions) if (!running.includes(s)) expect(join(run, s.id)).toBe(false);
          if (running[0].start < now) midway++;
          expect(join(run, running[0].id)).toBe(true);
        } else if (step === 'enter') {
          const session = sessionOf(run, run.session)!;
          const slot = nextSlot(run);
          // no leaving before it ends
          expect(choices(run)).toEqual([]);
          enter(run, WEEK);
          expect(run.played[slot]).toEqual({ activity: session.activities[slot - session.start], session: session.id });
        } else if (step === 'fight') resolveFight(run, WEEK, { outcome: 'won', hp: run.hp });
        else if (step === 'reward') leaveRewards(run, WEEK);
        else if (step === 'shop') leaveShop(run, WEEK);
        else if (step === 'story') finishStory(run, WEEK);
        else if (step === 'infirmary') atInfirmary(run, WEEK, 'heal');
        else if (step === 'stance') pickStance(run, WEEK, (run.pending as unknown as { offer: string[] }).offer[0]);
      }
    }
    expect(midway).toBeGreaterThan(0);
  });

  it('shows on the calendar what was played, and only what’s left of a session joined midway', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const run = monday(seed);
      const session = run.schedule.sessions.find((s) => s.start === 0)!;
      run.played = [{ activity: session.activities[0], session: session.id }];
      const other = choices(run).find((s) => s.start === 0 && s.id !== session.id);
      if (!other) continue;
      join(run, other.id);
      const { cells } = weekView(run, WEEK, { picked: null, icons: { relic: '', potion: '' }, name: (id) => id }).calendar;
      const states = (id: string) => cells.filter((c) => c.session === id).map((c) => c.state);
      expect(states(other.id)).toEqual(['other', ...other.activities.slice(1).map(() => 'joined')]);
      expect(states(session.id)[0]).toBe('attended');
      expect(states(session.id)).not.toContain('joined');
    }
  });

  it('ends the run on a lost fight', () => {
    const run = newWeekRun(5, WEEK);
    run.phase = 'week';
    run.pending = { kind: 'fight', enemy: 'thief', dressAs: null, rounds: 1, stakes: 'training' };
    resolveFight(run, WEEK, { outcome: 'lost', hp: 0 });
    expect(run.phase).toBe('lost');
    expect(nextStep(run)).toBe('over');
  });

  it('rewards a won fight with spoils taken one at a time: gold, then a technique picked from three', () => {
    const run = newWeekRun(5, WEEK);
    run.phase = 'week';
    run.pending = { kind: 'fight', enemy: 'thief', dressAs: null, rounds: 1, stakes: 'training' };
    const gold = run.gold;
    expect(resolveFight(run, WEEK, { outcome: 'won', hp: 41 })).toEqual([]);
    expect(run.hp).toBe(41);
    // nothing given yet: it all waits on the spoils
    expect(run.gold).toBe(gold);
    const spoils = () => (run.pending as WeekRun['pending'])?.kind === 'reward' ? (run.pending as { items: { kind: string }[] }).items : [];
    expect(spoils()[0]).toMatchObject({ kind: 'gold' });
    expect(spoils()[spoils().length - 1]).toMatchObject({ kind: 'technique' });
    claimReward(run, WEEK, 0);
    expect(run.gold - gold).toBeGreaterThanOrEqual(10);
    expect(run.gold - gold).toBeLessThanOrEqual(20);
    const index = spoils().length - 1;
    const offer = (spoils()[index] as unknown as { offer: string[] }).offer;
    expect(offer).toHaveLength(3);
    // a technique needs one of its offer
    expect(claimReward(run, WEEK, index)).toEqual([]);
    expect(claimReward(run, WEEK, index, 'nope')).toEqual([]);
    // and an empty slot to go in, for good
    expect(claimReward(run, WEEK, index, offer[1])).toEqual([]);
    expect(claimReward(run, WEEK, index, offer[1], { stance: 0, slot: 0 })).toEqual([]);
    claimReward(run, WEEK, index, offer[1], { stance: 0, slot: 1 });
    expect(run.stances[0].slots[1]).toBe(offer[1]);
  });

  it('closes the spoils once they are all taken, or on leaving, skipping the rest', () => {
    const run = newWeekRun(5, WEEK);
    run.phase = 'week';
    run.pending = { kind: 'reward', items: [{ kind: 'gold', amount: 10 }, { kind: 'potion', id: 'draught' }] };
    claimReward(run, WEEK, 0);
    expect(run.pending).toMatchObject({ kind: 'reward', items: [{ kind: 'potion', id: 'draught' }] });
    claimReward(run, WEEK, 0);
    expect(run.potions).toEqual(['draught']);
    expect(run.pending).toBeNull();

    run.pending = { kind: 'reward', items: [{ kind: 'relic', id: 'fallen-purse' }] };
    leaveRewards(run, WEEK);
    expect(run.pending).toBeNull();
    expect(run.relics).not.toContain('fallen-purse');
  });

  it('keeps a potion in the spoils while every slot is full', () => {
    const run = newWeekRun(5, WEEK);
    run.phase = 'week';
    run.potions = ['draught', 'draught', 'draught'];
    run.pending = { kind: 'reward', items: [{ kind: 'potion', id: 'tonic' }] };
    expect(claimReward(run, WEEK, 0)).toEqual([]);
    expect(run.pending).toMatchObject({ kind: 'reward' });
    run.potions.pop();
    claimReward(run, WEEK, 0);
    expect(run.potions).toContain('tonic');
  });

  it('never repeats an event; once they have all played, an event slot heals instead', () => {
    const run = newWeekRun(3, WEEK);
    run.phase = 'week';
    run.pending = null;
    // everything the events need to come up
    injure(run, WEEK, 'rib');
    const played: string[] = [];
    const eventAt = (slot: number) => {
      const id = `e${slot}`;
      run.schedule.sessions.push({ id, start: slot, activities: ['event'] });
      run.session = id;
      // more events than a week has slots
      run.phase = 'week';
      return enter(run, WEEK);
    };
    for (let i = 0; i < WEEK.events.length; i++) {
      eventAt(i);
      const pending = run.pending as WeekRun['pending'];
      expect(pending?.kind).toBe('story');
      played.push(pending?.kind === 'story' ? pending.story : '');
      finishStory(run, WEEK);
    }
    expect(new Set(played).size).toBe(WEEK.events.length);
    run.hp = 10;
    expect(eventAt(WEEK.events.length)).toEqual([{ kind: 'heal', amount: WEEK.tuning.noEvents }]);
    expect(run.pending).toBeNull();
    expect(run.hp).toBe(10 + WEEK.tuning.noEvents);
  });

  it('says how much HP an event took', () => {
    const run = newWeekRun(3, WEEK);
    run.hp = 30;
    expect(addHp(run, -12)).toEqual([{ kind: 'hurt', amount: 12 }]);
    expect(addHp(run, -100)).toEqual([{ kind: 'hurt', amount: 17 }]);
    expect(run.hp).toBe(1);
  });

  it('sells at the shop while there’s gold, and drinks potions', () => {
    const run = newWeekRun(9, WEEK);
    run.phase = 'week';
    run.gold = 1000;
    run.pending = { kind: 'shop', stock: [{ kind: 'potion', id: 'draught', price: 60 }, { kind: 'relic', id: 'mended-gauntlet', price: 200 }] };
    buy(run, WEEK, 1);
    expect(run.relics).toContain('mended-gauntlet');
    expect(run.maxHp).toBe(WEEK.start.maxHp + 10);
    buy(run, WEEK, 0);
    expect(run.potions).toEqual(['draught']);
    expect(run.gold).toBe(740);
    run.hp = 10;
    drink(run, WEEK, 0);
    expect(run.hp).toBe(30);
    expect(run.potions).toEqual([]);
  });

  it('trains against beasts, and spars with students who are never the opponent', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = newWeekRun(seed, WEEK);
      run.phase = 'week';
      run.pending = null;
      for (const [slot, activity] of [[5, 'training'], [6, 'elite']] as const) {
        const id = `f${slot}`;
        run.schedule.sessions.push({ id, start: slot, activities: [activity] });
        run.session = id;
        run.played = Array.from({ length: slot }, () => ({ activity: 'event' as const, session: 'before' }));
        enter(run, WEEK);
        const fight = run.pending as WeekRun['pending'];
        if (fight?.kind !== 'fight') throw new Error('no fight');
        if (activity === 'training') {
          expect(WEEK.enemies.training).toContain(fight.enemy);
          expect(fight.dressAs).toBeNull();
        } else {
          const student = fight.dressAs ?? fight.enemy;
          expect(WEEK.students).toContain(student);
          expect(student).not.toBe(run.opponent);
          // a student with a fight of their own fights as themselves
          if (WEEK.fighters.includes(student)) expect(fight).toMatchObject({ enemy: student, dressAs: null });
        }
        run.pending = null;
      }
    }
  });

  it('offers actions the player has too, and gives another copy', () => {
    const offered = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const offer = techniqueOffer(newWeekRun(seed, WEEK), WEEK);
      expect(offer).toHaveLength(WEEK.tuning.offer);
      expect(new Set(offer).size).toBe(offer.length);
      for (const id of offer) offered.add(id);
    }
    // every action but the upgraded ones
    expect([...offered].sort()).toEqual(Object.keys(WEEK.techniques).filter((id) => !id.endsWith('+')).sort());
    const run = newWeekRun(5, WEEK);
    expect(placeAction(run, WEEK, 'attack', { stance: 0, slot: 1 })).toEqual([{ kind: 'got', what: 'technique', id: 'attack' }]);
    expect(run.stances[0].slots).toEqual(['attack', 'attack', 'block', null]);
  });

  it('shows Saturday on the calendar, and what’s next to go on to', () => {
    const run = monday(3);
    const cells = () => weekView(run, WEEK, { picked: null, icons: { relic: '', potion: '' }, name: (id) => id }).calendar;
    expect(cells().rows).toHaveLength(17);
    expect(cells().canGo).toBe(false);
    join(run, choices(run)[0].id);
    expect(cells().canGo).toBe(true);
    expect(cells().cells.filter((c) => c.next)).toMatchObject([{ slot: 0, session: run.session }]);
    run.played = Array.from({ length: 15 }, () => ({ activity: 'event' as const, session: 'before' }));
    run.session = null;
    run.phase = 'saturday';
    expect(cells().cells.filter((c) => c.next).map((c) => c.slot)).toEqual([15]);
    restSaturday(run);
    expect(nextStep(run)).toBe('infirmary');
    atInfirmary(run, WEEK, 'heal');
    expect(cells().cells.filter((c) => c.next)).toMatchObject([{ slot: 16, note: run.opponent }]);
  });
});

/** A run on a weekday, nothing waiting. */
const weekday = (seed = 1): WeekRun => {
  const run = newWeekRun(seed, WEEK);
  run.phase = 'week';
  run.pending = null;
  return run;
};

describe('the stances', () => {
  it('starts on the starting kit, what repeats in the same slot each time, and no injuries', () => {
    const run = weekday();
    expect(run.stances.map((s) => s.slots)).toEqual([['attack', null, 'block', null], ['magic', null, null, 'evade'], ['buff', null, null, 'evade']]);
    expect(run.stances.flatMap((s) => s.injuries).every((id) => id === null)).toBe(true);
    expect(slotsFor(run, WEEK, 'place')).toHaveLength(6);
  });

  it('commits an action to its slot: only empty slots can be filled', () => {
    const run = weekday();
    expect(placeAction(run, WEEK, 'charge', { stance: 0, slot: 0 })).toEqual([]);
    expect(placeAction(run, WEEK, 'charge', { stance: 0, slot: 1 })).toHaveLength(1);
    expect(placeAction(run, WEEK, 'sprint', { stance: 0, slot: 1 })).toEqual([]);
    for (const at of slotsFor(run, WEEK, 'place')) placeAction(run, WEEK, 'attack', at);
    expect(slotsFor(run, WEEK, 'place')).toEqual([]);
    // full: techniques can't be taken or bought, and there's nowhere to put a copy
    run.pending = { kind: 'reward', items: [{ kind: 'technique', offer: ['charge'] }] };
    expect(claimReward(run, WEEK, 0, 'charge', { stance: 0, slot: 1 })).toEqual([]);
    run.gold = 500;
    run.pending = { kind: 'shop', stock: [{ kind: 'technique', id: 'charge', price: 50 }] };
    expect(buy(run, WEEK, 0, { stance: 0, slot: 1 })).toEqual([]);
    expect(run.gold).toBe(500);
    expect(slotsFor(run, WEEK, 'copy')).toEqual([]);
    changeSlot(run, WEEK, 'empty', { stance: 0, slot: 1 });
    expect(buy(run, WEEK, 0, { stance: 0, slot: 1 })).toHaveLength(2);
  });

  it('moves slots only within their stance, injuries with them', () => {
    const run = weekday();
    run.stances[0].injuries[0] = 'rib';
    expect(swapSlots(run, 0, 0, 3)).toBe(true);
    expect(run.stances[0]).toMatchObject({ slots: [null, null, 'block', 'attack'], injuries: [null, null, null, 'rib'] });
    expect(swapSlots(run, 0, 0, 4)).toBe(false);
  });

  it('teaches a fourth stance midweek, with one random action, to equip in place of another', () => {
    const run = weekday(4);
    run.stances[0].named = 'counter';
    run.schedule.sessions.push({ id: 't', start: 0, activities: ['treasure'] });
    run.session = 't';
    enter(run, WEEK);
    expect(nextStep(run)).toBe('stance');
    const { offer, actions } = run.pending as unknown as { offer: string[]; actions: string[] };
    expect(offer).toHaveLength(3);
    expect(offer).not.toContain('counter');
    expect(pickStance(run, WEEK, offer[2])).toBe(true);
    expect(run.stances[3].named).toBe(offer[2]);
    expect(run.stances[3].slots.filter(Boolean)).toEqual([actions[2]]);
    expect(run.equipped).toEqual([0, 1, 2]);
    expect(swapStances(run, 1, 3)).toBe(true);
    expect(run.equipped).toEqual([0, 3, 2]);
    expect(swapStances(run, 0, 2)).toBe(true);
    expect(run.equipped).toEqual([2, 3, 0]);
    expect(swapStances(run, 1, 1)).toBe(false);
    expect(nextStep(run)).toBe('pick');
  });

  it('upgrades an action once, transforms one into another, and burns one for what it was', () => {
    const run = weekday();
    const at = { stance: 0, slot: 0 };
    expect(changeSlot(run, WEEK, 'upgrade', at)).toEqual([{ kind: 'got', what: 'technique', id: 'attack+' }]);
    expect(changeSlot(run, WEEK, 'upgrade', at)).toEqual([]);
    expect(burnGives(run, WEEK, 'attack')).toEqual({ heal: 5, maxHp: 0 });
    expect(burnGives(run, WEEK, 'charge')).toEqual({ heal: 100, maxHp: 0 });
    run.hp = 20;
    changeSlot(run, WEEK, 'burn', at);
    expect(run).toMatchObject({ hp: 110, maxHp: 110 });
    expect(run.stances[0].slots[0]).toBeNull();
    changeSlot(run, WEEK, 'transform', { stance: 0, slot: 2 });
    const became = run.stances[0].slots[2]!;
    expect(became).not.toBe('block');
    expect(WEEK.techniques[became].upgrade).not.toBeNull();
    expect(upgradeRandom(run, WEEK, 2)).toHaveLength(2);
    expect(run.stances.flatMap((s) => s.slots).filter((id) => id?.endsWith('+'))).toHaveLength(2);
  });
});

describe('injuries', () => {
  it('land in any slot of an equipped stance, empty or not, never one on the bench', () => {
    const hit = { filled: 0, empty: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const run = weekday(seed);
      run.stances.push({ named: 'flow', slots: [null, null, null, null], injuries: [null, null, null, null] });
      expect(injure(run, WEEK, '')).toHaveLength(1);
      expect(run.stances[3].injuries.some(Boolean)).toBe(false);
      const at = slotsFor(run, WEEK, 'treat')[0];
      if (run.stances[at.stance].slots[at.slot]) hit.filled++;
      else hit.empty++;
    }
    expect(hit.filled).toBeGreaterThan(0);
    expect(hit.empty).toBeGreaterThan(0);
  });

  it('cover what is in the slot until treated, and stop once every slot has one', () => {
    const run = weekday();
    const at = { stance: 0, slot: 0 };
    run.stances[0].injuries[0] = 'grip';
    for (const op of ['upgrade', 'transform', 'burn', 'give'] as const) expect(changeSlot(run, WEEK, op, at)).toEqual([]);
    // emptying the slot treats the injury first
    expect(changeSlot(run, WEEK, 'empty', at)).toEqual([{ kind: 'lost', what: 'injury', id: 'grip' }]);
    expect(run.stances[0].slots[0]).toBe('attack');
    for (let i = 0; i < 12; i++) expect(injure(run, WEEK, '')).toHaveLength(1);
    expect(injure(run, WEEK, '')).toEqual([]);
    expect(treatAll(run, WEEK)).toHaveLength(12);
    expect(slotsFor(run, WEEK, 'treat')).toEqual([]);
  });

  it('are treated at the infirmary instead of healing, and Saturday’s doesn’t treat them for free', () => {
    const run = weekday();
    run.phase = 'saturday';
    run.hp = 50;
    run.stances[1].injuries[1] = 'ankle';
    restSaturday(run);
    expect(atInfirmary(run, WEEK, { op: 'treat', at: { stance: 0, slot: 0 } })).toEqual([]);
    expect(nextStep(run)).toBe('infirmary');
    atInfirmary(run, WEEK, { op: 'treat', at: { stance: 1, slot: 1 } });
    expect(run).toMatchObject({ hp: 50, rested: true });
    expect(run.stances[1].injuries[1]).toBeNull();
    expect(nextStep(run)).toBe('duel');
  });
});

describe('events', () => {
  it('come up only when the player has what they need', () => {
    const data = { ...WEEK, events: [{ story: 'hurt', needs: { injury: true } }, { story: 'rich', needs: { gold: 35 } }] };
    const run = weekday();
    run.gold = 0;
    run.schedule.sessions.push({ id: 'e', start: 0, activities: ['event', 'event'] });
    run.session = 'e';
    enter(run, data);
    expect(run.pending).toBeNull();
    injure(run, WEEK, '');
    enter(run, data);
    expect(run.pending).toEqual({ kind: 'story', story: 'hurt' });
  });

  it('start fights once told: for a relic and gold, or one as hard as sparring that pays the same', () => {
    const kindsOf = (run: WeekRun) => (run.pending as { items: { kind: string }[] }).items.map((i) => i.kind);
    const run = weekday();
    run.pending = { kind: 'story', story: 'x' };
    finishStory(run, WEEK, 'relic');
    expect(run.pending).toMatchObject({ kind: 'fight', rounds: 1, event: 'relic' });
    resolveFight(run, WEEK, { outcome: 'won', hp: 50 });
    expect(kindsOf(run)).toEqual(['gold', 'relic']);
    run.pending = { kind: 'story', story: 'x' };
    finishStory(run, WEEK, 'full');
    expect(run.pending).toMatchObject({ kind: 'fight', rounds: 2, stakes: 'elite' });
    resolveFight(run, WEEK, { outcome: 'won', hp: 50 });
    expect(kindsOf(run)).toEqual(expect.arrayContaining(['gold', 'relic', 'technique']));
  });

  it('take max HP and potions, and roll the same after a reload', () => {
    const run = weekday();
    expect(addMaxHp(run, -8)).toEqual([{ kind: 'maxHp', amount: -8 }]);
    expect(run).toMatchObject({ hp: 80, maxHp: 92 });
    expect(losePotion(run)).toEqual([]);
    run.potions = ['tonic'];
    expect(losePotion(run)).toEqual([{ kind: 'lost', what: 'potion', id: 'tonic' }]);
    const rolls = Array.from({ length: 50 }, (_, n) => inkRoll(run, 1, 100, n));
    expect(rolls).toEqual(Array.from({ length: 50 }, (_, n) => inkRoll(run, 1, 100, n)));
    expect(new Set(rolls).size).toBeGreaterThan(20);
    expect(Math.min(...rolls)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...rolls)).toBeLessThanOrEqual(100);
  });
});
