/** The knight's data (`data/enemies/knight.ts`): her cut leaves time to block after a missed evade, sharpened or not; Trinity Edge's order and windows. */
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../../src/data/battle';
import { KNIGHT } from '../../../src/data/enemies/knight';
import { ENEMY_TECHNIQUES } from '../../../src/data/enemies/techniques';
import { patternTimes } from '../../../src/model/battle/enemy';
import type { EnemyAttackDef } from '../../../src/model/battle/types';

const cut = KNIGHT.behavior.rotation.flatMap((rule) => ('attack' in rule && rule.attack.name === 'Longsword Cut' ? [rule.attack] : []))[0];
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
  /** When the indicator is in each arc, before it lands: the first pass after it appears. */
  const passes = attack.hits.map((hit, i) => {
    const at = (degrees: number) => (degrees / PLAYER.indicatorSpeed) * 1000;
    const lap = at(hit.offset - hit.width / 2) < appears[i] ? 360 : 0;
    return { from: at(lap + hit.offset - hit.width / 2), to: at(lap + hit.offset + hit.width / 2) };
  });

  it('is a sigil, a cut, then a jab', () => {
    expect(attack.hits.map((hit) => [!!hit.cast, hit.damage])).toEqual([[true, 12], [false, 12], [false, 6]]);
    expect([...lands].sort((a, b) => a - b)).toEqual(lands);
  });

  it('can be struck, then evaded with time to block, then blocked', () => {
    const [sigil, cut, jab] = passes;
    expect(sigil.to).toBeLessThan(lands[0]);
    // the sigil is over before the cut has to be evaded
    expect(cut.from).toBeGreaterThan(lands[0]);
    expect(lands[1] - cut.to).toBeGreaterThanOrEqual(500);
    // the jab can only be evaded at the very end
    expect(jab.from).toBeGreaterThan(lands[1]);
    expect(lands[2] - jab.from).toBeGreaterThan(50);
    expect(lands[2] - jab.from).toBeLessThan(100);
  });
});
