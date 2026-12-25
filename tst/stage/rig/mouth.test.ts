import { describe, expect, it } from 'vitest';
import { Mouth, type MouthShape } from '../../../src/stage/rig/mouth';

const shapes = (mouth: Mouth, ms: number, talking: boolean): MouthShape[] => {
  const out: MouthShape[] = [];
  for (let t = 0; t < ms; t += 10) {
    const shape = mouth.step(10, talking);
    if (out[out.length - 1] !== shape) out.push(shape);
  }
  return out;
};

describe('Mouth', () => {
  it('stays shut until they talk', () => {
    expect(shapes(new Mouth(() => 0.5), 1000, false)).toEqual(['closed']);
  });

  it('opens and shuts through half while they talk', () => {
    expect(shapes(new Mouth(() => 0.5), 1000, true).slice(0, 6)).toEqual(['half', 'open', 'half', 'closed', 'half', 'open']);
  });

  it('sometimes only half opens', () => {
    expect(shapes(new Mouth(() => 0), 600, true).slice(0, 4)).toEqual(['half', 'closed', 'half', 'closed']);
  });

  it('shuts soon after they stop, from any shape', () => {
    for (let talked = 10; talked < 1000; talked += 10) {
      const mouth = new Mouth(() => 0.5);
      shapes(mouth, talked, true);
      expect(shapes(mouth, 350, false).pop()).toBe('closed');
    }
  });
});
