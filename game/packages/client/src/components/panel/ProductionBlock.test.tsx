/** @spec docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194 */
/** @verifies docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 */
/** A farm short of sulfur: the two sliders move the figures of the order, and
 * the order leaves as it is shown. */
import { BUILDINGS, emptyResidents, settleShift, type IndustryState, type ShiftInput } from '@atg/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { mountScreen, type LiveScreen } from '../../testkit/liveScreen';
import { ProductionBlock } from './ProductionBlock';

vi.mock('../../audio/useAudio', () => ({ useAudio: () => ({
  manager: { listener: { field() {}, clear() {} }, action: { visible() {} } },
}) }));

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const farm: IndustryState = { buildingId: 'f', key: 'farm', level: 1, recipe: 'food_2',
  baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel![0], workforce: 35, runPct: 90, staffedDays: 30 };
const mine: IndustryState = { buildingId: 'm', key: 'mine', level: 1, recipe: 'extract:sulfur',
  baseBatchesPerDay: BUILDINGS.mine.batchesPerDayByLevel![0], workforce: 50, runPct: 100, staffedDays: 30 };
/** No sulfur in store, 1.81 T a day arriving, the other goods plentiful. The
 * governance of this world makes the order shown worth 2.52 T a day. */
const starved = (): ShiftInput => {
  const input: ShiftInput = {
    world: { planetMultiplier: 0.28, population: 1_000, stocks: { carbon: 900, water: 900 }, deposits: { sulfur: 900 },
      residents: { ...emptyResidents(), human: { children: 0, actives: 1_000, seniors: 0 } } },
    posts: [farm, mine], services: [], repairs: [], storageBaseT: 100_000, depotBonusT: 0,
    actives: 120, assigned: 85, attending: 0,
  };
  const given = settleShift(input).rates.flows.find((f) => f.made && f.resource === 'sulfur')!.tPerDay;
  return { ...input, posts: [farm, { ...mine, baseBatchesPerDay: mine.baseBatchesPerDay * 1.81 / given }] };
};

const building = { id: 'f', key: 'farm', level: 1, status: 'active', recipe: 'food_2', tileIndex: 0, works: null,
  workforce: 35, workforceOptimal: 50, workforceU: 0.7, runPct: 90, limiting: 'input:sulfur', effBatchesPerDay: 1.81,
  lines: [{ recipe: 'food_2', on: true, startedAt: null, readyAt: null, effBatchesPerDay: 1.81, limiting: 'input:sulfur' }],
} as unknown as PlanetBuilding;
const world = () => ({ shift: starved(), idle: [], population: 1_000 }) as unknown as PlanetDetail;

const apply = vi.fn();
const open = async (lang: 'en' | 'fr' = 'en') => {
  apply.mockClear();
  screen = await mountScreen(<ProductionBlock building={building} world={world()} lang={lang} levelCap={3} assigned={85} adults={120}
    farmOrders={undefined} onApply={apply} />, undefined, lang);
};
const all = (selector: string) => screen!.all(selector);
const table = () => all('.shift-forecast tbody tr').map((tr) => Array.from(tr.children).map((cell) => cell.textContent!.replace(/\s/gu, ' ')));
/** The figure of one good under « At this setting ». */
const atSetting = (good: string) => {
  const at = all('.shift-forecast thead th').findIndex((th) => /At this setting|Avec ce réglage/.test(th.textContent!));
  return Number(table().find((row) => row[0]!.startsWith(good))?.[at]?.replace(',', '.'));
};
const crew = (value: number) => screen!.type(all('.production-workforce input')[0]!, String(value));
const pace = (value: number) => screen!.type(all('input').find((input) => input.getAttribute('aria-label') === 'Run at')!, String(value));
const key = () => all('button[data-preview]')[0]!;

describe('the production block of a farm short of sulfur (§14.216)', () => {
  it('moves the figures of the order with the pace and with the crew', async () => {
    await open();
    expect(atSetting('Sulfur')).toBe(2.52);
    await pace(100);
    expect(atSetting('Sulfur')).toBe(2.8);
    expect(atSetting('Preserved food')).toBe(2.8);
    // Fewer hands than the best team make less.
    await crew(28);
    expect(atSetting('Sulfur')).toBeLessThan(2.8);
    expect(atSetting('Sulfur')).toBeGreaterThan(1.81);
    await crew(35);
    expect(atSetting('Sulfur')).toBe(2.8);
  });

  it('keeps Apply open for every setting and sends the order as shown', async () => {
    await open();
    for (const run of [5, 100]) {
      await pace(run);
      expect(key().disabled, `pace ${run}`).toBe(false);
    }
    // Every crew up to the limit of this world: 120 adults, 50 of them at the mine.
    for (let hands = 0; hands <= 70; hands++) {
      await crew(hands);
      expect(key().disabled, `crew ${hands}`).toBe(false);
    }
    await screen!.press(key());
    expect(apply).toHaveBeenCalledWith({ workforce: 70, runPct: 100 });
    await pace(5);
    await crew(1);
    await screen!.press(key());
    expect(apply).toHaveBeenLastCalledWith({ workforce: 1, runPct: 5 });
  });
});
