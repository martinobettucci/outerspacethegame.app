/** @spec docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import {
  BASIC_RESOURCES, BUILDINGS, burnPrice, chassisCapacity, GENERIC_MINE, jobsOptimal, WORKSHOP_CHASSIS_PER_DAY,
} from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { shareOfSpeed } from '../scenes/three/architecture/buildingDrive';
import { siteActivity } from '../scenes/three/siteActivity';
import { productionMotion } from '../scenes/three/worksite/site';
import { roomPlan, type RoomPlan, type RoomState } from './roomPlan';
import { roomLine } from './signs';

const SHARE = 0.38;
const langs = ['en', 'fr'] as const;
type Lang = (typeof langs)[number];
const percent = (figure: number, lang: Lang) => figure + (lang === 'fr' ? '\u202f%' : '%');
/** The server rounds the output of a day to hundredths of a batch. */
const served = (nominal: number, share = SHARE) => Math.round(nominal * share * 100) / 100;
const nominal = (key: keyof typeof BUILDINGS, level = 1) => BUILDINGS[key].batchesPerDayByLevel![level - 1]!;

const site = (patch: object) => ({
  id: 'here-1', level: 1, status: 'active', upgradeTo: null, workforce: 20, workforceOptimal: 50, runPct: 100, limiting: 'ok', ...patch,
}) as unknown as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const world = (building: PlanetBuilding, patch: object = {}) => ({
  id: 'here', buildings: [building], population: 800, popCap: 1000, planetEfficiency: 1, climate: 'temperate', natalEngine: 'cold',
  serverNowMs: Date.parse('2026-12-31T00:00:00.000Z'), machining: [], orders: [], storageUsedT: 60, storageCapT: 100,
  stock: { ore: flow(30), carbon: flow(20), water: flow(50), hydrogen: flow(3), steel_l: flow(12), silicon: flow(40), fuel_cells: flow(5) },
  deposits: [{ resource: 'ore', remainingT: 400, initialT: 1000 }, { resource: 'crystal_hot', remainingT: 400, initialT: 1000 }],
  ...patch,
}) as unknown as PlanetDetail;

/** The room as the view opens it: the load is the one that drives the machines. */
function enter(building: PlanetBuilding, planet = world(building)) {
  const load = productionMotion(building, siteActivity(building, planet).load);
  const gear = { items: [], capacity: 50, fabricating: [] } as unknown as RoomState['gear'];
  return { load, plan: roomPlan({ building, planet, craft: null, gear, vehicles: null, load }) };
}
/** Both languages print the same figure, in the sentence of the room. */
function says(plan: RoomPlan, figure: number, sentence: (t: typeof interiorLabels.en | typeof interiorLabels.fr, share: string, lang: Lang) => string) {
  for (const lang of langs) expect(roomLine(plan, lang)).toBe(sentence(interiorLabels[lang], percent(figure, lang), lang));
}

describe('the share of full pace behind the speed of the machines', () => {
  it.each([0, 0.005, 0.25, SHARE, 0.9, 1])('turns the speed of %s back into it', (share) => {
    expect(shareOfSpeed(Math.sqrt(share))).toBeCloseTo(share, 12);
  });
  it('stays between nothing and the whole', () => {
    expect([-1, 1.5, NaN, Infinity].map(shareOfSpeed)).toEqual([0, 1, 0, 0]);
  });
});

