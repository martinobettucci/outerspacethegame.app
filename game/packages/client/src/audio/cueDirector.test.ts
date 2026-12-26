/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// cue-director.test.ts
import { describe, expect, it } from 'vitest';
import { CueDirector, type Cue, type Visible } from './cueDirector';

/** Follows nextMs until settled or past `end`; proves wakeups are finite. */
function follow(d: CueDirector, start: number, visible: Visible, end = Infinity): Cue {
  let now = start;
  let cue = d.sample(now, visible);
  for (let wakes = 0; cue.nextMs !== null && cue.nextMs <= end; wakes++) {
    expect(wakes).toBeLessThan(200);
    expect(cue.nextMs).toBeGreaterThan(now);
    now = cue.nextMs;
    cue = d.sample(now, visible);
  }
  return cue;
}

function leftBattleAt5s(): CueDirector {
  const d = new CueDirector();
  d.sample(0, 'battle');
  d.sample(750, 'battle');
  d.sample(5_000, 'idle');
  return d;
}

describe('CueDirector', () => {
  it('needs no timer when idle', () => {
    expect(new CueDirector().sample(0, 'idle')).toEqual({ mood: 'idle', energy: 0, nextMs: null });
  });

  it('confirms a tab only after 750 ms', () => {
    const d = new CueDirector();
    expect(d.sample(0, 'battle')).toEqual({ mood: 'idle', energy: 0, nextMs: 750 });
    expect(d.sample(749, 'battle').mood).toBe('idle');
    expect(d.sample(750, 'battle').mood).toBe('battle');
  });

  it('ignores a short tab flicker', () => {
    const d = new CueDirector();
    follow(d, 0, 'work');
    expect(d.sample(5_000, 'idle').nextMs).toBe(5_750);
    expect(d.sample(5_500, 'work')).toEqual({ mood: 'work', energy: 0.4, nextMs: null });
  });

  it('holds battle for 10 s, releases for 13 s, then settles', () => {
    const d = leftBattleAt5s();
    expect(d.sample(14_999, 'idle').mood).toBe('battle');
    const start = d.sample(15_000, 'idle');
    expect(start.mood).toBe('release');
    expect(start.energy).toBeCloseTo(0.8);
    const late = d.sample(27_999, 'idle');
    expect(late.mood).toBe('release');
    expect(late.energy).toBeLessThan(0.001);
    expect(d.sample(28_000, 'idle')).toEqual({ mood: 'idle', energy: 0, nextMs: null });
  });

  it('lets a new event cut the release short', () => {
    const d = leftBattleAt5s();
    const before = d.sample(16_000, 'idle');
    const after = d.sample(16_000, 'idle', 'work');
    expect(before.mood).toBe('release');
    expect(after.mood).toBe('work');
    expect(after.energy).toBeGreaterThan(before.energy);
  });

  it('still releases when other tabs flutter endlessly', () => {
    const d = leftBattleAt5s();
    let cue = d.sample(5_000, 'idle');
    for (let i = 1; i <= 34; i++) cue = d.sample(5_000 + i * 300, i % 2 ? 'work' : 'trade');
    expect(cue.mood).toBe('release');
  });

  it('holds activity for 16 s against events of the other kind', () => {
    const d = new CueDirector();
    const pulse = d.sample(0, 'idle', 'work');
    expect(pulse.mood).toBe('work');
    expect(pulse.energy).toBeCloseTo(0.6);
    expect(d.sample(8_000, 'idle', 'trade').mood).toBe('work');
    expect(d.sample(15_999, 'idle').mood).toBe('work');
    expect(d.sample(16_000, 'idle').mood).toBe('idle');
    expect(d.sample(17_200, 'idle')).toEqual({ mood: 'idle', energy: 0, nextMs: null });
  });

  it('switches activity on a visible change, then rests at background trade', () => {
    const d = new CueDirector();
    d.sample(0, 'idle', 'work');
    expect(d.sample(1_000, 'trade').mood).toBe('work');
    expect(d.sample(1_750, 'trade').mood).toBe('trade');
    expect(follow(d, 1_750, 'trade')).toEqual({ mood: 'trade', energy: 0.12, nextMs: null });
  });

  it('gives battle priority over both activities', () => {
    const d = new CueDirector();
    expect(d.sample(0, 'trade', 'battle').mood).toBe('battle');
    expect(d.sample(100, 'trade', 'work').mood).toBe('battle');
    expect(d.sample(200, 'trade', 'trade').mood).toBe('battle');
  });

  it('bounds repeated pulses and recovers', () => {
    const d = new CueDirector();
    for (let t = 0; t < 1_000; t += 10) {
      const before = d.sample(t, 'idle').energy;
      const after = d.sample(t, 'idle', 'battle').energy;
      expect(after).toBeGreaterThanOrEqual(before);
      expect(after).toBeLessThanOrEqual(1);
    }
    expect(d.sample(3_490, 'idle').energy).toBeCloseTo(0.8);
    expect(follow(d, 3_490, 'idle')).toEqual({ mood: 'idle', energy: 0, nextMs: null });
  });

  it('is idempotent at a fixed time, including a repeated event', () => {
    const d = new CueDirector();
    const first = d.sample(10, 'work', 'battle');
    expect(d.sample(10, 'work', 'battle')).toEqual(first);
    expect(d.sample(10, 'work')).toEqual(first);
  });

  it.each([5_750, 14_000, 15_100, 20_123, 28_000, 3_600_000])(
    'matches punctual sampling when resumed at %i ms',
    (t) => {
      const punctual = leftBattleAt5s();
      follow(punctual, 5_000, 'idle', t);
      expect(leftBattleAt5s().sample(t, 'idle')).toEqual(punctual.sample(t, 'idle'));
    },
  );

  it('resets at once and reconfirms the visible tab', () => {
    const d = new CueDirector();
    follow(d, 0, 'battle');
    expect(d.sample(9_000, 'battle', 'reset')).toEqual({ mood: 'idle', energy: 0, nextMs: 9_750 });
    expect(d.sample(9_750, 'battle').mood).toBe('battle');
  });

  it('clamps clock regressions and rejects non-finite time', () => {
    const d = new CueDirector();
    const cue = d.sample(1_000, 'idle', 'work');
    expect(d.sample(500, 'idle')).toEqual(cue);
    expect(() => d.sample(NaN, 'idle')).toThrow(RangeError);
  });
});
