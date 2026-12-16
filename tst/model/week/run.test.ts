import { describe, expect, it } from 'vitest';
import { WEEK } from '../../../src/data/week';
import {
  addHp, buy, choices, claimReward, drink, enter, finishStory, here, join, leaveRewards, leaveShop, newWeekRun, nextStep, pickBoon, resolveFight, restSaturday,
  startDuel,
} from '../../../src/model/week/run';
import type { WeekRun } from '../../../src/model/week/types';

/** Plays a run through, always taking the first choice and winning every fight at the HP it had. */
const playThrough = (run: WeekRun): string[] => {
  const steps: string[] = [];
  for (let guard = 0; guard < 300; guard++) {
    const step = nextStep(run);
    steps.push(step);
    if (step === 'over') break;
    if (step === 'story') finishStory(run, WEEK);
    else if (step === 'boon' && run.pending?.kind === 'boon') pickBoon(run, WEEK, run.pending.offer[0]);
    else if (step === 'pick') join(run, choices(run)[0].id);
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
  it('opens on Sunday: the reveal, then a boon', () => {
    const run = newWeekRun(7, WEEK);
    expect(WEEK.enemies.duel).toContain(run.opponent);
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
      const run = newWeekRun(seed, WEEK);
      const steps = playThrough(run);
      expect(run.phase).toBe('won');
      expect(here(run)?.slot).toBe(14);
      expect(run.done.length).toBe(15);
      expect(steps.filter((s) => s === 'rest')).toHaveLength(1);
      expect(steps.lastIndexOf('rest')).toBeLessThan(steps.lastIndexOf('duel'));
    }
  });

  it('only offers camps that start where the player is', () => {
    const run = newWeekRun(3, WEEK);
    finishStory(run, WEEK);
    pickBoon(run, WEEK, (run.pending as { offer: string[] }).offer[0]);
    for (let guard = 0; guard < 100 && run.phase === 'week'; guard++) {
      const step = nextStep(run);
      if (step === 'pick') {
        const at = here(run);
        for (const camp of choices(run)) {
          const first = run.map.nodes[camp.nodes[0]];
          expect(at ? at.next : []).toEqual(at ? expect.arrayContaining([first.id]) : []);
          if (!at) expect(first.slot).toBe(0);
        }
        join(run, choices(run)[choices(run).length - 1].id);
      } else if (step === 'enter') enter(run, WEEK);
      else if (step === 'fight') resolveFight(run, WEEK, { outcome: 'won', hp: run.hp });
      else if (step === 'reward') leaveRewards(run, WEEK);
      else if (step === 'shop') leaveShop(run, WEEK);
      else if (step === 'story') finishStory(run, WEEK);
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
      run.map.nodes[id] = { id, slot, column: 0, activity: 'event', next: [] };
      run.map.camps.push({ id: `camp-${id}`, nodes: [id], instructor: null, students: [] });
      run.camp = `camp-${id}`;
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
});
