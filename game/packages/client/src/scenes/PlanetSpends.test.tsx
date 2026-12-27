/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_RESOURCE_IDS, BUILDINGS, EFFICIENCY_MU, GEAR, disassemblyRefund, efficiency, purposeOf } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { PlanetSpends, type ColonyAsk } from './PlanetSpends';

const world = (building: object = {}) =>
  ({
    id: 'home', name: 'Aube', climate: 'temperate', tiles: 6, population: 2_000, deposits: [], colony: null,
    buildings: [{
      id: 'b', key: 'clinic', level: 1, status: 'active', recipe: null, tileIndex: 2, upgradeTo: null,
      demolition: { paid: { ore: 40, carbon: 7 }, returns: { ore: 20, carbon: 3.5 } },
      ...building,
    }],
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 100, ratePerDay: 0 }])),
    tech: { governingArchetypes: ['civic'], worksFactor: 1, maxLevel: {}, unlocked: [] },
  }) as unknown as PlanetDetail;

let screen: LiveScreen;
afterEach(async () => screen?.close());

async function open(asked: ColonyAsk, planet = world()) {
  const close = vi.fn();
  const accepted = vi.fn();
  screen = await mountScreen(
    <PlanetSpends planet={planet} asked={asked} scale={1} close={close} accepted={accepted} />,
    () => ({ body: { ok: true, refunded: { ore: 20, carbon: 3.5 } } }),
  );
  return { close, accepted };
}
const words = (selector: string) => screen.all(selector).map((node) => node.textContent ?? '').join(' ').replace(/\s/gu, ' ');
const confirm = () => screen.all('.unlock-confirm')[0]!;
const rows = () => screen.all('.level-table tbody tr').map((row) => row.textContent!.replace(/\s/gu, ' '));

describe('PlanetSpends', () => {
  it('shows what a demolition gives back, good by good, with the store afterwards', async () => {
    const { close, accepted } = await open({ kind: 'demolish', buildingId: 'b' });
    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toMatch(/40.*20.*120/);
    expect(words('.unlock-review')).toContain('free after 6 hours');
    expect(words('.unlock-review')).toContain('unlock of its technology is not part of it');
    expect(words('.unlock-review')).toContain('Lost with the building');
    expect(screen.focused()).toBe(screen.all('.unlock-cancel')[0]);
    await screen.press(screen.all('.unlock-cancel')[0]!);
    expect(close).toHaveBeenCalledTimes(1);
    expect(screen.orders()).toEqual([]);
    await screen.press(confirm());
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(1);
    expect(screen.orders()[0]!.path).toBe('/planets/home/buildings/b/demolish');
    expect(accepted).toHaveBeenCalledWith({ ask: { kind: 'demolish', buildingId: 'b' }, refunded: { ore: 20, carbon: 3.5 } });
  });

  it('says that nothing comes back, and why', async () => {
    await open({ kind: 'demolish', buildingId: 'b' }, world({ demolition: { paid: {}, returns: {} } }));
    expect(rows()).toEqual([]);
    expect(words('.unlock-review')).toContain('Nothing comes back.');
    expect(words('.unlock-review')).toContain('Nobody paid for this building');
  });

  it('says that no instalment is paid yet for works', async () => {
    await open({ kind: 'demolish', buildingId: 'b' },
      world({ status: 'constructing', demolition: { paid: {}, returns: {} } }));
    expect(words('.unlock-review')).toContain('No instalment has been paid for it yet.');
  });

  it('shows the purpose and the price before a placement, and orders only from the key', async () => {
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: null });
    expect(words('.unlock-review')).toContain(purposeOf('building', 'mine', 'en'));
    expect(words('.unlock-confirm')).toContain(String(BUILDINGS.mine.placementCost.ore));
    expect(screen.orders()).toEqual([]);
    await screen.press(confirm());
    expect(screen.orders()).toHaveLength(1);
  });

  // @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139
  it('gives the figures of level 1 before a placement', async () => {
    await open({ kind: 'build', building: 'mine', tile: 1, recipe: 'extract:ore' });
    const made = BUILDINGS.mine.batchesPerDayByLevel![0]! * efficiency(EFFICIENCY_MU);
    expect(rows()).toContain('Made a day, full staff' + `${made} T Ore`);
    expect(rows().some((row) => row.startsWith('Armour'))).toBe(true);
  });

  it('shows half of the fabrication cost before an accessory is recycled', async () => {
    await open({ kind: 'disassemble', itemKey: 'cargo_netting' });
    const back = disassemblyRefund(GEAR.cargo_netting!);
    expect(rows()).toHaveLength(Object.keys(back).length);
    for (const amount of Object.values(back)) expect(rows().join(' ')).toContain(amount!.toLocaleString('en-US'));
    expect(screen.orders()).toEqual([]);
  });
});
