/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** A world that shows everything Planet stats can say: three peoples, a building
 * of each kind of employer, an Autonomous Generic Mine, an input that lacks, a building in
 * ruins, works under way, worn Forged with no workshop and food that runs out. */
import {
  assignableAdults, BASIC_RESOURCES, emptyResidents, FORECAST_DAYS, freeWorkers, GENERIC_MINE, headcount, industryEfficiency,
  residentNeeds, residentTotals, TRACE_MINING_T_PER_DAY, unemploymentRate,
  type AgeForecast, type AgeMovements, type LedgerLine, type Residents, type ResourceId, type ResourceLedger,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';

export const NOW = Date.UTC(2035, 1, 4, 9, 30);
const DAY = 86_400_000;

const residents: Residents = {
  human: { children: 63, actives: 151, seniors: 47 },
  vess: { children: 13, actives: 36, seniors: 11 },
  forged: { children: 0, actives: 28, seniors: 21 },
};
const movements: AgeMovements = {
  human: { born: 1.72, toActives: 3.15, toSeniors: 2.52, seniorDeaths: 1.57 },
  vess: { born: 0.31, toActives: 0.41, toSeniors: 0.36, seniorDeaths: 0.28 },
  forged: { built: 0, worn: 0.56, overhauled: 0 },
};
/** The same flows, one day after the other. Enough for a drawing. */
function forecast(): AgeForecast {
  const later = (day: number): Residents => {
    const living = (who: 'human' | 'vess') => {
      const { children, actives, seniors } = residents[who], m = movements[who];
      return { children: Math.max(4, children + day * (m.born - m.toActives) * 0.4), actives: actives + day * (m.toActives - m.toSeniors) * 0.5,
        seniors: seniors + day * (m.toSeniors - m.seniorDeaths) * 0.3 };
    };
    const service = residents.forged.actives * 0.98 ** day;
    return { human: living('human'), vess: living('vess'), forged: { children: 0, actives: service, seniors: headcount(residents.forged) - service } };
  };
  return { movements, points: FORECAST_DAYS.map((day) => {
    const then = later(day);
    return { day, residents: then, population: headcount(residentTotals(then)), forgedTotal: headcount(then.forged) };
  }) };
}

const site = (id: string, key: string, level: number, crew: number, best: number, more: object = {}): PlanetBuilding => ({
  id, key, level, tileIndex: 0, status: 'active', completesAt: null, recipe: null, lines: null, workforce: crew, workforceOptimal: best,
  workforceU: best ? crew / best : null, runPct: 100, effBatchesPerDay: null, limiting: null, landing: null, dwellHours: null,
  reservedForSelf: null, visibility: null, marketSlots: null, ...more,
}) as unknown as PlanetBuilding;

export function statsWorld(change: Partial<PlanetDetail> = {}): PlanetDetail {
  const needs = residentNeeds(residents, true, 0), total = residentTotals(residents), population = headcount(total);
  const people = (good: ResourceId): LedgerLine[] => (['human', 'vess', 'forged'] as const).flatMap((who) => {
    const own = residentNeeds({ ...emptyResidents(), [who]: residents[who] }, true, 0);
    // The Forged miss a part of their silicon.
    const t = good === 'water' ? own.water + own.coolant : good === 'oxygen' ? own.oxygen : good === 'fuel_cells' ? own.cells
      : good === 'silicon' ? own.parts * 0.4 : good === 'food_1' ? own.food * 0.7 : 0;
    return t > 0 ? [{ source: { kind: 'people', people: who }, tPerDay: t }] : [];
  });
  const steel = 10 * 0.95 * industryEfficiency(26 / 50) * 0.5;
  const service = (rate: number, present: number, needed: number) =>
    ({ limiting: rate < 0.35 ? 'understaffed' : 'ok', service: { rate, effective: rate, present, needed, standby: 0, lacks: [] } });
  const buildings = [
    site('farm', 'farm', 2, 26, 120, { recipe: 'food_1', effBatchesPerDay: 0.21, limiting: 'input:water' }),
    site('water', 'waterworks', 1, 16, 50, { recipe: 'water', effBatchesPerDay: 1.4, limiting: 'understaffed' }),
    site('mine', 'mine', 3, 0, 0, { recipe: GENERIC_MINE.recipe, effBatchesPerDay: GENERIC_MINE.totalPerDay, limiting: 'ok' }),
    site('smelter', 'smelter', 1, 26, 50, { recipe: 'steel_l', effBatchesPerDay: Math.round(steel * 100) / 100, runPct: 50, limiting: 'ok' }),
    site('solar', 'solar_field', 1, 0, 0, { limiting: 'ok' }),
    site('port', 'spaceport', 2, 10, 72, service(0.31, 9.7, 50)),
    site('home', 'residential', 2, 13, 36, service(0.74, 12.6, 25)),
    site('clinic', 'clinic', 1, 5, 30, service(0.28, 4.9, 21)),
    site('foundry', 'weapon_foundry', 1, 6, 60, service(0.24, 5.8, 42)),
    site('ruin', 'market', 1, 0, 30, { limiting: 'understaffed', condition: { hp: 420, maxHp: 1500, abandoned: true, repairDueAt: null } }),
    site('study', 'research_center', 1, 0, 40, { status: 'constructing', upgradeTo: 2, workforceU: null }),
    site('depot', 'warehouse', 1, 0, 20, { status: 'constructing', workforceU: null }),
  ];
  const ledger: ResourceLedger = {};
  for (const good of BASIC_RESOURCES) ledger[good] = { made: [{ source: { kind: 'building', id: 'mine' }, tPerDay: TRACE_MINING_T_PER_DAY }], used: [], daily: [] };
  for (const [good, id, t] of [['water', 'water', 1.4], ['food_1', 'farm', 0.21], ['fuel_cells', 'solar', 0.19], ['steel_l', 'smelter', steel]] as const) {
    (ledger[good] ??= { made: [], used: [], daily: [] }).made.push({ source: { kind: 'building', id }, tPerDay: t });
  }
  for (const [good, id, t] of [['hydrogen', 'water', 2.8], ['oxygen', 'water', 1.4], ['carbon', 'farm', 0.21], ['water', 'farm', 0.21],
    ['phosphor', 'farm', 0.21], ['ore', 'smelter', 2 * steel], ['carbon', 'smelter', steel]] as const) {
    (ledger[good] ??= { made: [], used: [], daily: [] }).used.push({ source: { kind: 'building', id }, tPerDay: t });
  }
  for (const good of ['water', 'oxygen', 'fuel_cells', 'silicon', 'food_1'] as const)
    (ledger[good] ??= { made: [], used: [], daily: [] }).used.push(...people(good));
  const stock = Object.fromEntries(Object.entries(ledger).map(([good, line], i) => [good, { amount: 12 + 7.3 * i,
    ratePerDay: [...line!.made].reduce((n, l) => n + l.tPerDay, 0) - line!.used.reduce((n, l) => n + l.tPerDay, 0) }]));
  const trades = { active: { engineer: 14, medic: 5, official: 0, soldier: 0 }, training: { engineer: 4 },
    target: { civilian: 80, engineer: 12, medic: 8, official: 0, soldier: 0 } };
  const assigned = buildings.reduce((sum, b) => sum + b.workforce, 0);
  const standby = 4, awake = total.actives - standby, attending = trades.training.engineer;
  const onWorks = 26, waitingOnWorks = 8;
  // Pupils keep their jobs. A waiting crew holds its places without working.
  const employedActives = assigned + onWorks - waitingOnWorks;
  return {
    id: 'home', name: 'Kepler Verde', climate: 'arid', size: 'm', quality: 'common', tiles: 12, population, popCap: 1200, illness: 0.046,
    pyramid: total, ageForecast: forecast(), clockDeadlines: {},
    demographics: {
      employedActives, onWorks, waitingOnWorks, onShift: assigned - attending,
      employmentRate: employedActives / awake, unemploymentRate: unemploymentRate(employedActives, awake),
      consumingIdleShare: 0.38, meanEfficiency: 0.832, clinicLevel: 1, clinicReduction: 0.22, effectiveIllness: 0.036,
      residentialLevel: 2, efficiencyModulator: 0.916, lifeModulator: 0.85, growthModulator: 0.78, birthsPerDay: 2.03,
    },
    survivalForecasts: {
      water: { family: 'water', amountT: 41.2, ratePerDay: 1.31, dryAt: null, deathAt: null, state: 'stable', instantDeath: false },
      food: { family: 'food', amountT: 17.7, ratePerDay: -0.09, dryAt: new Date(NOW + 5.2 * DAY).toISOString(),
        deathAt: new Date(NOW + 12.2 * DAY).toISOString(), state: 'projected', instantDeath: false },
      oxygen: { family: 'oxygen', amountT: 63.9, ratePerDay: 0.42, dryAt: null, deathAt: null, state: 'stable', instantDeath: false },
    },
    peoples: {
      counts: residents, boardable: residents, forged: { awake: residents.forged.actives - standby, standby, awakeShare: (residents.forged.actives - standby) / residents.forged.actives, maintained: 0.4 },
      table: { served: { human: needs.meals.human * 0.72, vess: needs.meals.vess }, eaten: { human: { food_1: 0.2 }, vess: { food_1: 0.05 } } },
      needs, next: { supply: 'parts', at: new Date(NOW).toISOString(), now: true }, trades,
      workshop: { capacity: 0, order: 0, overhauls: 0, hold: 'workshop', crew: { state: 'none', crew: 0, best: 0 },
        recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } },
    },
    table: { needs: needs.meals, arrivals: {}, guests: [], training: { charged: {}, cellsPerDay: 0.00025, kept: {} } },
    workforceAssigned: employedActives, workforceAssignable: assignableAdults(total.actives, awake, onWorks),
    governance: { g: 0.95 }, stock, ledger, buildings, orders: [], deposits: [],
    worksStore: { stock: { food_2: 6, food_4: 6, fuel_cells: 6 }, base: {}, kept: {}, queue: [], dayMs: DAY, freeWorkers: freeWorkers(awake, assigned, attending, onWorks) },
    power: { preview: {}, sites: [{ buildingId: 'solar', key: 'solar_field', level: 1, weather: 'clear', sunMinutes: 700, stop: null,
      reading: { now: 0.19, average: 0.17, units: 8, reasons: { sun: 1, cover: 1, wind: 0, stop: null } } }] },
    storageU: 0.61, storageCapT: 1000, storageUsedT: 610, storagePooledT: 0, storageNext: null,
    ...change,
  } as unknown as PlanetDetail;
}
