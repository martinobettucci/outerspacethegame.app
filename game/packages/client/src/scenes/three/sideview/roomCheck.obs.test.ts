/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleObs } from './sampleRoom';

type Options = NonNullable<Parameters<typeof sampleObs>[1]>;
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.obs_station.build, levels = [1, 2, 3] as const;
const damaged = { patch: { condition: { hp: 50, maxHp: 100 } } };
const days: [string, Options][] = [
  ['a calm watch', {}],
  ['a transponder under way, damaged', { item: 'beacon_transponder', ...damaged }],
  ['flare dampers under way, a hostile hull close by', { item: 'flare_dampers', hostile: [2, -1.5] }],
  ['a battle over the world', { hostile: [0, 0], battle: true, shot: 'one' }],
  ['a battle, the bench at work', { hostile: [1.5, 1], battle: true, item: 'flare_dampers_enhanced' }],
];

describe('observation station: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, options]) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    const plan = sampleObs(level, { id: `o${level}`, ...options }), { findings, people } = watchRoom(build, plan, { seconds: LONG || 80, dt: LONG ? 0.1 : 0.15, rehearsal: 110 });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1));
  }, LONG ? 900_000 : 120_000);

  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', damaged],
    ['nobody on duty', { workforce: 0, item: 'flare_dampers' }], ['closed', { active: false }], ['too few people on duty', { workforce: 40, rate: 0.4 }], ['one person on duty', { workforce: 1, rate: 0.01 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options][])('%s', (_, options) => {
    for (const level of levels) expect(report(watchRoom(build, sampleObs(level, options), { seconds: 20, dt: 0.15, rehearsal: 60 }).findings), String(level)).toEqual([]);
  }, 120_000);

  it('turns the sight to a ship that comes, and through an exchange, without touching the dome', () => {
    const plan = sampleObs(3, { hostile: [0, -3], battle: true }), at = (hostile: [number, number], shot = '') => sampleObs(3, { hostile, battle: true, shot });
    const { findings } = watchRoom(build, plan, {
      seconds: 60, dt: 0.1, rehearsal: 60,
      during: (scene, t) => { if (Math.abs(t - 5) < 0.05) scene.read!(at([3, 2])); if (Math.abs(t - 20) < 0.05) scene.read!(at([-3, 1], 'one')); if (Math.abs(t - 40) < 0.05) scene.read!(at([0, 0], 'two')); },
    });
    expect(report(findings)).toEqual([]);
  }, 120_000);
});
