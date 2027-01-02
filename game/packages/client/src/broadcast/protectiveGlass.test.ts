/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// protectiveGlass.test.ts
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { protectiveGlass } from './protectiveGlass';

let made = 0;
class FakePath {
  points: number[][] = [];
  constructor() {
    made++;
  }
  moveTo(...p: number[]) {
    this.points.push(p);
  }
  lineTo(...p: number[]) {
    this.points.push(p);
  }
  rect(...p: number[]) {
    this.points.push(p);
  }
  closePath() {}
}
class FakeGradient {
  stops: string[] = [];
  constructor() {
    made++;
  }
  addColorStop(_offset: number, css: string) {
    this.stops.push(css);
  }
}
const initial = {
  globalAlpha: 1,
  globalCompositeOperation: 'source-over',
  fillStyle: '' as unknown,
  strokeStyle: '' as unknown,
  lineWidth: 1,
  lineJoin: 'miter',
};
type Op = typeof initial & { name: string; args: unknown[] };

function rig(seed = 7) {
  const state = { ...initial },
    stack: (typeof initial)[] = [],
    ops: Op[] = [];
  const log =
    (name: string) =>
    (...args: unknown[]) => {
      ops.push({ ...state, name, args });
    };
  const methods: Record<string, unknown> = {
    save: () => {
      stack.push({ ...state });
    },
    restore: () => {
      Object.assign(state, stack.pop());
    },
    createLinearGradient: () => new FakeGradient(),
    createRadialGradient: () => new FakeGradient(),
  };
  for (const name of ['clearRect', 'fillRect', 'fill', 'stroke', 'clip', 'translate', 'scale'])
    methods[name] = log(name);
  const ctx = new Proxy(state, { get: (target, key) => Reflect.get(target, key) ?? methods[String(key)] });
  const glass = protectiveGlass(ctx as unknown as CanvasRenderingContext2D, seed);
  const frame = (t: number, powered = true, still = false, crt = true) => {
    glass.tick(t, powered, still, crt);
    return ops.splice(0);
  };
  return { frame, state, stack };
}
const alphaOf = (css: string) => parseFloat(css.split(',')[3] ?? '1');
const alphas = (ink: unknown) => (ink instanceof FakeGradient ? ink.stops.map(alphaOf) : [1]);
const black = (ops: Op[]) =>
  ops.find(
    (o) =>
      o.name === 'fillRect' &&
      o.globalCompositeOperation === 'destination-over' &&
      o.fillStyle === 'rgb(3,4,6)',
  )?.globalAlpha ?? 0;

beforeAll(() => {
  vi.stubGlobal('Path2D', FakePath);
});
afterAll(() => {
  vi.unstubAllGlobals();
});

it('precomputes resources and restores context state', () => {
  const r = rig(),
    before = made;
  for (let i = 0; i < 40; i++) r.frame(i / 20, i < 30, false, i % 2 === 0);
  expect(made).toBe(before);
  expect(r.stack).toHaveLength(0);
  expect(r.state).toEqual(initial);
});
it('is deterministic per seed, with distinct tube and flat geometry', () => {
  expect(rig(3).frame(1)).toEqual(rig(3).frame(1));
  expect(rig(3).frame(1)).not.toEqual(rig(4).frame(1));
  expect(rig(3).frame(1)).not.toEqual(rig(3).frame(1, true, false, false));
});
it.each([true, false])('keeps worst-case centre coverage within 4% (crt=%s)', (crt) => {
  let cover = 0;
  for (const o of rig().frame(0, true, false, crt)) {
    if (o.name === 'stroke')
      for (const [x = 0, y = 0] of (o.args[0] as FakePath).points)
        expect(Math.max(Math.abs(x - 192) / 172, Math.abs(y - 129) / 109)).toBeGreaterThan(0.8);
    if (!o.name.startsWith('fill') || o.args[1] === 'evenodd') continue;
    const centre = o.globalAlpha * (alphas(o.fillStyle)[0] ?? 1);
    if (o.globalCompositeOperation === 'destination-out') cover *= 1 - centre;
    else if (o.globalCompositeOperation === 'destination-over') cover += (1 - cover) * centre;
    else cover += (1 - cover) * o.globalAlpha * Math.max(...alphas(o.fillStyle)); // assume all overlap
  }
  expect(cover).toBeGreaterThan(0);
  expect(cover).toBeLessThanOrEqual(0.04);
});
it('decays to black over 200ms, then stays static', () => {
  const r = rig();
  expect(black(r.frame(1))).toBe(0);
  const levels = [2, 2.05, 2.1, 2.15].map((t) => black(r.frame(t, false)));
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(levels[0]).toBe(0);
  expect(levels[3]).toBeLessThan(1);
  const settled = r.frame(2.2, false);
  expect(black(settled)).toBeCloseTo(1, 9);
  r.frame(3, false);
  expect(r.frame(4, false)).toEqual(r.frame(9, false));
});
it('sweeps when live, freezes when still, and starts or snaps off without a fade', () => {
  const live = rig(),
    held = rig();
  expect(live.frame(0)).not.toEqual(live.frame(0.1));
  expect(held.frame(0, true, true)).toEqual(held.frame(5, true, true));
  expect(black(held.frame(5.01, false, true))).toBe(1);
  expect(black(rig().frame(0, false))).toBe(1);
});
it('tolerates invalid and rewound time', () => {
  const r = rig(),
    first = r.frame(5);
  expect(r.frame(Number.NaN)).toEqual(first);
  expect(r.frame(1)).toEqual(first);
});
