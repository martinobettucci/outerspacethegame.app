/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.15 | docs/MANUAL_PLAN.md §5/§10 | docs/OVERHAUL.md §O6.9 */
import { describe, expect, it } from 'vitest';
import { tuningDrum } from './tuningDrum';

const PREFIX = 'data:image/svg+xml,';
const decode = (uri: string): string => decodeURIComponent(uri.slice(PREFIX.length));

describe('tuningDrum', () => {
  it.each([
    [1, -40, 67],
    [2, 0, 94],
    [3, 40, 121],
  ] as const)('channel %i rests at %i degrees with one amber lamp at x=%i', (channel, angle, x) => {
    const svg = decode(tuningDrum(channel));
    expect(svg).toContain(`rotate(${angle})"><g class="r">`);
    expect(svg.match(/fill="#ffb52e"/g)).toHaveLength(1);
    expect(svg).toContain(`<circle cx="${x}" cy="9" r="1.7" fill="#ffb52e"/>`);
    expect(svg.match(/fill="#3df0ff"/g)).toHaveLength(3);
  });

  it.each([
    [NaN, 1],
    [Infinity, 1],
    [-Infinity, 1],
    [-5, 1],
    [0, 1],
    [2.4, 2],
    [99, 3],
  ] as const)('maps %d to channel %i with finite output', (input, expected) => {
    expect(tuningDrum(input)).toBe(tuningDrum(expected));
    expect(decode(tuningDrum(input))).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('is a URL-encoded 146x55 SVG at 2x, safe in an unquoted CSS url()', () => {
    const uri = tuningDrum(2);
    expect(uri.startsWith(PREFIX)).toBe(true);
    expect(uri.slice(PREFIX.length)).toMatch(/^[\w\-.!~*%]+$/);
    expect(decode(uri)).toContain('width="292" height="110" viewBox="0 0 146 55"');
  });

  it('has no text, scripts or external references', () => {
    const svg = decode(tuningDrum(3));
    expect(svg).not.toMatch(/<(text|title|desc|script|image|foreignObject)|href|url\((?!#)/);
  });

  it('limits animation to users who have not requested reduced motion', () => {
    expect(decode(tuningDrum(1))).toContain('prefers-reduced-motion:no-preference');
  });
});
