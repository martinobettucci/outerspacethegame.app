/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// stationID.test.ts
import { describe, expect, it } from 'vitest';
import { stationID } from './stationID';

function setup() {
  const log: string[] = [];
  const gradient = {
    addColorStop(offset: number): void {
      if (!(offset >= 0 && offset <= 1)) throw new RangeError('bad stop');
    },
  };
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get:
      (_target, key) =>
      (...args: unknown[]): unknown => {
        log.push(`${String(key)}(${args.join(',')})`);
        return String(key).startsWith('create') ? gradient : undefined;
      },
    set: (_target, key, value) => {
      log.push(`${String(key)}=${String(value)}`);
      return true;
    },
  });
  const ident = stationID(ctx as unknown as CanvasRenderingContext2D);
  const frame = (t: number, still = false): string[] => {
    log.length = 0;
    ident.tick(t, still);
    return [...log];
  };
  return { log, frame };
}

describe('stationID', () => {
  it('builds gradients at init and never during a frame', () => {
    const { log, frame } = setup();
    expect(log.some((l) => l.startsWith('create'))).toBe(true);
    expect(frame(1).some((l) => l.startsWith('create'))).toBe(false);
  });
  it('is deterministic across instances and call order', () => {
    const a = setup(),
      b = setup();
    b.frame(1.4);
    expect(a.frame(0.7)).toEqual(b.frame(0.7));
  });
  it('animates, then holds the last frame after 1.95 s', () => {
    const { frame } = setup();
    expect(frame(0.4)).not.toEqual(frame(0.6));
    expect(frame(5)).toEqual(frame(1.95));
  });
  it('starts fully shuttered', () => {
    const calls = setup().frame(0);
    expect(calls).toContain('fillRect(0,0,384,128)');
    expect(calls).toContain('fillRect(0,128,384,128)');
  });
  it('ignores time in still mode and writes only RLY', () => {
    const { frame } = setup();
    const still = frame(0, true),
      text = still.filter((l) => /^(fill|stroke)Text\(/.test(l));
    expect(still).toEqual(frame(1.2, true));
    expect(text.length).toBeGreaterThan(0);
    expect(text.every((l) => l.startsWith('fillText(RLY,'))).toBe(true);
  });
  it.each([NaN, -1, 0, 0.9, 1.95, Infinity])('stays finite and restores state at t=%s', (t) => {
    const calls = setup().frame(t);
    expect(calls.filter((l) => /NaN|Infinity|undefined/.test(l))).toEqual([]);
    expect(calls.filter((l) => l === 'save()').length).toBe(calls.filter((l) => l === 'restore()').length);
  });
});
