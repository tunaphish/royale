import { describe, expect, it } from 'vitest';
import { WEEK } from '../../../src/data/week';
import {
  addHp, buy, choices, claimReward, drink, endOf, enter, finishStory, join, leaveRewards, leaveShop, newWeekRun, nextSlot, nextStep, pickBoon, resolveFight,
  restSaturday, sessionOf, startDuel, takeTechnique, techniqueOffer, loadoutActions, setLoadoutSlot,
} from '../../../src/model/week/run';
import type { WeekRun } from '../../../src/model/week/types';

/** Plays a run through, always taking the first choice and winning every fight at the HP it had. */
const playThrough = (run: WeekRun, pick: (options: ReturnType<typeof choices>) => string = (o) => o[0].id): string[] => {
  const steps: string[] = [];
  for (let guard = 0; guard < 300; guard++) {
    const step = nextStep(run);
    steps.push(step);
    if (step === 'over') break;
    if (step === 'story') finishStory(run, WEEK);
    else if (step === 'boon' && run.pending?.kind === 'boon') pickBoon(run, WEEK, run.pending.offer[0]);
    else if (step === 'pick') join(run, pick(choices(run)));
    else if (step === 'enter') enter(run, WEEK);
    else if (step === 'fight') resolveFight(run, WEEK, { outcome: 'won', hp: run.hp });
    else if (step === 'reward') leaveRewards(run, WEEK);
    else if (step === 'shop') leaveShop(run, WEEK);
    else if (step === 'rest') restSaturday(run, WEEK);
    else if (step === 'duel') startDuel(run, WEEK);
  }
  return steps;
};

