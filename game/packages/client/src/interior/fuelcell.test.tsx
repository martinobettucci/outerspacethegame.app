/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/MANUAL_PLAN.md §10.188 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/MANUAL_PLAN.md §10.188 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { BUILDINGS, FEED_DAYS, GEAR, RECIPES, type ResourceId } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { madeHere } from '../components/panel/GearBlock';
import { titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { refineryFacts, REFINERY_RECIPES } from './refinery';
import { hasInterior, roomPlan, type Desk, type RoomPlan, type RoomState } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'fuelcell_plant', id: 'plant', level: 1, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'cells_from_cold', limiting: 'ok', runPct: 100 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const ticket = (itemKey: string, more: object = {}) => ({ id: itemKey, itemKey, hostId: 'plant', completesAt: null, order: { status: 'running' }, ...more });
function read(patch: object = {}, world: object = {}, load = 0.6, tickets: object[] = []) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], stock: { crystal_cold: flow(50), crystal_nox: flow(9), silicon: flow(1e4), fuel_cells: flow(30) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: { items: [], capacity: 50, fabricating: tickets } as unknown as RoomState['gear'], vehicles: null, load });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));
const bench = (plan: RoomPlan) => plan.objects.find((o) => o.kind === 'bench');

describe('what the fuel cell plant reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('knows every recipe of the building, with its crystal and the real yield', () => {
    expect([...REFINERY_RECIPES].sort()).toEqual(Object.values(RECIPES).filter((r) => r.buildings.includes('fuelcell_plant')).map((r) => r.id).sort());
    expect(REFINERY_RECIPES).toHaveLength(4);
    for (const recipe of REFINERY_RECIPES) {
      const { crystal, cells, feeds } = read({ recipe }).cells!;
      expect(RECIPES[recipe].inputs).toHaveProperty(crystal);
      expect(cells).toBe(RECIPES[recipe].outputs.fuel_cells);
      expect(feeds.map((f) => f.resource)).toEqual([crystal, 'silicon']);
    }
    expect(REFINERY_RECIPES).toContain(Object.values(RECIPES).find((r) => r.outputs.fuel_cells === 4)!.id);
    expect(REFINERY_RECIPES.map((recipe) => read({ recipe }).cells!.cells).sort()).toEqual([2, 2, 2, 4]);
  });
  it.each(REFINERY_RECIPES)('shows the goods of %s, and no other crystal of the world', (recipe) => {
    const plan = read({ recipe }), crystal = 'crystal_' + recipe.slice(11);
    expect(goods(plan)).toEqual([crystal, 'silicon', 'fuel_cells']);
    for (const other of ['hot', 'cold', 'temperate', 'nox']) if (crystal !== 'crystal_' + other) expect(JSON.stringify(plan)).not.toContain('crystal_' + other);
  });
  it('reads the same goods as a refinery, against twice its batches', () => {
    const { building, planet } = { building: site, planet: { buildings: [site], stock: { crystal_cold: flow(50), silicon: flow(60), fuel_cells: flow(30) }, storageUsedT: 60, storageCapT: 100 } as unknown as PlanetDetail };
    const state = { building, planet, craft: null, gear: null, vehicles: null, load: 0.6 } as unknown as RoomState, there = refineryFacts(state, true, 6), here = roomPlan(state).cells!;
    const ratio = BUILDINGS.refinery.batchesPerDayByLevel![0]! / BUILDINGS.fuelcell_plant.batchesPerDayByLevel![0]!;
    expect(ratio).toBeLessThan(1);
    expect(here.feeds.map((f) => f.share)).toEqual(there.feeds.map((f) => f.share * ratio));
    expect({ ...here, feeds: 0, outside: undefined }).toEqual({ ...there, feeds: 0, outside: undefined });
    expect(here.outside).toEqual({ daylight: 1, fall: null });
  });
  it('fills each store against days of work and the room that is left', () => {
    const per = BUILDINGS.fuelcell_plant.batchesPerDayByLevel![0]!, { feeds, product } = read().cells!;
    expect(feeds[0]).toEqual({ resource: 'crystal_cold', share: 50 / (per * FEED_DAYS), short: false });
    expect(feeds[1]!.share).toBe(1);
    expect(product).toEqual({ resource: 'fuel_cells', share: 30 / 70 });
    expect(read({}, { storageUsedT: 100 }).cells!.product.share).toBe(1);
    expect(read({}, { stock: {} }, 0).cells!.product.share).toBe(0);
  });
  it.each([
    ['works', 'cellsUpgrade', { status: 'constructing', upgradeTo: 2 }], ['works', 'cellsDismantling', { status: 'demolishing' }], ['refit', 'cellsRefit', { status: 'retooling' }],
    ['repair', 'cellsRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'cellsAbandoned', { condition: { hp: 5, maxHp: 9, abandoned: true } }], ['closed', 'cellsClosed', { status: 'disabled' }],
    ['unstaffed', 'unstaffed', { workforce: 0 }], ['unstaffed', 'unstaffed', { limiting: 'no_team' }], ['paused', 'cellsPaused', { runPct: 0 }],
    ['paused', 'cellsPaused', { limiting: 'paused' }], ['full', 'cellsFull', { limiting: 'storage_full' }],
  ] as const)('is %s and says %s once for %o', (state, say, patch) => {
    const plan = read(patch, {}, 0);
    expect(plan.cells!.state).toBe(state);
    expect(plan.notes).toEqual([{ say }]);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, cells: { pace: 0 } });
    else expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(['paused', 'full'].includes(state));
  });
  it('names what is missing, and turns on what still arrives', () => {
    const none = read({ limiting: 'input:silicon' }, { stock: { crystal_cold: flow(50) } }, 0);
    expect(none.cells).toMatchObject({ state: 'missing', pace: 0, feeds: [{ short: false }, { short: true }] });
    expect(none.notes).toEqual([{ say: 'cellsMissing', goods: ['silicon'] }]);
    expect(standsBy(none)).toBe(true);
    const slow = read({ limiting: 'input:crystal_cold' }, {}, 0.2);
    expect(slow.cells).toMatchObject({ state: 'missing', pace: 0.2, feeds: [{ short: true }, { short: false }] });
    expect(standsBy(slow)).toBe(false);
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, {}, 1).cells!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, cells: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1).cells).toMatchObject({ pace: 0, state: 'closed' });
    expect(read({}, {}, 7).cells!.pace).toBe(1);
    expect(read().notes).toEqual([]);
  });
  it('preserves the pace of a damaged plant and shows only one explanation', () => {
    const damage = { condition: { hp: 5, maxHp: 9 } };
    expect(read(damage).cells!.pace).toBe(read().cells!.pace);
    expect(read({ ...damage, runPct: 0 }, {}, 0).notes).toEqual([{ say: 'cellsPaused' }]);
    expect(read({ ...damage, limiting: 'input:silicon' }, {}, 0).notes).toEqual([{ say: 'cellsMissing', goods: ['silicon'] }]);
    expect(read({ ...damage, status: 'retooling' }, {}, 0).notes).toEqual([{ say: 'cellsRefit' }]);
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ cells: { damaged: true, state: 'running' }, notes: [{ say: 'cellsDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'cellsRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'banks', 'control', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'banks', 'control']);
    expect(desks(read({}, { tech: { maxLevel: { fuelcell_plant: 1 } } }))).not.toContain('level');
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) { expect(desks(read(patch))).toEqual([]); expect(bench(read(patch))).toBeUndefined(); }
    expect(desks(read({ workforce: 0 }))).toContain('shift');
    expect(new Set(read().objects.map((o) => o.id)).size).toBe(read().objects.length);
  });
  it('keeps the complete option list of the served room in the same order', () => {
    for (const recipe of REFINERY_RECIPES) for (const level of [1, 2, 3]) {
      const stocks = ['bulk-' + recipe.replace('cells_from_', 'crystal_'), 'bulk-silicon', 'bulk-fuel_cells'];
      const desks = ['desk-shift', 'desk-banks', 'desk-control', ...(level < 3 ? ['desk-level'] : []), 'bench'];
      for (const patch of [{}, { workforce: 0 }, { runPct: 0 }, { condition: { hp: 1, maxHp: 10 } }]) {
        const plan = read({ level, recipe, ...patch }, {}, 0, [ticket('solar_sails')]);
        expect(plan.objects.map((o) => o.id)).toEqual([...desks, ...stocks]);
      }
      for (const status of ['retooling', 'constructing', 'disabled']) {
        const plan = read({ level, recipe, status }, {}, 0);
        expect(plan.objects.map((o) => o.id)).toEqual(stocks);
      }
    }
  });
  it('refits for another recipe or works, never for a reading, a missing good or a stop', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { stock: { crystal_cold: flow(4), silicon: flow(8), fuel_cells: flow(44) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'input:silicon' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'cells_from_nox' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
    expect(contentSignature(read({}, {}, 0.6, [ticket('solar_sails')]))).not.toBe(now);
  });
});

