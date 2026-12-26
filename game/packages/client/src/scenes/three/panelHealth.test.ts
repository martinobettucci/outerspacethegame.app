/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
// panelHealth.test.ts
import { describe, expect, it } from 'vitest';
import { panelHealth } from './panelHealth';

const PREFIX = 'data:image/svg+xml;charset=utf-8,';
const decode = (hp: number, repairing = false): string =>
  decodeURIComponent(panelHealth(hp, repairing).slice(PREFIX.length));

interface Lens {
  r: number;
  g: number;
  b: number;
}
const lenses = (hp: number): Lens[] =>
  [...decode(hp).matchAll(/class="l"[^>]*fill="rgb\((\d+),(\d+),(\d+)\)"/g)].map((m) => ({
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
  }));

describe('panelHealth', () => {
  it('returns a fully percent-encoded SVG data URL', () => {
    const url = panelHealth(0.5, true);
    expect(url.startsWith(PREFIX)).toBe(true);
    expect(url.slice(PREFIX.length)).toMatch(/^(?:[\w.~!-]|%[0-9A-F]{2})+$/);
    expect(decode(0.5)).toContain('width="248" height="32" viewBox="0 0 248 32"');
  });

  it('emits balanced markup without leaked values', () => {
    for (const hp of [0, 0.25, 0.65, 1]) {
      const svg = decode(hp, true);
      const open: string[] = [];
      for (const [, closing, name, selfClosing] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
        if (closing) expect(open.pop()).toBe(name);
        else if (!selfClosing) open.push(name ?? '');
      }
      expect(open).toEqual([]);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('contains no scripts, text or external references', () => {
    const svg = decode(0.8, true);
    expect(svg).not.toMatch(/<(?:script|text|title|image|use|foreignObject)\b|href|@import|\son\w+=/i);
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', '')).not.toMatch(/https?:/);
    expect([...svg.matchAll(/url\((.)/g)].every((m) => m[1] === '#')).toBe(true);
  });

  it('clamps out-of-range and invalid input', () => {
    expect(panelHealth(-3, false)).toBe(panelHealth(0, false));
    expect(panelHealth(Number.NaN, false)).toBe(panelHealth(0, false));
    expect(panelHealth(Number.NEGATIVE_INFINITY, false)).toBe(panelHealth(0, false));
    expect(panelHealth(Number.POSITIVE_INFINITY, false)).toBe(panelHealth(1, false));
    expect(panelHealth('<script>' as unknown as number, false)).toBe(panelHealth(0, false));
  });

  it.each([
    [0, 0],
    [0.001, 1],
    [0.25, 6],
    [0.5, 12],
    [0.65, 16],
    [0.75, 18],
    [1, 24],
  ])('at %f lights %i cells', (hp, count) => expect(lenses(hp)).toHaveLength(count));

  it('reserves the intact frame for full health', () => {
    expect(panelHealth(0.999, false)).not.toBe(panelHealth(1, false));
  });

  it('runs green to cyan when healthy', () => {
    for (const hp of [0.66, 1]) {
      const first = lenses(hp)[0];
      expect(first && first.g > first.b && first.g > first.r).toBe(true);
    }
    const last = lenses(1).at(-1);
    expect(last && last.b > last.g && last.g > last.r).toBe(true);
  });

  it('is amber from 26 to 65 percent and red at 25 or below', () => {
    for (const hp of [0.26, 0.45, 0.65])
      expect(lenses(hp).every((c) => c.r === 255 && c.g >= 130 && c.g <= 180 && c.b < 60)).toBe(true);
    for (const hp of [0.01, 0.25])
      expect(lenses(hp).every((c) => c.r === 255 && c.g < 80 && c.b < 60)).toBe(true);
  });

  it('animates only during repair, and only when motion is welcome', () => {
    expect(decode(0.4)).not.toMatch(/animation|@keyframes/);
    const svg = decode(0.4, true);
    const media = /@media \(prefers-reduced-motion:no-preference\)\{(?:[^{}]*\{[^{}]*\})*\}/;
    expect(svg.match(media)?.[0].match(/animation:/g)).toHaveLength(2);
    expect(svg.replace(media, '')).not.toContain('animation:');
  });

  it('is deterministic with a bounded 202-frame atlas', () => {
    const frames = new Set<string>();
    for (let pct = 0; pct <= 100; pct++)
      for (const repairing of [false, true]) {
        frames.add(panelHealth(pct / 100, repairing));
        expect(panelHealth(pct / 100, repairing)).toBe(panelHealth(pct / 100, repairing));
      }
    expect(frames.size).toBe(202);
  });
});
