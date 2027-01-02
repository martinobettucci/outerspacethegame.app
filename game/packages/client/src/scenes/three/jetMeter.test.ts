/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { describe, expect, it } from 'vitest';
import { jetMeter } from './jetMeter';

const PREFIX = 'data:image/svg+xml;charset=utf-8,';
const decode = (url: string): string => decodeURIComponent(url.slice(PREFIX.length));

describe('jetMeter', () => {
  it('returns a fully encoded SVG data URL at the intended size', () => {
    const url = jetMeter(0.4, 0.7);
    expect(url.startsWith(PREFIX)).toBe(true);
    expect(url.slice(PREFIX.length)).toMatch(/^[A-Za-z0-9\-_.!~*%]+$/);
    expect(decode(url)).toContain('width="120" height="62" viewBox="0 0 120 62"');
  });

  it('emits balanced tags and no invalid numbers', () => {
    const svg = decode(jetMeter(1, 0.5));
    const stack: string[] = [];
    for (const [, close, name, self] of svg.matchAll(/<(\/?)([A-Za-z]+)[^>]*?(\/?)>/g)) {
      if (close) expect(stack.pop()).toBe(name);
      else if (!self) stack.push(name ?? '');
    }
    expect(stack).toEqual([]);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('contains no scripts, external references, text nodes or filters', () => {
    const svg = decode(jetMeter(1, 1));
    expect(svg).not.toMatch(/<(script|foreignObject|image|text|filter)|href|\son\w+=/i);
    expect(svg.match(/https?:/g)).toHaveLength(1); // the SVG namespace only
    expect(svg).not.toMatch(/url\((?!#)/);
  });

  it('sanitizes out-of-range and non-finite inputs', () => {
    for (const low of [NaN, -1, -0, -Infinity]) expect(jetMeter(low, low)).toBe(jetMeter(0, 0));
    for (const high of [1.01, 99, Infinity]) expect(jetMeter(high, high)).toBe(jetMeter(1, 1));
  });

  it('holds each 1/8 bucket and reserves the last state for 1', () => {
    for (let k = 0; k < 8; k++) {
      expect(jetMeter((k + 0.99) / 8, 0)).toBe(jetMeter(k / 8, 0));
      expect(jetMeter((k + 1) / 8, 0)).not.toBe(jetMeter(k / 8, 0));
    }
    expect(jetMeter(0.999, 0)).not.toBe(jetMeter(1, 0));
  });

  it('produces 81 distinct atlas frames', () => {
    const frames = new Set<string>();
    for (let h = 0; h <= 8; h++) for (let t = 0; t <= 8; t++) frames.add(jetMeter(h / 8, t / 8));
    expect(frames.size).toBe(81);
  });

  it('places the needles at the calculated angles', () => {
    const middle = decode(jetMeter(0.5, 0.5));
    expect(middle).toContain('M60 49L60 12'); // heat, radius 80
    expect(middle).toContain('M60 49L60 25'); // thrust, radius 67
    expect(decode(jetMeter(1, 0))).toContain('M85.27 57.21L107.02 27.28');
  });

  it('keeps idle needles still and pulses the warning jewel only in the red zone', () => {
    expect(decode(jetMeter(0, 0))).not.toMatch(/class="[ab]"/);
    expect(decode(jetMeter(0.74, 0.74))).not.toContain('class="p"');
    expect(decode(jetMeter(0.75, 0))).toContain('class="p"');
    expect(decode(jetMeter(0, 0.75))).toContain('class="p"');
  });
});
