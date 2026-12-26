/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { expect, it } from 'vitest';
import { climateIndex, type Grade } from './climateIndex';
type Call = { name: string; args: unknown[]; fill: unknown };
const initial = {
  fillStyle: '#123456',
  strokeStyle: '#654321',
  lineWidth: 7,
  lineCap: 'butt',
  lineJoin: 'bevel',
  font: '9px serif',
  textAlign: 'end',
  textBaseline: 'top',
  globalCompositeOperation: 'lighter',
  shadowColor: 'red',
  filter: 'blur(1px)',
  globalAlpha: 0.5,
};
function run(grade: Grade, next: Grade | null, progress: number, seconds = 0, still = true) {
  const state: Record<string, unknown> = { ...initial },
    stack: Record<string, unknown>[] = [],
    calls: Call[] = [];
  const ctx = new Proxy(state, {
    get: (s, key) =>
      key in s
        ? s[String(key)]
        : (...args: unknown[]) => {
            const name = String(key);
            calls.push({ name, args, fill: typeof s.fillStyle === 'string' ? s.fillStyle : 'gradient' });
            if (name === 'save') stack.push({ ...s });
            if (name === 'restore') Object.assign(s, stack.pop());
            return {
              addColorStop: (...stop: unknown[]) => {
                calls.push({ name: 'stop', args: stop, fill: '' });
              },
            };
          },
  });
  climateIndex(ctx as unknown as CanvasRenderingContext2D, grade, next, progress, seconds, still);
  const angle = (c: Call | undefined, i: number) =>
    Math.atan2(Number(c?.args[i + 1]) - 44, Number(c?.args[i]) - 58);
  const tip = (color: string) => {
    const end = calls.findIndex((c) => c.name === 'fill' && c.fill === color);
    return end < 0
      ? null
      : angle(
          calls
            .slice(0, end)
            .reverse()
            .find((c) => c.name === 'moveTo'),
          0,
        );
  };
  const label = (g: Grade) =>
    angle(
      calls.find((c) => c.name === 'fillText' && c.args[0] === g && Number(c.args[1]) < 116),
      1,
    );
  const rects = (color: string) => calls.filter((c) => c.name === 'fillRect' && c.fill === color).length;
  return { state, stack, calls, tip, label, rects };
}
it.each(['A', 'B', 'C', 'D', 'E', 'F'] as const)('aims needle and marker at the %s label', (g) => {
  const r = run(g, g, 0.5);
  expect(r.tip('#ffab1a')).toBeCloseTo(r.label(g));
  expect(r.tip('#ffffff')).toBeCloseTo(r.label(g));
  expect(run(g, null, 0.5).tip('#ffffff')).toBeNull();
});
it.each([
  [0, 0, 6],
  [0.29, 7, 11],
  [0.5, 12, 11],
  [1, 24, 14],
  [2, 24, 14],
  [-1, 0, 6],
  [NaN, 0, 2],
])('progress %s lights %s segments and %s digit bars', (p, segments, bars) => {
  const r = run('C', 'B', p);
  expect([r.rects('#35f2e2'), r.rects('#93fcf2')]).toEqual([segments, bars]);
});
it('is stable when still and moves otherwise', () => {
  expect(run('C', 'B', 0.4, 9).calls).toEqual(run('C', 'B', 0.4, 2).calls);
  expect(run('C', 'B', 0.4, 9, false).calls).not.toEqual(run('C', 'B', 0.4, 2, false).calls);
});
it('restores state, clears only its box and emits finite numbers', () => {
  const { state, stack, calls } = run('D', 'C', NaN, NaN, false);
  expect(state).toEqual(initial);
  expect(stack).toHaveLength(0);
  expect(calls.filter((c) => c.name === 'clearRect').map((c) => c.args)).toEqual([[0, 0, 246, 88]]);
  expect(
    calls
      .flatMap((c) => c.args)
      .filter((a) => typeof a === 'number')
      .every(Number.isFinite),
  ).toBe(true);
});
