/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import {
  BASIC_RESOURCES, BUILDINGS, burnPrice, chassisCapacity, emptyResidents, industryEfficiency, GENERIC_MINE, jobsOptimal, WORKSHOP_CHASSIS_PER_DAY,
} from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndustryReading } from '../components/IndustryReading';
import { EfficiencyCurve } from '../components/EfficiencyCurve';
import { LanguageScope } from '../i18n/session';
import { percentText } from '../i18n/tradeLabels';
import { siteActivity } from '../scenes/three/siteActivity';
import { productionMotion } from '../scenes/three/worksite/site';
import { roomPlan, type RoomState } from './roomPlan';
import { roomLine } from './signs';

const SHARE = 0.38;
const langs = ['en', 'fr'] as const;
type Lang = (typeof langs)[number];
const service = { rate: 0.429, effective: 0.389, articleRate: 0.379, present: 20, needed: 50, standby: 0, lacks: [] };
/** The server rounds the output of a day to hundredths of a batch. */
const served = (nominal: number, share = SHARE) => Math.round(nominal * share * 100) / 100;
const nominal = (key: keyof typeof BUILDINGS, level = 1) => BUILDINGS[key].batchesPerDayByLevel![level - 1]!;

const site = (patch: object) => ({
  id: 'here-1', effBatchesPerDay: null, workforceU: 0.4, level: 1, status: 'active', upgradeTo: null, workforce: 20, workforceOptimal: 50, runPct: 100, limiting: 'ok', ...patch,
}) as unknown as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const world = (building: PlanetBuilding, patch: object = {}) => ({
  id: 'here', governance: { g: 1.1 }, demographics: { onShift: building.workforce },
  peoples: { counts: { ...emptyResidents(), human: { children: 0, actives: 800, seniors: 0 } }, forged: { awake: 0 } },
  buildings: [building], population: 800, popCap: 1000, planetEfficiency: 1, climate: 'temperate', natalEngine: 'cold',
  serverNowMs: Date.parse('2026-12-31T00:00:00.000Z'), machining: [], orders: [], storageUsedT: 60, storageCapT: 100,
  stock: { ore: flow(30), carbon: flow(20), water: flow(50), hydrogen: flow(3), steel_l: flow(12), silicon: flow(40), fuel_cells: flow(5) },
  deposits: [{ resource: 'ore', remainingT: 400, initialT: 1000 }, { resource: 'crystal_hot', remainingT: 400, initialT: 1000 }],
  ...patch,
}) as unknown as PlanetDetail;

/** The room as the view opens it: the load is the one that drives the machines. */
function enter(building: PlanetBuilding, planet = world(building)) {
  const load = productionMotion(building, siteActivity(building, planet).load);
  const gear = { items: [], capacity: 50, fabricating: [] } as unknown as RoomState['gear'];
  return { load, planet, plan: roomPlan({ building, planet, craft: null, gear, vehicles: null, load }) };
}
function row(planet: PlanetDetail, lang: Lang) {
  const html = renderToStaticMarkup(<IndustryReading planet={planet} lang={lang} />);
  return html.match(/class="industry-level".*?<b[^>]*>([^<]+)<\/b>/)?.[1];
}

/** Compare the whole sentence with the visible figure of the only row. */
function says({ plan, planet }: ReturnType<typeof enter>, figure: number, sentence: (t: typeof interiorLabels.en | typeof interiorLabels.fr, share: string, lang: Lang) => string) {
  for (const lang of langs) {
    const t = interiorLabels[lang], share = row(planet, lang);
    expect(share).toBe(figure < 1 && figure > 0 ? t.tricklePace : percentText(lang, figure));
    expect(roomLine(plan, lang)).toBe(sentence(t, share!, lang));
  }
}

