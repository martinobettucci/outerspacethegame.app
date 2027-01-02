/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @verifies docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
import { BUILDINGS, draftShift, assignableAdults, emptyResidents, residentTotals, settleShift, type BuildingKey, type ShiftInput } from '@atg/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { needsLabels } from '../i18n/needsLabels';
import { workLabels } from '../i18n/workLabels';
import { readWorksite } from '../scenes/three/worksite/site';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { statsWorld } from '../testkit/statsWorld';
import { BuildingPanel } from './BuildingPanel';
import { IndustryReading } from './IndustryReading';
import { crewShares, serviceLevel } from './serviceLevel';
import { reservedPosts } from './shiftScope';
import { employers } from './workforce';
import { WorkReading } from './WorkReading';

vi.mock('../audio/useAudio', () => ({ useAudio: () => ({
  manager: { listener: { field() {}, clear() {} }, action: { visible() {} } },
}) }));
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

/** The observed eleven buildings. Run the same shift again after the delivery. */
function colony(water = 0, fuel_cells = 0.7): PlanetDetail {
  const world = statsWorld(), counts = emptyResidents();
  counts.forged = { children: 0, actives: 6.8, seniors: 47.2 };
  const shift: ShiftInput = {
    world: { population: 54, planetMultiplier: 1, stocks: { water, fuel_cells, silicon: 1 },
      deposits: { ore: 100, crystal_temperate: 100 }, residents: counts },
    posts: ['extractor', 'a', 'b', 'c'].map((buildingId, i) => ({
      buildingId, key: i ? 'mine' : 'crystal_extractor', level: i ? 3 : 1,
      recipe: i ? 'extract:ore' : 'extract:crystal_temperate', workforce: 1, baseBatchesPerDay: i ? 40 : 8, runPct: 100,
    })),
    services: [], repairs: [], storageBaseT: 1000, depotBonusT: 0, actives: 6.8, assigned: 4, attending: 0,
  };
  const { awake, hands, rates, workforce } = settleShift(shift);
  const idle: BuildingKey[] = ['farm', 'depot', 'probe_pad', 'residential', 'smelter', 'spaceport', 'waterworks'];
  const buildings: PlanetBuilding[] = shift.posts.map((post, i) => ({
    ...world.buildings[2]!, ...post, ...rates.industries[i]!, key: i ? 'mine' : 'crystal_extractor', lines: null, id: post.buildingId, tileIndex: i, workforce: 1,
  }));
  for (const key of idle) buildings.push({ ...world.buildings[5]!, key, id: key, workforce: 0,
    ...(['farm', 'smelter', 'waterworks'].includes(key) ? { effBatchesPerDay: 0, limiting: 'no_team', service: null }
      : { limiting: 'understaffed', service: { ...world.buildings[5]!.service!, standby: 0, present: 0, lacks: rates.forgedLacks } }) });
  return { ...world, tech: { ...world.tech, unlocked: [], available: [], governingArchetypes: [] }, population: 54, pyramid: residentTotals(counts), shift, buildings, ledger: {},
    ageForecast: { ...world.ageForecast, points: world.ageForecast.points.map(p => ({ day: p.day, residents: counts, population: 54 })) },
    workforceAssignable: assignableAdults(6.8, workforce, 0), workforceAssigned: hands * 4,
    demographics: { ...world.demographics, onWorks: 0, waitingOnWorks: 0, onShift: hands * 4 },
    peoples: { ...world.peoples, counts, trades: undefined, forged: { awakeShare: awake, awake: workforce, standby: 6.8 - workforce, maintained: 1 } },
  };
}

it('keeps the four posts while no industry runs, then resumes without posting again', () => {
  const p = colony(), supplied = colony(10);
  expect(p.demographics.onShift).toBe(0);
  expect(supplied.demographics.onShift).toBe(4);
  expect(employers(p).map(r => [r.kind, r.total, r.by.forged])).toEqual([['extraction', 3, 3], ['industry', 1, 1]]);
  expect(employers(supplied).map(r => r.total)).toEqual([3, 1]);
  expect(supplied.buildings[1]!.effBatchesPerDay).toBeGreaterThan(0);
});

