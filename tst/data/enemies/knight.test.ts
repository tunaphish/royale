/** The knight's data (`data/enemies/knight.ts`): her cut leaves time to block after a missed evade, sharpened or not; Trinity Edge's order and windows. */
import { describe, expect, it } from 'vitest';
import { MATCH_CONTENT, OPENING_LOADOUT, PLAYER } from '../../../src/data/battle';
import { KNIGHT } from '../../../src/data/enemies/knight';
import { ENEMY_TECHNIQUES } from '../../../src/data/enemies/techniques';
import type { Duel } from '../../../src/model/battle/duel';
import { Match } from '../../../src/model/battle/match';
import { patternTimes } from '../../../src/model/battle/enemy';
import type { EnemyAttackDef } from '../../../src/model/battle/types';

const cut = KNIGHT.behavior.strings.flatMap(({ moves }) => moves.flatMap((move) => ('name' in move && move.name === 'Longsword Cut' ? [move] : [])))[0];
const sharpened = ENEMY_TECHNIQUES.sharpened.effect;

/** For each hit: ms from the indicator leaving its arc to it landing. */
const blockTimes = (attack: EnemyAttackDef): number[] => {
  const { beats, startsAt } = patternTimes(attack, 0, 1);
  const lands = (i: number) => (attack.hits.length > 1 ? startsAt + beats[i] : attack.hits[i].windupMs);
  return attack.hits.map((hit, i) => lands(i) - ((hit.offset + hit.width / 2) / PLAYER.indicatorSpeed) * 1000);
};

describe("the knight's Longsword Cut", () => {
  it('leaves half a second to block after a missed evade', () => {
    for (const ms of blockTimes(cut)) expect(ms).toBeGreaterThanOrEqual(500);
  });

  it('does too once Sharpened, each of its two cuts', () => {
    if (sharpened.kind !== 'hone') throw new Error('Sharpened hones');
    const honed = { ...cut, hits: sharpened.attacks['Longsword Cut'].hits! };
    expect(honed.hits).toHaveLength(2);
    for (const ms of blockTimes(honed)) expect(ms).toBeGreaterThanOrEqual(500);
  });
});

describe("the knight's Trinity Edge", () => {
  const { effect } = ENEMY_TECHNIQUES['trinity-edge'];
  if (effect.kind !== 'attack') throw new Error('Trinity Edge is an attack');
  const { attack } = effect;
  const { appears, beats, startsAt } = patternTimes(attack, 0, 1);
  const lands = beats.map((beat) => startsAt + beat);
  /** When each arc shows: with the rest, or its `showsMs` before it lands. */
  const shows = attack.hits.map((hit, i) => Math.max(appears[i], lands[i] - (hit.showsMs ?? Infinity)));
  /** When the indicator is in each arc, before it lands: the first pass after it shows. */
  const passes = attack.hits.map((hit, i) => {
    const at = (degrees: number) => (degrees / PLAYER.indicatorSpeed) * 1000;
    let lap = 0;
    while (at(lap + hit.offset - hit.width / 2) < shows[i]) lap += 360;
    return { from: at(lap + hit.offset - hit.width / 2), to: at(lap + hit.offset + hit.width / 2) };
  });

  it('is a sigil, a cut, then a jab', () => {
    expect(attack.hits.map((hit) => [!!hit.cast, hit.damage])).toEqual([[true, 12], [false, 12], [false, 6]]);
    expect([...lands].sort((a, b) => a - b)).toEqual(lands);
  });

  it('can be struck, then evaded with time to block, then blocked', () => {
    const [sigil, cut, jab] = passes;
    // at least twice round before it lands, the cut and jab hidden until then
    expect(sigil.to + 2250).toBeLessThan(lands[0]);
    expect(shows[1]).toBeGreaterThanOrEqual(4500);
    expect(shows[2]).toBeGreaterThanOrEqual(4500);
    // the sigil is over before the cut has to be evaded
    expect(cut.from).toBeGreaterThan(lands[0]);
    expect(lands[1] - cut.to).toBeGreaterThanOrEqual(500);
    // the jab can only be evaded at the very end
    expect(jab.from).toBeGreaterThan(lands[1]);
    expect(lands[2] - jab.from).toBeGreaterThan(50);
    expect(lands[2] - jab.from).toBeLessThan(100);
  });
});

describe("the knight's strings", () => {
  /** The names of what she does in an HP bar, `changes` made as she announces things. */
  const plays = (bar: number, count: number, change: (duel: Duel, names: string[]) => void = () => {}): string[] => {
    const match = new Match(MATCH_CONTENT, KNIGHT, OPENING_LOADOUT, {}, () => 0);
    let duel = match.startRound()!;
    for (let b = 1; b < bar; b++) {
      duel.result = 'won';
      match.endRound();
      duel = match.startRound()!;
    }
    const names: string[] = [];
    while (names.length < count) {
      duel.health = PLAYER.health;
      for (const e of duel.tick(50)) {
        if (e.kind !== 'announce') continue;
        names.push(e.attack.name);
        change(duel, names);
      }
    }
    return names;
  };

  it('replates one full string after a plate breaks, at the soonest', () => {
    // broken on the first move of her first string
    const names = plays(1, 7, (duel, done) => {
      if (done.length === 1) duel.enemy.sunder(duel.enemy.techniques[0].arcs[0].angle);
    });
    expect(names.indexOf('Replate')).toBe(6);
  });

  it('does two other strings between Trinity Edges, at the least', () => {
    const names = plays(3, 15);
    expect(names.flatMap((name, i) => (name === 'Trinity Edge' ? [i] : []))).toEqual([0, 7, 14]);
  });
});
