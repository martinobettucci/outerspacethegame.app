/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/BALANCE_LOG.md Rounds 77–79 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/BALANCE_LOG.md Rounds 77–79 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, BUILD_HOURS_BY_LEVEL, EMERGENCY_HOURS, GEAR, HULLS, SHIP_BUILD_HOURS, advanceWorks,
  keptForPeople, newWork, residentNeeds, shipBuildCost, siteQuote, toGrams, unitBuildCost, usedGrams,
  workDone, type ResourceBundle } from '../index.js';
import { starterWorld, DAY_MS } from './starterWorld.js';

describe.each([1, 3600])('Rounds 77 to 79 at ×%i', scale => {
  const day = DAY_MS / scale, hour = day / 24;
  const job = (name: string, price: ResourceBundle, hours: number) => newWork(price, hours * hour, name);
  const hull = () => job('hull', shipBuildCost(HULLS.cargo_s, 1), SHIP_BUILD_HOURS.s);
  const rig = GEAR.harvest_rig!;
  const run = (queue: ReturnType<typeof job>[], stock: ResourceBundle, hours: number, kept = {}) =>
    advanceWorks(queue, { stock, base: {}, kept }, hours * hour, day);

  it('77 · repairs and mines on the young world while a hull waits', () => {
    const young = starterWorld(0, true), kept = keptForPeople(residentNeeds(young.folk!, false, 0));
    const a = run([job('mine', BUILDINGS.mine.placementCost, BUILD_HOURS_BY_LEVEL[0]),
      job('repair', { ore: siteQuote(1, 1, false).repairOre }, EMERGENCY_HOURS), hull()], young.stock, 6, kept);
    expect(a.turns.filter(t => t.turn === 'finished').map(t => t.atMs / hour)).toEqual([2, 6]);
    expect(a.stock.ore).toBeCloseTo(110, 6);
    expect(a.works[2]).toMatchObject({ state: 'waiting', doneMs: 0, waitingFor: ['steel_l'] });
    const b = run(a.works, { ...a.stock, steel_l: 40, fuel_cells: a.stock.fuel_cells! + 10 }, 12, kept);
    expect(b.works.every(workDone)).toBe(true);
    expect(toGrams(b.stock)).toMatchObject({ steel_l: 0, fuel_cells: 1640000 });
  });

  it('78 · ten harvesting rigs in ten days, with half the first bill at noon', () => {
    const make = () => job('harvest', rig.fabricationCost, rig.fabricationHours);
    let stock: ResourceBundle = { steel_l: 200, crystal_temperate: 50, gold: 50 };
    expect(usedGrams(run([make()], stock, 12).works[0]!)).toEqual({ steel_l: 10000000, crystal_temperate: 2500000, gold: 2500000 });
    for (let i = 0; i < 10; i++) {
      const next = run([make()], stock, 24);
      expect(workDone(next.works[0]!)).toBe(true);
      stock = next.stock;
    }
    expect(stock).toEqual({ steel_l: 0, crystal_temperate: 0, gold: 0 });
  });

  it('79 · the last tonne and the order on a mixed store', () => {
    const queue = [job('depot', BUILDINGS.depot.levelUpCost[0], 24), job('refit', rig.installCost, rig.installHours),
      hull(), job('turret', unitBuildCost('turret_light', 1), 48)];
    const stock = { ore: 30, steel_l: 1, fuel_cells: 10 };
    const first = run(queue, stock, 3);
    const used = first.works.map(w => usedGrams(w).steel_l!);
    expect(used).toEqual([scale === 1 ? 993055 : 993333, 0, 0, 0]);
    expect(toGrams(first.stock).steel_l! + used[0]!).toBe(1000000);
    const end = run(first.works, { ...first.stock, steel_l: first.stock.steel_l! + 69 }, 48);
    expect(end.works.every(workDone)).toBe(true);
    expect(toGrams(end.stock)).toEqual({ ore: 0, steel_l: 0, fuel_cells: 0 });
    expect(run([queue[2]!, queue[0]!, queue[1]!, queue[3]!], stock, 3).stock).toEqual(stock);
  });
});