describe('the title of a room says the real share of full pace', () => {
  it.each([
    ['waterworks', 'water', 'water'],
    ['refinery', 'cells_from_cold', 'fuel_cells'],
    ['fuelcell_plant', 'cells_from_cold', 'fuel_cells'],
    ['crystal_extractor', 'extract:crystal_hot', 'crystal_hot'],
    ['lab', 'med_1', 'med_1'],
  ] as const)('in the %s', (key, recipe, product) => {
    const { load, plan } = enter(site({ key, recipe, effBatchesPerDay: served(nominal(key)) }));
    // The machines keep their speed: a weak output still moves and sounds.
    expect(load).toBeCloseTo(Math.sqrt(SHARE), 3);
    says(plan, 38, (t, share, lang) => t.waterLine(resourceName(lang, product), share));
  });

  it('in the mine', () => {
    const { plan } = enter(site({ key: 'mine', recipe: 'extract:ore', effBatchesPerDay: served(nominal('mine')) }));
    says(plan, 38, (t, share, lang) => t.waterLine(resourceName(lang, 'ore'), share));
  });

  it('in the Autonomous Generic Mine, which has no post', () => {
    const building = site({ key: 'mine', level: 3, recipe: GENERIC_MINE.recipe, workforce: 0, workforceOptimal: 0, workforceU: null,
      effBatchesPerDay: served(GENERIC_MINE.totalPerDay) });
    says(enter(building).plan, 38, (t, share) => t.waterLine(t.mineGoods(BASIC_RESOURCES.length), share));
  });

  it('in the farm, over its two lines', () => {
    const total = served(nominal('farm', 2)), line = (recipe: string) => ({ recipe, on: true, startedAt: null, readyAt: null, effBatchesPerDay: total / 2, limiting: 'ok' });
    const { plan } = enter(site({ key: 'farm', level: 2, recipe: 'food_1', lines: [line('food_1'), line('food_2')], effBatchesPerDay: total }));
    says(plan, 38, (t, share) => t.farmLine(2, share));
  });

  it('in the smelter on its recipe', () => {
    const { plan } = enter(site({ key: 'smelter', recipe: 'steel_l', effBatchesPerDay: served(nominal('smelter')) }));
    says(plan, 38, (t, share, lang) => t.waterLine(resourceName(lang, 'steel_l'), share));
  });

  it('in the smelter that burns a surplus', () => {
    const building = site({ key: 'smelter', recipe: 'steel_l', burn: { pace: SHARE }, effBatchesPerDay: null });
    const order = { id: 'o', kind: 'burn', subject: { name: 'water', hostId: building.id, store: 'world' }, price: burnPrice('water', 'hydrogen', 40), state: 'running', waitingFor: [] };
    const { plan } = enter(building, world(building, { orders: [order] }));
    says(plan, 38, (t, share, lang) => t.waterLine(t.smelterBurning(resourceName(lang, 'water')), share));
  });

  it('in the workshop, from the chassis that its crew makes in a day', () => {
    const optimal = jobsOptimal('workshop', 2, 800), workforce = Math.round(optimal * 0.3);
    const building = site({ key: 'workshop', level: 2, workforce, workforceOptimal: optimal, recipe: null });
    const capacity = chassisCapacity([{ level: 2, workforce }], 800);
    const shop = { capacity, order: 5, overhauls: 0, hold: null, recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } };
    const people = { children: 0, actives: 300, seniors: 0 };
    const { load, plan } = enter(building, world(building, { peoples: { counts: { human: people, forged: people, vess: people }, forged: { awake: 300 }, workshop: shop } }));
    const figure = Math.round((capacity / WORKSHOP_CHASSIS_PER_DAY[1]!) * 100);
    // A short crew still makes more than its share of the posts: neither the speed nor its square is the output.
    expect([Math.round(load * 100), Math.round(load * load * 100)]).not.toContain(figure);
    says(plan, figure, (t, share) => t.workshopLine(['build'], 0, share));
  });

  it('in the workshop with articles only, from the rate of its crew', () => {
    const building = site({ key: 'workshop', level: 2, workforce: 30, workforceOptimal: 96, recipe: null,
      service: { rate: SHARE, effective: SHARE, articleRate: SHARE, present: 30, needed: 96, standby: 0, lacks: [] } });
    const machining = [{ id: 'w', kind: 'item', hostId: building.id, name: 'salvage_grapnel', status: 'running' }];
    const { plan } = enter(building, world(building, { machining }));
    says(plan, 38, (t, share) => t.workshopLine([], 1, share));
  });

  it('in the shipyard, whose rate is a share already', () => {
    const building = site({ key: 'shipyard', recipe: 'engine_cold', service: { rate: SHARE, effective: SHARE, articleRate: SHARE, present: 20, needed: 50, standby: 0, lacks: [] } });
    const order = { id: 'w', kind: 'ship', subject: { name: 'Lark', hostId: building.id, store: 'world', category: 'cargo', size: 'm' }, prepaid: true,
      price: {}, taken: {}, perDay: {}, returns: {}, waitingFor: [], stop: null, endsAt: null, state: 'running', asOf: '2026-12-31T00:00:00.000Z', doneMs: 6e8, totalMs: 1e9 };
    const { plan } = enter(building, world(building, { orders: [order] }));
    says(plan, 38, (t, share, lang) => t.yardLine(titleTerm(lang, 'cargo') + ' M', share));
  });

  it('says less than 1% under one hundredth, not the speed of the machines', () => {
    const { load, plan } = enter(site({ key: 'waterworks', recipe: 'water', effBatchesPerDay: served(nominal('waterworks'), 0.005) }));
    expect(load).toBeGreaterThan(0.05);
    for (const lang of langs) expect(roomLine(plan, lang)).toBe(interiorLabels[lang].waterLine(resourceName(lang, 'water'), interiorLabels[lang].tricklePace));
  });
});