describe('the title of a room says the real share of full pace', () => {
  it.each([
    ['waterworks', 'water', 'water'],
    ['refinery', 'cells_from_cold', 'fuel_cells'],
    ['fuelcell_plant', 'cells_from_cold', 'fuel_cells'],
    ['crystal_extractor', 'extract:crystal_hot', 'crystal_hot'],
    ['lab', 'med_1', 'med_1'],
  ] as const)('in the %s', (key, recipe, product) => {
    const visit = enter(site({ key, recipe, effBatchesPerDay: served(nominal(key)) }));
    // The machines keep their speed: a weak output still moves and sounds.
    expect(visit.load).toBeCloseTo(Math.sqrt(SHARE), 3);
    says(visit, 34, (t, share, lang) => t.waterLine(resourceName(lang, product), share));
  });

  it('in the mine', () => {
    const visit = enter(site({ key: 'mine', recipe: 'extract:ore', effBatchesPerDay: served(nominal('mine')) }));
    says(visit, 34, (t, share, lang) => t.waterLine(resourceName(lang, 'ore'), share));
  });

  it('in the Autonomous Generic Mine, which has no post', () => {
    const building = site({ key: 'mine', level: 3, recipe: GENERIC_MINE.recipe, workforce: 0, workforceOptimal: 0, workforceU: null,
      effBatchesPerDay: served(GENERIC_MINE.totalPerDay) });
    says(enter(building), 38, (t, share) => t.waterLine(t.mineGoods(BASIC_RESOURCES.length), share));
  });

  it('in the farm, over its two lines', () => {
    const total = served(nominal('farm', 2)), line = (recipe: string) => ({ recipe, on: true, startedAt: null, readyAt: null, effBatchesPerDay: total / 2, limiting: 'ok' });
    const visit = enter(site({ key: 'farm', level: 2, recipe: 'food_1', lines: [line('food_1'), line('food_2')], effBatchesPerDay: total }));
    says(visit, 34, (t, share) => t.farmLine(2, share));
  });

  it('in the smelter on its recipe', () => {
    const visit = enter(site({ key: 'smelter', recipe: 'steel_l', effBatchesPerDay: served(nominal('smelter')) }));
    says(visit, 34, (t, share, lang) => t.waterLine(resourceName(lang, 'steel_l'), share));
  });

  it('in the smelter that burns a surplus', () => {
    const building = site({ key: 'smelter', recipe: 'steel_l', burn: { pace: SHARE }, effBatchesPerDay: null });
    const order = { id: 'o', kind: 'burn', subject: { name: 'water', hostId: building.id, store: 'world' }, price: burnPrice('water', 'hydrogen', 40), state: 'running', waitingFor: [] };
    const visit = enter(building, world(building, { orders: [order] }));
    says(visit, 38, (t, share, lang) => t.waterLine(t.smelterBurning(resourceName(lang, 'water')), share));
  });

  it('in the workshop, from the chassis that its crew makes in a day', () => {
    const optimal = jobsOptimal('workshop', 2, 800), workforce = Math.round(optimal * 0.3);
    const building = site({ key: 'workshop', level: 2, service, workforce, workforceOptimal: optimal, recipe: null });
    const capacity = chassisCapacity([{ level: 2, workforce }], 800);
    const shop = { capacity, order: 5, overhauls: 0, hold: null, recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } };
    const people = { children: 0, actives: 300, seniors: 0 };
    const visit = enter(building, world(building, { peoples: { counts: { human: people, forged: people, vess: people }, forged: { awake: 300 }, workshop: shop } }));
    const figure = Math.floor((capacity / WORKSHOP_CHASSIS_PER_DAY[1]!) * 100);
    // A short crew still makes more than its share of the posts: neither the speed nor its square is the output.
    expect([Math.round(visit.load * 100), Math.round(visit.load ** 2 * 100)]).not.toContain(figure);
    says(visit, figure, (t, share) => t.workshopLine(['build'], 0, share));
  });

  it('in the workshop with articles only, from the rate of its crew', () => {
    const building = site({ key: 'workshop', level: 2, recipe: null, service });
    const machining = [{ id: 'w', kind: 'item', hostId: building.id, name: 'salvage_grapnel', status: 'running' }];
    const visit = enter(building, world(building, { machining }));
    says(visit, 37, (t, share) => t.workshopLine([], 1, share));
  });

  it.each([['running', 38], ['suspended', 0]] as const)('in the shipyard with a %s order', (state, figure) => {
    const building = site({ key: 'shipyard', recipe: 'engine_cold', service });
    const order = { id: 'w', kind: 'ship', subject: { name: 'Lark', hostId: building.id, store: 'world', category: 'cargo', size: 'm' }, prepaid: true,
      price: {}, taken: {}, perDay: {}, returns: {}, waitingFor: [], stop: null, endsAt: null, state, asOf: '2026-12-31T00:00:00.000Z', doneMs: 6e8, totalMs: 1e9 };
    const visit = enter(building, world(building, { orders: [order] }));
    says(visit, figure, (t, share, lang) => t.yardLine(titleTerm(lang, 'cargo') + ' M', share));
  });

  it('says less than 1% under one hundredth, not the speed of the machines', () => {
    const visit = enter(site({ key: 'waterworks', recipe: 'water', effBatchesPerDay: served(nominal('waterworks'), 0.005) }));
    expect(visit.load).toBeGreaterThan(0.05);
    says(visit, 0.5, (t, share, lang) => t.waterLine(resourceName(lang, 'water'), share));
  });

  it.each([['clinic', 'clinicLine'], ['research_center', 'researchLine'], ['obs_station', 'obsLine']] as const)(
    'in the %s', (key, line) => says(enter(site({ key, service })), 42, (t, share) => t[line](share)));

  it('keeps the delivered hundredths of a batch at a whole percent boundary', () => {
    const u = 49 / 200, output = industryEfficiency(u);
    expect(output).toBeLessThan(0.43);
    const building = site({ key: 'smelter', recipe: 'steel_l', workforce: 49, workforceOptimal: 200, workforceU: u,
      effBatchesPerDay: served(nominal('smelter') * 1.1, output) });
    expect(building.effBatchesPerDay).toBe(4.73);
    says(enter(building), 43, (t, share, lang) => t.waterLine(resourceName(lang, 'steel_l'), share));
  });

  it.each(langs)('cuts down the crew output too, but a stop only cuts the delivered share (%s)', (lang) => {
    const u = 0.244, output = industryEfficiency(u);
    const building = site({ key: 'smelter', recipe: 'steel_l', workforce: 61, workforceOptimal: 250, workforceU: u,
      effBatchesPerDay: served(nominal('smelter') * 1.1, output) });
    const dial = renderToStaticMarkup(<LanguageScope lang={lang}><EfficiencyCurve label="test" u={u} /></LanguageScope>);
    const figure = row(world(building), lang);
    expect(figure).toBe(percentText(lang, 42));
    expect(dial).toContain('<strong>' + figure + '</strong>');
    expect(row(world({ ...building, effBatchesPerDay: 0, limiting: 'storage_full' }), lang)).toBe(percentText(lang, 0));
  });
});
