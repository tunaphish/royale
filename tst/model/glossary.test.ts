import { describe, expect, it } from 'vitest';
import { entriesOf, factsOf, labelOf } from '../../src/model/glossary';
import { ENEMIES } from '../../src/data/enemies';
import { TECHNIQUES } from '../../src/data/battle';

describe('the glossary', () => {
  it('words keys plainly', () => {
    expect(labelOf('cooldownMs')).toBe('cooldown');
    expect(labelOf('breakDamage')).toBe('break damage');
    expect(labelOf('left-arm')).toBe('left arm');
  });

  it('lays out every leaf: times in seconds, ranges, nested lists as paths, IDs by name', () => {
    const facts = factsOf(
      { cost: 2, cooldownMs: 4500, gapMs: [500, 800], uses: { kind: 'once' }, hits: [{ damage: 7 }, { damage: 8 }], pool: ['maul'] },
      (id) => (id === 'maul' ? 'Maul' : id),
    );
    expect(facts).toEqual([
      { label: 'cost', value: '2' },
      { label: 'cooldown', value: '4.5s' },
      { label: 'gap', value: '0.5s–0.8s' },
      { label: 'uses / kind', value: 'once' },
      { label: 'hits 1 / damage', value: '7' },
      { label: 'hits 2 / damage', value: '8' },
      { label: 'pool', value: 'Maul' },
    ]);
  });

  it('has an entry for every enemy and technique, without repeating name and description', () => {
    const enemies = entriesOf(ENEMIES);
    expect(enemies.map((e) => e.id)).toEqual(Object.keys(ENEMIES));
    const techniques = entriesOf(TECHNIQUES);
    expect(techniques).toHaveLength(Object.keys(TECHNIQUES).length);
    for (const entry of techniques) {
      expect(entry.description).toBeTruthy();
      expect(entry.facts.some((f) => f.label === 'name' || f.label === 'description')).toBe(false);
      expect(entry.facts.some((f) => f.label === 'cost')).toBe(true);
    }
  });
});