describe('the bench for ship accessories', () => {
  const made = madeHere(site).map((d) => d.key);
  it('knows every article that this building makes', () => {
    expect([...made].sort()).toEqual(['cell_cracker', 'cell_cracker_enhanced', 'cell_decompressor', 'cell_decompressor_enhanced', 'solar_sails', 'solar_sails_enhanced']);
    // Nothing of the game is mounted on a building: the room has no accessory of its own to show.
    expect(made.every((key) => GEAR[key]!.kind === 'accessory' && !!GEAR[key]!.slot)).toBe(true);
  });
  it('is empty without an order, and tells which one it works on', () => {
    expect(read().cells!.bench).toBeNull();
    expect(bench(read())).toMatchObject({ item: null, making: false, action: { open: 'desk', desk: 'bench' } });
    for (const key of made) {
      const plan = read({}, {}, 0.6, [ticket(key)]);
      expect(plan.cells!.bench).toEqual({ item: key, making: true });
      for (const lang of ['en', 'fr'] as const) expect(objectName(bench(plan)!, lang)).toContain(titleTerm(lang, key));
      expect(bench(plan)).toMatchObject({ action: { desk: 'bench', item: key } });
    }
    expect(objectName(bench(read())!, 'en')).toBe('Accessory bench · nothing ordered');
  });
  it('reads its own orders only, the one at work first', () => {
    expect(read({}, {}, 0.6, [ticket('solar_sails', { hostId: 'elsewhere' })]).cells!.bench).toBeNull();
    expect(read({}, {}, 0.6, [ticket('solar_sails', { waitingForStorage: true })]).cells!.bench).toBeNull();
    expect(read({}, {}, 0.6, [ticket('solar_sails', { order: { status: 'queued' } }), ticket('cell_cracker')]).cells!.bench).toEqual({ item: 'cell_cracker', making: true });
    // Paid before the machining plan: it has its date, and no step to wait for.
    expect(read({}, {}, 0.6, [ticket('solar_sails', { completesAt: '2030-01-01', order: null })]).cells!.bench).toEqual({ item: 'solar_sails', making: true });
  });
  it.each(['queued', 'starved', 'no_line', 'suspended'])('stands still over an order that is %s', (status) => {
    expect(read({}, {}, 0.6, [ticket('solar_sails', { order: { status } })]).cells!.bench).toEqual({ item: 'solar_sails', making: false });
  });
  it('goes on while the line stands, and stops with nobody there', () => {
    expect(read({ runPct: 0 }, {}, 0, [ticket('solar_sails')]).cells).toMatchObject({ pace: 0, bench: { making: true } });
    expect(read({ workforce: 0 }, {}, 0, [ticket('solar_sails')]).cells!.bench).toEqual({ item: 'solar_sails', making: false });
  });
});

