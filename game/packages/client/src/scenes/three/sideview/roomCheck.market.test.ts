/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import { describe, expect, it, vi } from 'vitest';
import { report, watchRoom, type Watch } from './roomCheck';
import { rooms } from './rooms';
import { busySlots, sampleLots, sampleMarket, type SampleSlot } from './sampleRoom';

// A closed crate as large as the largest good stands for each of them: `market.test.ts` measures the real ones.
vi.mock('../stock/specimen', async () => { const { crate } = await import('./marketCrate'); return { specimen: () => ({ group: crate() }) }; });

type Options = Parameters<typeof sampleMarket>[2];
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.market.build, levels = [1, 2, 3] as const;
const full = { hulls: ['l', 'l', 'm', 'm', 's'] } as const, damaged = { patch: { condition: { hp: 50, maxHp: 100 } } };
const quick: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 100, dailyLimitT: 101 }, still: SampleSlot = { give: 'water', get: 'steel_l' }, spent: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 100 };
const pool: SampleSlot = { x: 'gold', y: 'fuel_hot', rx: 90, ry: 60, dailyT: 100, dailyLimitT: 101 }, sale = (kind: keyof typeof sampleLots, sealed = false): SampleSlot => ({ lot: sampleLots[kind], ...(sealed ? { endsAt: '2030-01-01T00:00:00Z' } : {}) });
/** The markets that fill the counters, the pans and the floor in other ways. */
const days: [string, (level: number) => SampleSlot[], Options][] = [
  ['every kind of counter, all the places taken', busySlots, full],
  ['the quickest trades there are', (l) => [quick, quick, quick].slice(0, l), full],
  ['pools that turn both ways', (l) => (l > 1 ? [pool, pool, pool].slice(0, l) : [quick]), { workers: [0, 60, 200] }],
  ['no trade today, and no hull', (l) => [still, null, still].slice(0, l), { hulls: [] }],
  ['limits reached, damaged', (l) => [spent, spent, spent].slice(0, l), { ...full, ...damaged }],
  ['nothing left to hand out', (l) => [quick, quick, quick].slice(0, l), { ...full, stock: { water: 900 } }],
  ['a hull under the great bell, a unit and a person on the counters', (l) => (l > 1 ? [sale('ship', true), sale('unit'), sale('npc')].slice(0, l) : [sale('unit')]), full],
  ['an article under the great bell, a world and a hull on the counters', (l) => (l > 1 ? [sale('planet'), sale('item', true), sale('ship')].slice(0, l) : [sale('planet')]), { workers: [300, 0, 0] }],
];

/** Everybody finds their stride at the normal pace before anything is measured. */
const settled = (then?: NonNullable<Watch['during']>): NonNullable<Watch['during']> => (scene, seconds) => { if (!seconds) for (let i = 0; i < 45; i++) scene.tick(1 / 30, () => true); then?.(scene, seconds); };

describe('market: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, slots, options]) => ({ level, name, slots, options }))))('level $level, $name', ({ level, slots, options }) => {
    const plan = sampleMarket(level, slots(level), { id: `m${level}`, ...options }), { findings, people } = watchRoom(build, plan, { seconds: LONG || 95, dt: LONG ? 0.1 : 0.15, rehearsal: 95, during: settled() });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(6 * (level + 1) + plan.market!.customers.length);
  }, LONG ? 900_000 : 120_000);

  it.each(([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', damaged],
    ['nobody on duty', { workforce: 0 }], ['closed', { active: false }], ['one person on duty', { workforce: 1 }], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }], ['the board not there yet', { board: false }],
  ] as [string, Options][]).flatMap(([name, options]) => levels.map((level) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    expect(report(watchRoom(build, sampleMarket(level, busySlots(level), options), { seconds: LONG || 24, dt: LONG ? 0.1 : 0.15, rehearsal: 60, during: settled() }).findings)).toEqual([]);
  }, LONG ? 900_000 : 120_000);

  it('brings its goods to rest when the trades stop, and starts again, without a jump', () => {
    const at = (dailyT: number, rx = 90) => sampleMarket(3, [{ ...quick, dailyT }, sale('unit', true), { ...pool, rx, dailyT }], full), plans = [at(100), at(0), at(40, 20), at(0), at(100)];
    const { findings } = watchRoom(build, plans[0]!, { seconds: LONG || 200, dt: 0.15, rehearsal: 95, during: settled((scene, t) => { scene.read!(plans[Math.floor(t / 37) % plans.length]!); }) });
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 120_000);
});
