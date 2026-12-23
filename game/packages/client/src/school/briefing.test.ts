/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
// briefing.test.ts
import { describe, expect, it } from 'vitest';
import { briefing } from './briefing';

interface Call {
  readonly op: string;
  readonly args: readonly unknown[];
}

const CHAPTERS = ['scope', 'probe', 'mine', 'crew', 'signal'] as const;
type Chapter = (typeof CHAPTERS)[number];

/** Records every method call and property write, in order. */
function mockContext(): { ctx: CanvasRenderingContext2D; calls: Call[] } {
  const calls: Call[] = [];
  // Capture colour stops and gradient identity by creation order.
  // Comparing function references from two contexts discards the frame.
  const gradients = new Map<object, number>();
  const ctx = new Proxy(
    {},
    {
      get:
        (_target, key) =>
        (...args: unknown[]) => {
          const op = String(key);
          calls.push({ op, args });
          if (!op.startsWith('create')) return;
          const id = gradients.size;
          const paint = {
            addColorStop: (offset: number, colour: string) =>
              calls.push({ op: 'colourStop', args: [id, offset, colour] }),
          };
          gradients.set(paint, id);
          return paint;
        },
      set: (_target, key, value: unknown) => {
        calls.push({
          op: `set:${String(key)}`,
          args: [
            value && typeof value === 'object' && gradients.has(value)
              ? { gradient: gradients.get(value) }
              : value,
          ],
        });
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

function render(chapter: Chapter, progress: number, t = 0, still = false, w = 280, h = 127): Call[] {
  const { ctx, calls } = mockContext();
  briefing(ctx, w, h, chapter, progress, t, still);
  return calls;
}

const count = (calls: readonly Call[], op: string): number => calls.filter((c) => c.op === op).length;

describe.each(CHAPTERS)('briefing: %s', (chapter) => {
  it('emits valid, balanced drawing calls across the whole chapter', () => {
    for (let i = 0; i <= 80; i++) {
      const calls = render(chapter, i / 80, i * 0.37);
      expect(count(calls, 'stroke')).toBeGreaterThan(50);
      expect(count(calls, 'save')).toBe(count(calls, 'restore'));
      for (const { op, args } of calls) {
        for (const arg of args.flat()) {
          if (typeof arg === 'number') expect(Number.isFinite(arg)).toBe(true);
          if (typeof arg === 'string') expect(arg).not.toMatch(/NaN|Infinity|undefined/);
        }
        if (op === 'arc') expect(args[2]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('never uses the font engine', () => {
    const calls = render(chapter, 0.6, 2);
    expect(count(calls, 'fillText') + count(calls, 'strokeText')).toBe(0);
  });

  it('is deterministic', () => {
    expect(render(chapter, 0.43, 3.2)).toEqual(render(chapter, 0.43, 3.2));
  });

  it.each([0, 1, 2, 3])('holds a stable pose at the end of phase %i', (k) => {
    const early = render(chapter, (k + 0.8) / 4);
    const late = render(chapter, (k + 0.95) / 4);
    expect(late.length).toBe(early.length);
    // Only the leader wedge and its hand may move during a hold.
    const changed = early.filter((c, i) => JSON.stringify(c) !== JSON.stringify(late[i]));
    expect(changed.length).toBeLessThanOrEqual(2);
  });

  it('moves between holds', () => {
    expect(render(chapter, 0.3)).not.toEqual(render(chapter, 0.35));
  });

  it('animates ambience with t during a hold', () => {
    expect(render(chapter, 0.99, 1)).not.toEqual(render(chapter, 0.99, 2));
  });

  it('snaps to one pose per phase and ignores t when still', () => {
    const poses = [0, 1, 2, 3].map((k) => {
      const start = render(chapter, k / 4, 5, true);
      expect(render(chapter, (k + 0.9) / 4, 99, true)).toEqual(start);
      return JSON.stringify(start);
    });
    expect(new Set(poses).size).toBe(4);
  });

  it('finishes on the same frame whether live or still', () => {
    expect(render(chapter, 1, 0, false)).toEqual(render(chapter, 1, 0, true));
  });

  it('clamps progress and tolerates non-finite input', () => {
    expect(render(chapter, -3)).toEqual(render(chapter, 0));
    expect(render(chapter, 7)).toEqual(render(chapter, 1));
    expect(render(chapter, Number.NaN, Number.NaN)).toEqual(render(chapter, 0, 0));
  });
});

describe('briefing: frame', () => {
  it('draws a different diagram for every chapter', () => {
    const frames = CHAPTERS.map((c) => JSON.stringify(render(c, 0.5)));
    expect(new Set(frames).size).toBe(CHAPTERS.length);
  });

  it('fits uniformly and centres the tube', () => {
    const calls = render('scope', 0, 0, false, 560, 300);
    expect(calls.find((c) => c.op === 'scale')?.args).toEqual([2, 2]);
    expect(calls.find((c) => c.op === 'translate')?.args).toEqual([0, 23]);
  });

  it.each([
    [0, 127],
    [280, 0],
    [-1, 127],
    [Number.NaN, 127],
    [280, Number.POSITIVE_INFINITY],
  ])('draws nothing at %d x %d', (w, h) => {
    expect(render('mine', 0.5, 0, false, w, h)).toEqual([]);
  });
});
