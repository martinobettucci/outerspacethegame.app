/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.15 | docs/MANUAL_PLAN.md §5/§10 | docs/OVERHAUL.md §O6.9 */
// readNews.test.ts
import { describe, expect, it } from 'vitest';
import { readNews } from './readNews';

const CEL = 0.07;
const BULLETIN =
  'Convoy seven reached the outer moon at dawn, carrying fuel and medicine. ' +
  'Two raiders shadowed the fleet, but turned back near the ice belt.';
const MIXED = 'Łukasz Żółć, Zoë & 東京 — Юрий: 2,400% 🚀';
const STORIES = [
  '',
  '🚀',
  'Hi.',
  BULLETIN,
  MIXED,
  'a'.repeat(5000),
  'go '.repeat(300),
  BULLETIN.repeat(8),
];

const cels = (text: string, seed = 7): number[] => {
  const news = readNews(text, seed);
  return Array.from(
    { length: Math.round(news.duration / CEL) },
    (_, i) => news.at((i + 0.5) * CEL, false).frame,
  );
};
const talking = (text: string): number => cels(text).filter((f) => f >= 1 && f <= 4).length;

describe('readNews', () => {
  it('reads at a natural pace that grows with length', () => {
    const { duration } = readNews(BULLETIN, 7);
    const wordsPerSecond = BULLETIN.split(' ').length / (duration - 26 * CEL);
    expect(wordsPerSecond).toBeGreaterThan(1.8);
    expect(wordsPerSecond).toBeLessThan(3.3);
    expect(duration).toBeGreaterThan(readNews('Hi.', 7).duration);
    expect(readNews(`${BULLETIN} ${BULLETIN}`, 7).duration).toBeGreaterThan(duration);
  });

  it('bounds duration and every channel', () => {
    for (const story of STORIES) {
      const news = readNews(story, 3);
      expect(news.duration).toBeGreaterThanOrEqual(6);
      expect(news.duration).toBeLessThanOrEqual(25);
      for (let t = -0.5; t < news.duration + 0.5; t += 1 / 60) {
        const pose = news.at(t, false);
        expect([0, 1, 2, 3, 4, 5]).toContain(pose.frame);
        expect(Math.abs(pose.lift)).toBeLessThanOrEqual(1);
        expect(Math.abs(pose.tilt)).toBeLessThanOrEqual(0.35);
        for (const value of [pose.attention, pose.level]) {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('is deterministic and independent of sampling order', () => {
    const a = readNews(MIXED, 11);
    const b = readNews(MIXED, 11);
    const times = Array.from({ length: 200 }, (_, i) => i * 0.031);
    const forward = times.map((t) => a.at(t, false));
    const backward = [...times]
      .reverse()
      .map((t) => b.at(t, false))
      .reverse();
    expect(backward).toEqual(forward);
    expect(cels(BULLETIN, 1)).not.toEqual(cels(BULLETIN, 2));
  });

  it('freezes when still and ends on the neutral pose', () => {
    const news = readNews(BULLETIN, 7);
    const rest = news.at(0, true);
    expect(rest).toMatchObject({ frame: 0, lift: 0, tilt: 0, level: 0 });
    for (const t of [0.5, 3, 7.77, news.duration, NaN]) expect(news.at(t, true)).toEqual(rest);
    expect(news.at(news.duration, false)).toEqual(rest);
    expect(news.at(news.duration - 0.1, false).frame).toBe(0);
  });

  it('spaces two-cel blinks plausibly', () => {
    for (const story of STORIES) {
      const track = cels(story);
      const onsets = track.flatMap((f, i) => (f === 5 && track[i - 1] !== 5 ? [i] : []));
      expect(onsets.length).toBeGreaterThan(0);
      expect(track.filter((f) => f === 5).length).toBe(onsets.length * 2);
      onsets.slice(1).forEach((onset, i) => {
        const gap = (onset - (onsets[i] ?? 0)) * CEL;
        expect(gap).toBeGreaterThan(2);
        expect(gap).toBeLessThan(8);
      });
    }
  });

  it('moves the lips for speech only, using every cel', () => {
    expect(new Set(cels(BULLETIN)).size).toBe(6);
    expect(talking('')).toBe(0);
    expect(talking('🚀')).toBe(0);
    expect(talking('Sector 4815')).toBeGreaterThan(talking('Sector'));
    expect(readNews(BULLETIN, 7).at(0.3, false).frame).toBe(0);
  });

  it('never sticks on long or repeated words', () => {
    for (const story of ['a'.repeat(5000), 'm'.repeat(5000), 'go '.repeat(300)]) {
      const track = cels(story).slice(13, -14);
      let run = 0;
      let longest = 0;
      track.forEach((f, i) => {
        run = f === track[i - 1] ? run + 1 : 1;
        longest = Math.max(longest, run);
      });
      expect(longest).toBeLessThanOrEqual(3);
    }
  });
});
