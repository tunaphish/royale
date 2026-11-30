import { describe, expect, it } from 'vitest';
import { BLIP_LENGTH_MS, renderBlip, type BlipWave } from '../../src/model/blip';

const RATE = 44100;

/** Counts upward zero crossings, which is how many cycles the blip ran. */
const cycles = (samples: Float32Array): number => {
  let count = 0;
  for (let i = 1; i < samples.length; i += 1) if (samples[i - 1] < 0 && samples[i] >= 0) count += 1;
  return count;
};

describe('renderBlip', () => {
  it('lasts the default length unless given one', () => {
    expect(renderBlip({ wave: 'square', freq: 440 }, RATE).length).toBe(Math.round((BLIP_LENGTH_MS / 1000) * RATE));
    expect(renderBlip({ wave: 'square', freq: 440, length: 20 }, RATE).length).toBe(Math.round(0.02 * RATE));
  });

  it('plays at its frequency', () => {
    // 50ms at 400Hz is 20 cycles
    expect(cycles(renderBlip({ wave: 'sine', freq: 400 }, RATE))).toBeCloseTo(20, -0.5);
  });

  it('slides up when slide is positive', () => {
    const plain = cycles(renderBlip({ wave: 'sine', freq: 400 }, RATE));
    expect(cycles(renderBlip({ wave: 'sine', freq: 400, slide: 1200 }, RATE))).toBeGreaterThan(plain + 5);
  });

  it.each<BlipWave>(['square', 'saw', 'triangle', 'sine'])('%s stays within -1 to 1 and ends silent', (wave) => {
    const samples = renderBlip({ wave, freq: 300 }, RATE);
    expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(0.2);
    expect(Math.abs(samples[0])).toBeLessThan(0.05);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.05);
  });
});
