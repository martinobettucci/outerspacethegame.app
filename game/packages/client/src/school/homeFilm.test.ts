/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME_FILM_LOOP, homeFilm, homeFilmPose } from './homeFilm';

type State = Record<string, unknown>;
type Entry = readonly [name: string, ...args: unknown[]];
interface PaintCall {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly state: State;
}
interface Recorder {
  readonly ctx: CanvasRenderingContext2D;
  readonly log: Entry[];
  readonly paints: PaintCall[];
  readonly state: () => State;
  readonly depth: () => number;
}

const PAINTS = new Set(['fill', 'stroke', 'fillRect']);
/** Whitelist: text, images, patterns, pixel readback and transform resets are all rejected. */
const ALLOWED = new Set([
  'save',
  'restore',
  'translate',
  'scale',
  'rotate',
  'beginPath',
  'closePath',
  'moveTo',
  'lineTo',
  'ellipse',
  'rect',
  'clip',
  'fill',
  'stroke',
  'fillRect',
  'setLineDash',
  'createLinearGradient',
  'createRadialGradient',
  'addColorStop',
]);
const COLOR = /^(#[0-9a-f]{6}|rgba\(\d{1,3},\d{1,3},\d{1,3},[01]\.\d{3}\))$/;
const SIZES = [
  [280, 127],
  [1120, 508],
  [640, 640],
  [320, 900],
  [2400, 60],
  [40, 4000],
  [1, 1],
] as const;
const TIMES = Array.from({ length: 73 }, (_, i) => i / 2);

/** Minimal 2D context: logs calls and assignments, and emulates the state stack. */
function recorder(initial: State = {}, failing?: string): Recorder {
  const log: Entry[] = [];
  const paints: PaintCall[] = [];
  const stack: State[] = [];
  let state: State = { globalAlpha: 1, globalCompositeOperation: 'source-over', ...initial };
  let gradients = 0;
  const method =
    (name: string) =>
    (...args: unknown[]): unknown => {
      if (name === failing) throw new Error(`failing ${name}`);
      log.push([name, ...args]);
      if (name === 'save') stack.push({ ...state });
      if (name === 'restore') {
        const previous = stack.pop();
        if (!previous) throw new Error('restore without save');
        state = previous;
      }
      if (PAINTS.has(name)) paints.push({ name, args, state: { ...state } });
      if (name === 'createLinearGradient' || name === 'createRadialGradient') {
        gradients += 1;
        return {
          id: `gradient-${gradients}`,
          addColorStop: (offset: number, color: string): void => {
            log.push(['addColorStop', offset, color]);
          },
        };
      }
      return undefined;
    };
  const target: object = {};
  const ctx = new Proxy(target, {
    get: (_target, key) => (String(key) in state ? state[String(key)] : method(String(key))),
    set: (_target, key, value: unknown) => {
      state[String(key)] = value;
      const shown = typeof value === 'object' && value !== null && 'id' in value ? value.id : value;
      log.push([`set ${String(key)}`, shown]);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, log, paints, state: () => state, depth: () => stack.length };
}

function render(
  t: number,
  options: { w?: number; h?: number; progress?: number; still?: boolean } = {},
): Recorder {
  const { w = 280, h = 127, progress = 0.5, still = false } = options;
  const r = recorder();
  homeFilm(r.ctx, w, h, progress, t, still);
  return r;
}

/** Collects violations so that a failure lists the offending calls instead of the whole log. */
function violations(log: readonly Entry[]): string[] {
  const bad: string[] = [];
  for (const [name, ...args] of log) {
    const report = (why: string): void => {
      bad.push(`${why}: ${name}(${args.map(String).join(', ')})`);
    };
    const numbers = args.flat().filter((arg): arg is number => typeof arg === 'number');
    const num = (index: number): number => numbers[index] ?? Number.NaN;
    if (!numbers.every((value) => Number.isFinite(value))) report('non-finite');
    if (!name.startsWith('set ') && !ALLOWED.has(name)) report('unexpected method');
    if (name === 'ellipse' && !(num(2) >= 0 && num(3) >= 0)) report('radius');
    if (name === 'createRadialGradient' && !(num(2) >= 0 && num(5) >= 0)) report('radius');
    if (name === 'addColorStop' && !(num(0) >= 0 && num(0) <= 1 && COLOR.test(String(args[1]))))
      report('stop');
    if (name === 'set globalAlpha' && !(num(0) >= 0 && num(0) <= 1)) report('alpha');
    if (name === 'set lineWidth' && !(num(0) > 0)) report('line width');
    if (
      (name === 'set fillStyle' || name === 'set strokeStyle') &&
      !COLOR.test(String(args[0])) &&
      !String(args[0]).startsWith('gradient-')
    )
      report('color');
  }
  return bad;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('homeFilm rendering', () => {
  it('is deterministic and uses neither clock nor randomness', () => {
    const random = vi.spyOn(Math, 'random');
    const now = vi.spyOn(Date, 'now');
    const frames = [0, 7.25, 18, 26.5].map((t) => render(t).log);
    const replay = [0, 7.25, 18, 26.5].map((t) => render(t).log);
    const calls = random.mock.calls.length + now.mock.calls.length;
    expect(replay).toEqual(frames);
    expect(calls).toBe(0);
  });

  it('issues only valid, text-free and readback-free calls over the whole loop', () => {
    for (const t of TIMES) expect(violations(render(t).log), `t=${t}`).toEqual([]);
  });

  it.each(SIZES)('stays valid, balanced and bounded at %ix%i', (w, h) => {
    for (const t of [0, 6, 12, 17, 20, 28, 34]) {
      const r = render(t, { w, h });
      expect(violations(r.log)).toEqual([]);
      expect(r.depth()).toBe(0);
      expect(r.log.length).toBeLessThan(15_000);
    }
  });

  it('starts with an opaque full backdrop and returns the caller state untouched', () => {
    const dirty: State = {
      globalAlpha: 0.2,
      globalCompositeOperation: 'destination-out',
      shadowBlur: 9,
      lineWidth: 7,
      fillStyle: '#ff0000',
    };
    const r = recorder(dirty);
    homeFilm(r.ctx, 500, 300, 0.4, 12, false);
    const first = r.paints[0];
    expect(first?.name).toBe('fillRect');
    expect(first?.args).toEqual([0, 0, 500, 300]);
    expect(first?.state).toMatchObject({
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      shadowBlur: 0,
      filter: 'none',
    });
    expect(first?.state['fillStyle']).toMatch(/^#[0-9a-f]{6}$/);
    expect(r.state()).toEqual(dirty);
  });

  it('unwinds the state stack when a drawing call throws', () => {
    for (const method of ['ellipse', 'setLineDash', 'clip', 'createRadialGradient', 'rotate']) {
      const r = recorder({}, method);
      expect(() => homeFilm(r.ctx, 280, 127, 0, 12, false)).toThrow(`failing ${method}`);
      expect(r.depth()).toBe(0);
    }
  });

  it('draws nothing on an unusable surface', () => {
    for (const [w, h] of [
      [0, 127],
      [280, 0],
      [-1, 20],
      [Number.NaN, 20],
      [20, Number.POSITIVE_INFINITY],
    ] as const) {
      expect(render(3, { w, h }).log).toEqual([]);
    }
  });

  it('keeps moving when the lesson is complete', () => {
    for (const t of TIMES) {
      const before = JSON.stringify(render(t, { progress: 1 }).log);
      expect(JSON.stringify(render(t + 0.25, { progress: 1 }).log) === before, `t=${t}`).toBe(false);
    }
  });

  it('uses progress for the edge trim only', () => {
    const start = render(9, { progress: 0 }).log;
    const end = render(9, { progress: 1 }).log;
    expect(end).toHaveLength(start.length);
    const changed = end.filter((entry, i) => JSON.stringify(entry) !== JSON.stringify(start[i]));
    expect(changed).toHaveLength(1);
    const [name, , y, width] = changed[0] ?? [];
    expect(name).toBe('fillRect');
    expect(Number(y)).toBeGreaterThan(120);
    expect(Number(width)).toBeGreaterThan(200);
  });

  it('clamps progress and tolerates invalid progress or time', () => {
    expect(render(9, { progress: 4 }).log).toEqual(render(9, { progress: 1 }).log);
    expect(render(9, { progress: -4 }).log).toEqual(render(9, { progress: 0 }).log);
    expect(render(9, { progress: Number.NaN }).log).toEqual(render(9, { progress: 0 }).log);
    expect(render(Number.NaN).log).toEqual(render(0).log);
    expect(violations(render(-1234.5).log)).toEqual([]);
  });

  it('freezes one rich frame with both phosphor families when still', () => {
    const still = render(0, { still: true });
    expect(render(17.3, { still: true }).log).toEqual(still.log);
    expect(render(Number.NaN, { still: true }).log).toEqual(still.log);
    expect(still.paints.length).toBeGreaterThan(300);
    const colors = still.log.map((entry) => String(entry[1]));
    expect(colors.some((color) => color.startsWith('rgba(255,190,85'))).toBe(true);
    expect(colors.some((color) => color.startsWith('rgba(184,246,238'))).toBe(true);
  });
});

describe('homeFilmPose choreography', () => {
  // One full loop; it crosses the dark cut, so order it by phase for the monotonic checks.
  const ordered = Array.from({ length: HOME_FILM_LOOP * 40 }, (_, i) => homeFilmPose(i / 40)).sort(
    (a, b) => a.phase - b.phase,
  );

  it('loops without drift, including negative time', () => {
    for (const t of [0, 5.5, 19, 30])
      for (const loops of [-2, 1, 50]) {
        const a = homeFilmPose(t);
        const b = homeFilmPose(t + loops * HOME_FILM_LOOP);
        expect(b.phase).toBeCloseTo(a.phase, 8);
        expect(b.ship.x).toBeCloseTo(a.ship.x, 6);
      }
  });

  it('opens on a visible frame and hides the loop cut', () => {
    expect(homeFilmPose(0).shade).toBe(0);
    expect(ordered[0]?.shade).toBeGreaterThan(0.95);
    expect(ordered[ordered.length - 1]?.shade).toBeGreaterThan(0.95);
  });

  it('descends monotonically onto fully deployed gear', () => {
    let previous = Number.POSITIVE_INFINITY;
    for (const pose of ordered) {
      expect(pose.altitude).toBeLessThanOrEqual(previous + 1e-9);
      previous = pose.altitude;
      if (pose.altitude < 1) expect(pose.gear).toBe(1);
      if (pose.compression > 0) expect(pose.altitude).toBe(0);
    }
    expect(previous).toBe(0);
  });

  it('lowers the gangway only after touchdown and holds it while passengers leave', () => {
    for (const pose of ordered) {
      if (pose.gangway > 0) {
        expect(pose.altitude).toBe(0);
        expect(pose.thrust).toBe(0);
      }
      if (pose.phase >= 23.2) expect(pose.gangway).toBe(1);
    }
  });

  it('keeps every normalised value in range and visits the five chapters in order', () => {
    for (const { gear, thrust, gangway, shade, compression } of ordered) {
      for (const value of [gear, thrust, gangway, shade]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
      expect(compression).toBeGreaterThanOrEqual(0);
      expect(compression).toBeLessThan(3);
    }
    const chapters = ordered
      .map((pose) => pose.chapter)
      .filter((chapter, i, all) => chapter !== all[i - 1]);
    expect(chapters).toEqual([0, 1, 2, 3, 4]);
  });

  it('freezes on a landed ship with its gangway down', () => {
    const pose = homeFilmPose(3, true);
    expect(pose).toEqual(homeFilmPose(29, true));
    expect(pose).toMatchObject({ altitude: 0, gear: 1, gangway: 1, shade: 0, chapter: 4 });
  });
});
