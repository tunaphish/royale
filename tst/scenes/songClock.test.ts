import { describe, expect, it } from 'vitest';
import { SongClock, type TimedSong } from '../../src/scenes/common/songClock';

const fake = (song: Partial<{ locked: boolean; at: number | null; missing: boolean }> = {}) => {
  const state = { locked: false, at: null as number | null, missing: false, ...song, starts: [] as number[] };
  return Object.assign(state, {
    start(ms: number) {
      state.starts.push(ms);
      if (!state.missing) state.at = ms;
    },
  }) satisfies TimedSong & { starts: number[] };
};

describe('SongClock', () => {
  it('starts the song and tells its time, not the frames', () => {
    const song = fake();
    const clock = new SongClock(song);
    expect(clock.step(16)).toBe(0);
    song.at = 100;
    expect(clock.step(16)).toBe(100);
    expect(song.starts).toEqual([0]);
  });

  it('starts partway in', () => {
    const song = fake();
    expect(new SongClock(song, 15500).step(16)).toBe(15500);
    expect(song.starts).toEqual([15500]);
  });

  it('counts up to the song when it starts before it, then starts it from the top', () => {
    const song = fake();
    const clock = new SongClock(song, -100);
    expect(clock.step(60)).toBe(-40);
    expect(song.starts).toEqual([]);
    expect(clock.step(60)).toBe(0);
    expect(song.starts).toEqual([0]);
  });

  it('runs on frames while sound is locked, and the song joins in where it should be', () => {
    const song = fake({ locked: true });
    const clock = new SongClock(song);
    clock.step(300);
    expect(clock.step(200)).toBe(500);
    song.locked = false;
    clock.step(16);
    expect(song.starts).toEqual([500]);
  });

  it('runs on frames without a song, and never goes back', () => {
    const missing = new SongClock(fake({ missing: true }));
    missing.step(16);
    expect(missing.step(16)).toBe(32);
    const song = fake({ at: 900 });
    const clock = new SongClock(song);
    clock.step(16);
    song.at = 10;
    expect(clock.step(16)).toBe(900);
  });
});
