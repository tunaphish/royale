import { describe, expect, it } from 'vitest';
import { placeShot, ShotMove, WIDE } from '../../src/stage/camera';

const place = (zoom: number, x: number, y: number, depth = 1) =>
  placeShot({ zoom, x, y }, depth, 400, 900, 600, { zoom: 0, left: 0, top: 0 });

describe('placeShot', () => {
  it('leaves the stage as it is when wide, wherever it points', () => {
    expect(place(1, 0.5, 0.5)).toEqual({ zoom: 1, left: 0, top: 0 });
    expect(place(1, 0.9, 0.1)).toEqual({ zoom: 1, left: 0, top: 0 });
  });

  it('puts the point in the middle of the part in view', () => {
    const { zoom, left, top } = place(2, 0.4, 0.5);
    expect(160 * zoom + left).toBeCloseTo(200);
    expect(300 * zoom + top).toBeCloseTo(300);
  });

  it('never looks past the edges', () => {
    for (const [x, y] of [[0, 0], [1, 1], [0, 1]]) {
      const { zoom, left, top } = place(2, x, y);
      expect(left).toBeLessThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(0);
      expect(400 * zoom + left).toBeGreaterThanOrEqual(400);
      expect(900 * zoom + top).toBeGreaterThanOrEqual(900);
    }
  });

  it('moves far layers less', () => {
    expect(place(3, 0.5, 0.5, 0.5).zoom).toBe(2);
  });
});

describe('ShotMove', () => {
  it('cuts, and moves over time from wherever it is', () => {
    const move = new ShotMove();
    expect(move.now).toEqual(WIDE);
    move.go({ zoom: 2, x: 0.5, y: 0.3 }, 0);
    expect(move.now).toEqual({ zoom: 2, x: 0.5, y: 0.3 });
    move.go({ zoom: 3, x: 0.5, y: 0.3 }, 1000);
    move.step(500);
    expect(move.now.zoom).toBeCloseTo(2.5);
    move.step(5000);
    expect(move.now.zoom).toBe(3);
  });
});