it.each([[0, 0.7, 'water'], [1, 0, 'fuel_cells']] as const)('names the actual bottleneck with %s T water and %s T cells', (water, cells, good) => {
  const p = colony(water, cells), b = p.buildings[1]!;
  expect(serviceLevel(b, p)).toEqual({ share: 0, hold: 'input:' + good });
  expect(serviceLevel({ ...b, workforce: 0 }, p).hold).toBe('crew');
  expect(serviceLevel({ ...b, limiting: 'paused', runPct: 0 }, p).hold).toBe('paused');
  expect(serviceLevel({ ...b, limiting: 'storage_full' }, p).hold).toBe('full');
});

it('keeps the roster at roundoff and distinguishes a burn from a recipe limit', () => {
  const p = colony(), b = p.buildings[1]!;
  p.demographics.onShift = 54 - 47.2 - 6.8;
  expect(crewShares(p)).toMatchObject({ hands: 0, standby: 1 });
  expect(serviceLevel({ ...b, key: 'smelter', burn: { pace: 0 }, effBatchesPerDay: null }, p))
    .toEqual({ share: 0, hold: 'input:water' });
  expect(serviceLevel({ ...b, limiting: 'input:ore' }, p).hold).toBe('input:ore');
});

it('finds both shortages without a service and ignores a shortage of parts', () => {
  const p = colony(0, 0);
  p.buildings = p.buildings.slice(0, 4);
  expect(crewShares(p).lacks).toEqual(['fuel_cells', 'water']);
  expect(crewShares(colony(1)).lacks).toEqual([]);
});

it('counts only the extra absence beyond the pupils and never hatches a site', () => {
  const p = colony();
  p.peoples.counts.human.actives = 1;
  p.peoples.counts.forged.actives = 5.8;
  p.shift!.attending = 1;
  p.demographics.onWorks = 1;
  p.demographics.onShift = 2;
  p.peoples.forged.awakeShare = 1 / 5.8;
  expect(crewShares(p)).toMatchObject({ hands: 0.5, standby: 0.25 });
  expect(employers(p).at(-1)).toMatchObject({ kind: 'sites', standby: 0 });
});

it('can restart from an empty tank only if the new water shift can supply coolant', () => {
  const shift = colony().shift!;
  shift.posts.push({ key: 'waterworks', buildingId: 'w', level: 1, recipe: 'water', workforce: 0,
    baseBatchesPerDay: BUILDINGS.waterworks.batchesPerDayByLevel![0], staffedDays: 0, runPct: 100 });
  const posted = draftShift(shift, { buildingId: 'w', workforce: 1, runPct: 100 });
  expect(settleShift(posted).awake).toBe(0);
  Object.assign(posted.world.stocks, { hydrogen: 10, oxygen: 10 });
  const resumed = settleShift(posted);
  expect(resumed.awake).toBe(1);
  expect(resumed.rates.stockRates.water).toBeGreaterThan(0);
  posted.world.stocks.fuel_cells = 0;
  expect(settleShift(posted).awake).toBe(0);
});