describe('the words of the fuel cell plant', () => {
  it('names the product and the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe(`${resourceName('en', 'fuel_cells')} · 42% of full pace`);
    expect(roomLine(read({ effBatchesPerDay: 0.01 }), 'en')).toContain('less than 1%');
    expect(roomLine(read(), 'fr')).toMatch(new RegExp(`^${resourceName('fr', 'fuel_cells')} · 42\\s%\\s?du plein rythme$`, 'u'));
    expect(objectName(read().objects.find((o) => o.id === 'bulk-crystal_cold')!, 'fr')).toMatch(/50/);
  });
  it('has every state and control in both languages, one short sentence at most', () => {
    const states = ['cellsWorks', 'cellsUpgrade', 'cellsDismantling', 'cellsRefit', 'cellsRepair', 'cellsDamaged', 'cellsPaused', 'cellsAbandoned', 'cellsClosed', 'cellsFull', 'unstaffed'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.desks.banks, t.desks.bench, t.inside.fuelcell_plant, t.bench(null)];
      for (const note of [...states.map((s) => t[s]), t.cellsMissing(resourceName(lang, 'silicon'))]) {
        expect(note).toMatch(/^[^.!?0-9]+\.$/u);
        expect(note.length).toBeLessThan(72);
      }
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
  it('names no crystal of its own accord', () => {
    for (const lang of ['en', 'fr'] as const) for (const [key, text] of Object.entries(interiorLabels[lang])) if (key.startsWith('cells') && typeof text === 'string')
      for (const r of ['crystal_hot', 'crystal_cold', 'crystal_temperate', 'crystal_nox'] as ResourceId[]) expect(text.toLowerCase()).not.toContain(resourceName(lang, r).toLowerCase());
  });
});

describe('a control of the fuel cell plant', () => {
  it.each([['shift', undefined, '[data-room-desk=shift]'], ['level', undefined, '[data-room-desk=level]:enabled'], ['banks', undefined, '[data-room-desk=recipe]'], ['control', undefined, '[data-room-desk=pace]'], ['bench', 'solar_sails', '[data-use-target="make:solar_sails"]'], ['bench', undefined, '[data-use-target^="make:"]']] as const)('leads from the %s (%s) to what the panel already holds', (desk, item, selector) => {
    const key = { focus: vi.fn(), matches: () => false }, asked: string[] = [];
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk as Exclude<Desk, 'store'>, item)).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(asked[0]).toBe(selector);
  });
  it('finds these marks in the panel', () => {
    const panel = ['ProductionBlock', 'TransformationBlock', 'GearBlock'].map((file) => readFileSync(new URL(`../components/panel/${file}.tsx`, import.meta.url), 'utf8')).join('');
    for (const mark of ['data-room-desk="recipe"', 'data-room-desk="pace"', "data-use-target={'make:' + d.key}"]) expect(panel).toContain(mark);
  });
});