describe('a duel week', () => {
  it('opens on Sunday: the duel master and the reveal, then a boon', () => {
    const run = newWeekRun(7, WEEK);
    expect(WEEK.enemies.duel).toContain(run.opponent);
    expect(Object.keys(WEEK.masters)).toContain(run.master);
    expect(run.pending).toEqual({ kind: 'story', story: WEEK.masters[run.master].sunday });
    expect(nextStep(run)).toBe('story');
    finishStory(run, WEEK);
    expect(nextStep(run)).toBe('boon');
    pickBoon(run, WEEK, (run.pending as { offer: string[] }).offer[0]);
    expect(run.phase).toBe('week');
    expect(nextStep(run)).toBe('pick');
    expect(choices(run).length).toBeGreaterThan(0);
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
    finishStory(run, WEEK);
    pickBoon(run, WEEK, (run.pending as { offer: string[] }).offer[0]);
    return run;
  };

  it('only offers sessions that haven’t started, and plays a joined one’s slots in order', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const run = monday(seed);
      for (let guard = 0; guard < 100 && run.phase === 'week'; guard++) {
        const step = nextStep(run);
        if (step === 'pick') {
          for (const s of choices(run)) expect(s.start).toBeGreaterThanOrEqual(nextSlot(run));
          // the sessions running now can't be joined
          const running = run.schedule.sessions.filter((s) => s.start < nextSlot(run) && endOf(s) >= nextSlot(run));
          for (const s of running) expect(join(run, s.id)).toBe(false);
          expect(join(run, choices(run)[0].id)).toBe(true);
        } else if (step === 'enter') {
          const session = sessionOf(run, run.session);
          const slot = nextSlot(run);
          enter(run, WEEK);
          if (session && slot >= session.start) expect(run.played[slot]).toEqual({ activity: session.activities[slot - session.start], session: session.id });
        } else if (step === 'fight') resolveFight(run, WEEK, { outcome: 'won', hp: run.hp });
        else if (step === 'reward') leaveRewards(run, WEEK);
        else if (step === 'shop') leaveShop(run, WEEK);
        else if (step === 'story') finishStory(run, WEEK);
      }
    }
  });

  it('plays the slots before a later session as dead slots, rolled on arrival with the fixed slots and rules', () => {
    let dead = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const run = monday(seed);
      // wait for the latest session that starts Wednesday or before: the slots before it are dead
      const later = [...choices(run)].filter((s) => s.start <= 7).pop()!;
      join(run, later.id);
      for (let slot = 0; slot < later.start; slot++) {
        expect(nextStep(run)).toBe('enter');
        enter(run, WEEK);
        const { activity, session } = run.played[slot];
        expect(session).toBeNull();
        if (WEEK.tuning.schedule.fixed[slot]) expect(activity).toBe(WEEK.tuning.schedule.fixed[slot]);
        if (slot < WEEK.tuning.schedule.safeSlots) expect(['elite', 'infirmary']).not.toContain(activity);
        dead++;
        // get through whatever it was
        for (let g = 0; g < 10 && run.pending; g++) {
          if (run.pending.kind === 'fight') resolveFight(run, WEEK, { outcome: 'won', hp: run.hp });
          else if (run.pending.kind === 'reward') leaveRewards(run, WEEK);
          else if (run.pending.kind === 'shop') leaveShop(run, WEEK);
          else if (run.pending.kind === 'story') finishStory(run, WEEK);
        }
      }
      expect(run.session).toBe(later.id);
      expect(nextSlot(run)).toBe(later.start);
    }
    expect(dead).toBeGreaterThan(0);
  });

  it('rolls the same dead slot the same way after a reload', () => {
    const a = monday(11);
    const b = monday(11);
    const later = choices(a).filter((s) => s.start > 0)[0];
    join(a, later.id);
    join(b, later.id);
    enter(a, WEEK);
    enter(b, WEEK);
    expect(a.played).toEqual(b.played);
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
    for (const id of offer) expect(run.techniques).not.toContain(id);
    // a technique needs one of its offer
    expect(claimReward(run, WEEK, index)).toEqual([]);
    expect(claimReward(run, WEEK, index, 'nope')).toEqual([]);
    claimReward(run, WEEK, index, offer[1]);
    expect(run.techniques).toContain(offer[1]);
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
    const played: string[] = [];
    const eventAt = (slot: number) => {
      const id = `e${slot}`;
      run.schedule.sessions.push({ id, start: slot, activities: ['event'] });
      run.session = id;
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
    expect(run.maxHp).toBe(WEEK.start.hp + 10);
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
        run.played = Array.from({ length: slot }, () => ({ activity: 'event' as const, session: null }));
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

  it('offers techniques the player does not have, and takes the one picked', () => {
    const run = newWeekRun(5, WEEK);
    const offer = techniqueOffer(run, WEEK);
    expect(offer).toHaveLength(WEEK.tuning.offer);
    for (const id of offer) expect(run.techniques).not.toContain(id);
    expect(takeTechnique(run, WEEK, offer[1])).toEqual([{ kind: 'got', what: 'technique', id: offer[1] }]);
    expect(run.techniques).toContain(offer[1]);
    expect(takeTechnique(run, WEEK, offer[1])).toEqual([]);
  });
});

describe('the loadout', () => {
  it('starts on the starting kit, and takes only the basics and the active techniques owned, in any slot, twice if wanted', () => {
    const run = newWeekRun(1, WEEK);
    expect(run.stances).toEqual([['buff', 'haste', 'block', 'evade'], ['magic', 'magic', 'evade', null], ['attack', 'magic', 'evade', 'block']]);
    expect(loadoutActions(run, WEEK)).toEqual(['attack', 'evade', 'block', 'magic', 'buff', 'haste']);
    expect(setLoadoutSlot(run, WEEK, 2, 0, 'evade')).toBe(true);
    expect(setLoadoutSlot(run, WEEK, 2, 1, 'charge')).toBe(false);
    run.techniques.push('charge', 'iron-skin');
    expect(setLoadoutSlot(run, WEEK, 2, 1, 'charge')).toBe(true);
    expect(setLoadoutSlot(run, WEEK, 2, 2, 'iron-skin')).toBe(false);
    expect(setLoadoutSlot(run, WEEK, 0, 0, null)).toBe(true);
    expect(setLoadoutSlot(run, WEEK, 3, 0, 'evade')).toBe(false);
    expect(run.stances).toEqual([[null, 'haste', 'block', 'evade'], ['magic', 'magic', 'evade', null], ['evade', 'charge', 'evade', 'block']]);
  });
});