describe.each(['en', 'fr'] as const)('Work and Industry · %s', lang => {
  const words = workLabels[lang], coolant = needsLabels[lang].coolant;
  const tabs = async (planet: PlanetDetail) => {
    screen = await mountScreen(<><WorkReading planet={planet} lang={lang} /><IndustryReading planet={planet} lang={lang} /></>, undefined, lang);
    return screen.all;
  };
  it('marks occupied posts, leaving the total above and seven empty teams alone', async () => {
    const all = await tabs(colony());
    expect(all('[data-part="standby"]')).toHaveLength(1);
    expect(all('.employers [data-standby]')).toHaveLength(2);
    expect(all('.employers [data-standby]')[0]!.getAttribute('aria-label')).toContain(words.parts.standby);
    expect(all('.industry-crew [data-standby]')).toHaveLength(4);
    expect(all('.industry-level').filter(e => e.textContent?.includes(coolant))).toHaveLength(4);
    expect(all('.industry-level').filter(e => e.textContent?.includes(words.hold.crew))).toHaveLength(7);
    expect(all('[data-site="a"] .industry-crew')[0]!.textContent).toMatch(/1\s?k\s*\//);
    expect(all('[data-site="a"] .industry-level .cmd-resource-icon')).toHaveLength(1);
  });
  it('shows both supplies once and leaves autonomous power alone', async () => {
    const p = colony(0, 0);
    p.buildings.push({ ...p.buildings[5]!, id: 'sun', key: 'solar_field', service: null, limiting: 'ok' });
    const all = await tabs(p);
    expect(all('[data-site="a"] .crew-supplies .cmd-resource-icon')).toHaveLength(2);
    expect(all('[data-site="sun"] [data-standby]')).toHaveLength(0);
    expect(all('[data-site="sun"] .industry-crew b')).toHaveLength(0);
  });
  it('hatches only the absent half on a world of Forged alone', async () => {
    const p = colony();
    p.peoples.forged.awakeShare = 2 / 6.8;
    p.demographics.onShift = 2;
    const all = await tabs(p);
    expect(employers(p)[0]).toMatchObject({ standby: 1.5, total: 3, by: { forged: 3 } });
    expect(all('.industry-crew [data-standby]')[0]!.textContent).toMatch(/0[.,]5\s*k/);
  });
  it('removes all marks on waking', async () => {
    const all = await tabs(colony(1));
    expect(all('[data-standby]')).toHaveLength(0);
    expect(all('.employers [data-people="forged"]')).toHaveLength(2);
  });
  it('keeps pupils apart when spare hands cover standby', async () => {
    const all = await tabs(statsWorld());
    expect(all('[data-part="training"]')).toHaveLength(1);
    expect(all('[data-standby]')).toHaveLength(0);
  });
  it('splits the sleeping part from a mixed team', async () => {
    const p = colony(), census = p.peoples.counts;
    census.human.actives = 1;
    census.forged.actives = 3;
    p.pyramid = residentTotals(census);
    p.shift!.actives = 4;
    p.peoples.forged.awakeShare = 1 / 3;
    p.demographics.onShift = 2;
    const all = await tabs(p);
    expect(employers(p)[0]!.by).toEqual({ human: 0.75, vess: 0, forged: 2.25 });
    expect(all('.employers [data-standby]')[0]!.getAttribute('aria-label')).toContain(words.parts.standby);
    expect(all('.industry-crew [data-standby]')).toHaveLength(4);
    expect(all('.industry-level').some(e => e.textContent?.includes(coolant))).toBe(false);
  });

  it.each(['mine', 'spaceport', 'weapon_foundry', 'shipyard'] as const)('gives the cause once and accepts a larger crew · %s', async key => {
    const p = colony(), apply = vi.fn(), idle = () => {};
    const b = p.buildings[1]!;
    if (key !== 'mine') Object.assign(b, { key, recipe: null, effBatchesPerDay: null, limiting: 'understaffed',
      service: { rate: 0.12, present: 0, needed: 10, standby: 1, lacks: ['water'] } });
    screen = await mountScreen(<BuildingPanel lang={lang} bodyId={p.id} refresh={async () => {}} world={p}
      site={readWorksite(p, b, 3600)} building={b} scale={3600} ore={0} repairBlocked={false}
      gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
      storage={{ storageUsedT: 0, storageCapT: 1000, storagePooledT: 0, storageU: 0, storageNext: null }}
      workforceAssignable={p.workforceAssignable} workforceAssigned={reservedPosts(p)} maxLevelBySeed={3} onApply={apply} onLocate={idle}
      onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle} onAbandon={idle}
      onRetool={idle} onFabricate={idle} onStudy={idle} />, undefined, lang);
    expect(screen.all('.panel-stop')[0]?.textContent).toContain(coolant);
    expect(screen.all('.ls-building-panel')[0]!.textContent!.toLowerCase().split(coolant.toLowerCase())).toHaveLength(2);
    const input = screen.all('.production-workforce input')[0]!;
    await screen.type(input, '3');
    await screen.press(screen.all('button[data-preview="true"]')[0]!);
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ workforce: 3 }));
  });
});
