/** @spec docs/BACKLOG.md#O1-122 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleYard } from './sampleRoom';

type Options = NonNullable<Parameters<typeof sampleYard>[1]>;
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.shipyard.build, levels = [1, 2, 3] as const;
/** One hull of each kind and size, each at another stage, with the three engines and articles of several sizes. */
const days: [level: number, name: string, options: Options][] = [
  [1, 'keel of a small civil hull', { hull: 'civil s', done: 0.05 }],
  [1, 'plates of a medium cargo hull', { hull: 'cargo m', done: 0.62, item: 'trim_vanes' }],
  [1, 'engine of a small combat hull', { hull: 'combat s', done: 0.77, engine: 'gas' }],
  [2, 'frames of a medium combat hull', { hull: 'combat m', done: 0.33, item: 'gyro_stabilizers', engine: 'hot' }],
  [2, 'last plates of a medium civil hull', { hull: 'civil m', done: 0.74, engine: 'gas' }],
  [2, 'closed small cargo hull', { hull: 'cargo s', done: 0.95 }],
  [3, 'frames of a large cargo hull', { hull: 'cargo l', done: 0.39, item: 'gravity_sling' }],
  [3, 'plates of a large combat hull', { hull: 'combat l', done: 0.55, engine: 'hot' }],
  [2, 'a night of rain over the plates of a small civil hull', { hull: 'civil s', done: 0.5, outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } }],
  // The portal as near to the bow as it ever stands.
  [1, 'first plate of a small civil hull', { hull: 'civil s', done: 0.425 }],
  [3, 'first plate of a small combat hull', { hull: 'combat s', done: 0.425, engine: 'hot' }],
  // The portal over a hull that is far shorter than its slip.
  [3, 'engine of a small combat hull', { hull: 'combat s', done: 0.825, engine: 'gas' }],
  [3, 'closed large civil hull', { hull: 'civil l', done: 0.97 }],
];

describe('shipyard: nothing goes through anything, slides, jumps or appears', () => {
  it.each(days)('level %i, %s', (level, _, options) => {
    const { findings, people, still } = watchRoom(build, sampleYard(level, options), { seconds: LONG || 130, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
    expect(still).toBeGreaterThan(400);
  }, LONG ? 900_000 : 180_000);

  // The slip stops and starts again: the head on the seam, a plate in the air, the way to the lamps and back.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...levels.map((level) => ({ level, patch: {}, name: 'whole' })), { level: 2, patch: damage, name: 'damaged' }])('level $level, $name, two stops and two starts in a row', ({ level, patch }) => {
    const hull = (['cargo m', 'civil m', 'combat l'] as const)[level - 1]!, common: Options = { hull, done: 0.6, item: 'trim_vanes', patch };
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleYard(level, common), halt = sampleYard(level, { ...common, status: 'suspended', itemStatus: 'suspended' });
    let done = 0, waited = 0;
    const { findings } = watchRoom(build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, during: ({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    } });
    expect(waited).toBeGreaterThan(0);
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 180_000);

  it.each(levels.flatMap((level) => ([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', { patch: damage }],
    ['engine setting', { patch: { status: 'retooling' } }], ['no steel', { status: 'starved', waitingFor: ['steel_l'], stock: { steel_l: 0 } }], ['paused', { status: 'suspended' }],
    ['no order', { hull: null }], ['closed', { active: false }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][]).map(([name, options]) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    expect(report(watchRoom(build, sampleYard(level, { hull: 'combat m', done: 0.6, ...options }), { seconds: 24, dt: 0.15, rehearsal: 100 }).findings)).toEqual([]);
  }, 120_000);
});
