/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// cue-bag.test.ts
import { describe, expect, it } from 'vitest';
import { CueBag, type CueCategory, type CuePick } from './cueBag';

const DRAWS = 100_000;
const CATEGORIES: readonly CueCategory[] = ['machine', 'speech', 'button', 'weapon', 'passage'];

function draw(bag: CueBag, key: string, count: number, category: CueCategory, times: number): CuePick[] {
  return Array.from({ length: times }, () => bag.pick(key, count, category));
}

const cents = (rate: number): number => 1200 * Math.log2(rate);

describe('CueBag determinism', () => {
  it('replays for equal seeds and differs for other seeds', () => {
    const a = draw(new CueBag(42), 'step', 6, 'machine', 500);
    const b = draw(new CueBag(42), 'step', 6, 'machine', 500);
    const c = draw(new CueBag(43), 'step', 6, 'machine', 500);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('keeps each key independent of interleaved keys', () => {
    const solo = draw(new CueBag(7), 'a', 5, 'weapon', 300);
    const shared = new CueBag(7);
    const mixed = Array.from({ length: 300 }, () => {
      shared.pick('b', 3, 'button');
      return shared.pick('a', 5, 'weapon');
    });
    expect(mixed).toEqual(solo);
  });
});

describe('CueBag selection', () => {
  it.each([2, 3, 5, 8, 17])('covers every sample per bag without adjacent repeats (count %i)', (count) => {
    const bag = new CueBag(1234);
    let seen = new Set<number>();
    let previous = -1;
    let repeats = 0;
    let brokenBags = 0;
    for (let i = 1; i <= DRAWS; i++) {
      const { index } = bag.pick('gun', count, 'weapon');
      if (index === previous) repeats++;
      previous = index;
      seen.add(index);
      if (i % count === 0) {
        if (seen.size !== count) brokenBags++;
        seen = new Set<number>();
      }
    }
    expect(repeats).toBe(0);
    expect(brokenBags).toBe(0);
  });

  it('has no steady sequence at any lag up to 64', () => {
    const bag = new CueBag(99);
    const order = Uint8Array.from({ length: DRAWS }, () => bag.pick('step', 5, 'machine').index);
    let worst = 0;
    for (let lag = 1; lag <= 64; lag++) {
      let matches = 0;
      for (let i = lag; i < DRAWS; i++) {
        if (order[i] === order[i - lag]) matches++;
      }
      worst = Math.max(worst, matches / (DRAWS - lag));
    }
    expect(worst).toBeLessThan(0.3);
  });

  it('stays in range and avoids repeats when count changes', () => {
    const bag = new CueBag(5);
    let previous = -1;
    let failures = 0;
    for (let i = 0; i < 10_000; i++) {
      const count = 2 + (i % 7);
      const { index } = bag.pick('mixed', count, 'button');
      if (index === previous || index < 0 || index >= count) failures++;
      previous = index;
    }
    expect(failures).toBe(0);
  });
});

describe('CueBag modulation', () => {
  it.each(['machine', 'button'] as const)(
    'audibly varies a single %s sample on every draw',
    (category) => {
      const bag = new CueBag(2024);
      const rates = new Set<number>();
      let previous: CuePick | undefined;
      let tooClose = 0;
      let wrongIndex = 0;
      for (let i = 0; i < DRAWS; i++) {
        const next = bag.pick('only', 1, category);
        if (next.index !== 0) wrongIndex++;
        if (previous !== undefined) {
          const pitchStep = Math.abs(cents(next.rate) - cents(previous.rate));
          const levelStep = Math.abs(20 * Math.log10(next.level / previous.level));
          if (pitchStep < 15 || levelStep < 0.45) tooClose++;
        }
        rates.add(next.rate);
        previous = next;
      }
      expect(wrongIndex).toBe(0);
      expect(tooClose).toBe(0);
      expect(rates.size).toBeGreaterThan(DRAWS * 0.999);
    },
  );

  it.each(CATEGORIES)('keeps %s within safe limits', (category) => {
    const bag = new CueBag(-8.5);
    const fixed = category === 'speech' || category === 'passage';
    let failures = 0;
    for (let i = 0; i < DRAWS; i++) {
      const p = bag.pick('cue', 4, category, (i % 101) / 100);
      const safe =
        p.rate > 0.94 &&
        p.rate < 1.04 &&
        p.level > 0.15 &&
        p.level <= 1 &&
        p.offsetMs >= 0 &&
        p.offsetMs < 20;
      if (!safe || (fixed && (p.rate !== 1 || p.offsetMs !== 0))) failures++;
    }
    expect(failures).toBe(0);
  });

  it.each(CATEGORIES)('makes higher energy louder for %s', (category) => {
    const soft = new CueBag(11);
    const loud = new CueBag(11);
    let failures = 0;
    for (let i = 0; i < 1_000; i++) {
      const quiet = soft.pick('hit', 4, category, 0.2);
      const strong = loud.pick('hit', 4, category, 0.9);
      if (quiet.index !== strong.index || quiet.level >= strong.level) failures++;
    }
    expect(failures).toBe(0);
  });
});

describe('CueBag robustness', () => {
  it('returns finite, valid picks for malformed numbers', () => {
    const odd = [NaN, Infinity, -Infinity, -3, 0, 0.5, 2.7, 1e12];
    let failures = 0;
    for (const seed of odd) {
      const bag = new CueBag(seed);
      for (const count of odd) {
        for (const energy of [...odd, undefined]) {
          for (const category of CATEGORIES) {
            const p = bag.pick('odd', count, category, energy);
            const limit = Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1;
            const valid =
              Number.isInteger(p.index) &&
              p.index >= 0 &&
              p.index < limit &&
              Number.isFinite(p.rate) &&
              p.level > 0 &&
              p.level <= 1 &&
              Number.isFinite(p.offsetMs);
            if (!valid) failures++;
          }
        }
      }
    }
    expect(failures).toBe(0);
  });

  it('treats NaN energy as omitted', () => {
    const a = new CueBag(3).pick('x', 4, 'weapon', NaN);
    const b = new CueBag(3).pick('x', 4, 'weapon');
    expect(a).toEqual(b);
  });
});

describe('CueBag LRU state', () => {
  it('stays at 256 keys and preserves a recently used key', () => {
    const times = 5_000;
    const solo = draw(new CueBag(77), 'hot', 6, 'machine', times);
    const busy = new CueBag(77);
    const hot = Array.from({ length: times }, (_, i) => {
      const result = busy.pick('hot', 6, 'machine');
      busy.pick(`cold-${i}`, 3, 'button');
      return result;
    });
    expect(busy.size).toBe(256);
    expect(hot).toEqual(solo);
  });

  it('gives an evicted key a fresh sequence when it returns', () => {
    const bag = new CueBag(77);
    const first = draw(bag, 'gun', 8, 'weapon', 20);
    for (let i = 0; i < 256; i++) bag.pick(`other-${i}`, 2, 'button');
    const second = draw(bag, 'gun', 8, 'weapon', 20);
    expect(second).not.toEqual(first);
  });
});
