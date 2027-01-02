/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/MANUAL_PLAN.md §10.184 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/MANUAL_PLAN.md §10.184 */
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
import { REFINERY_RECIPES } from './refinery';
import { hasInterior, roomPlan, type RoomPlan, type RoomState } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'refinery', id: 'ref', level: 1, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'cells_from_cold', limiting: 'ok', runPct: 100 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const ticket = (itemKey: string, more: object = {}) => ({ id: itemKey, itemKey, hostId: 'ref', completesAt: null, order: { status: 'running' }, ...more });
function read(patch: object = {}, world: object = {}, load = 0.6, tickets: object[] = []) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], stock: { crystal_cold: flow(50), crystal_nox: flow(9), silicon: flow(1e4), fuel_cells: flow(30) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: { items: [], capacity: 50, fabricating: tickets } as unknown as RoomState['gear'], vehicles: null, load });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));
const bench = (plan: RoomPlan) => plan.objects.find((o) => o.kind === 'bench');

describe('what the refinery reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('knows every recipe of the building, with its crystal and the real yield', () => {
    expect([...REFINERY_RECIPES].sort()).toEqual(Object.values(RECIPES).filter((r) => r.buildings.includes('refinery')).map((r) => r.id).sort());
    expect(REFINERY_RECIPES).toHaveLength(4);
    for (const recipe of REFINERY_RECIPES) {
      const { crystal, cells, feeds } = read({ recipe }).refinery!;
      expect(RECIPES[recipe].inputs).toHaveProperty(crystal);
      expect(cells).toBe(RECIPES[recipe].outputs.fuel_cells);
      expect(feeds.map((f) => f.resource)).toEqual([crystal, 'silicon']);
    }
    expect(REFINERY_RECIPES).toContain(Object.values(RECIPES).find((r) => r.outputs.fuel_cells === 4)!.id);
    expect(REFINERY_RECIPES.map((recipe) => read({ recipe }).refinery!.cells).sort()).toEqual([2, 2, 2, 4]);
  });
  it.each(REFINERY_RECIPES)('shows the goods of %s, and no other crystal of the world', (recipe) => {
    const plan = read({ recipe }), crystal = 'crystal_' + recipe.slice(11);
    expect(goods(plan)).toEqual([crystal, 'silicon', 'fuel_cells']);
    for (const other of ['hot', 'cold', 'temperate', 'nox']) if (crystal !== 'crystal_' + other) expect(JSON.stringify(plan)).not.toContain('crystal_' + other);
  });
  it('fills each store against days of work and the room that is left', () => {
    const per = BUILDINGS.refinery.batchesPerDayByLevel![0]!, { feeds, product } = read().refinery!;
    expect(feeds[0]).toEqual({ resource: 'crystal_cold', share: 50 / (per * FEED_DAYS), short: false });
    expect(feeds[1]!.share).toBe(1);
    expect(product).toEqual({ resource: 'fuel_cells', share: 30 / 70 });
    expect(read({}, { storageUsedT: 100 }).refinery!.product.share).toBe(1);
    expect(read({}, { stock: {} }, 0).refinery!.product.share).toBe(0);
  });
  it.each([
    ['works', 'refineryUpgrade', { status: 'constructing', upgradeTo: 2 }], ['works', 'refineryWorks', { status: 'constructing' }], ['works', 'refineryWorks', { status: 'demolishing' }], ['refit', 'refineryRefit', { status: 'retooling' }],
    ['repair', 'refineryRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'refineryClosed', { status: 'disabled' }], ['closed', 'refineryAbandoned', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }], ['unstaffed', 'unstaffed', { limiting: 'no_team' }], ['paused', 'refineryPaused', { runPct: 0 }],
    ['paused', 'refineryPaused', { limiting: 'paused' }], ['full', 'refineryStorageFull', { limiting: 'storage_full' }],
  ] as const)('is %s and says %s once for %o', (state, say, patch) => {
    const plan = read(patch, {}, 0);
    expect(plan.refinery!.state).toBe(state);
    expect(plan.notes).toEqual([{ say }]);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, refinery: { pace: 0 } });
    else expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(['paused', 'full'].includes(state));
  });
  it('names what is missing, and turns on what still arrives', () => {
    const none = read({ limiting: 'input:silicon' }, { stock: { crystal_cold: flow(50) } }, 0);
    expect(none.refinery).toMatchObject({ state: 'missing', pace: 0, feeds: [{ short: false }, { short: true }] });
    expect(none.notes).toEqual([{ say: 'refinerySupply', goods: ['silicon'] }]);
    expect(standsBy(none)).toBe(true);
    const slow = read({ limiting: 'input:crystal_cold' }, {}, 0.2);
    expect(slow.refinery).toMatchObject({ state: 'missing', pace: 0.2, feeds: [{ short: true }, { short: false }] });
    expect(standsBy(slow)).toBe(false);
    expect(slow.notes).toEqual([{ say: 'refinerySupply', goods: ['crystal_cold'] }]);
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, {}, 1).refinery!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, refinery: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1).refinery).toMatchObject({ pace: 0, state: 'closed' });
    expect(read({}, {}, 7).refinery!.pace).toBe(1);
    expect(read().notes).toEqual([]);
  });
  it('keeps the pace with damage and says the immediate cause of a stop once', () => {
    const condition = { hp: 5, maxHp: 9 };
    expect(read({ condition }, {}, 1).refinery!.pace).toBe(1);
    expect(read({ condition, limiting: 'paused', runPct: 0 }, {}, 0).notes).toEqual([{ say: 'refineryPaused' }]);
    expect(read({ condition, status: 'retooling' }, {}, 0).notes).toEqual([{ say: 'refineryRefit' }]);
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ refinery: { damaged: true, state: 'running' }, notes: [{ say: 'refineryDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'refineryRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('keeps the served list, in order, and the same actions at every level and with each recipe', () => {
    for (const level of [1, 2, 3]) for (const recipe of REFINERY_RECIPES) {
      const stocks = [recipe.replace('cells_from_', 'crystal_'), 'silicon', 'fuel_cells']
        .map((resource) => ['bulk-' + resource, { open: 'stock', resource }]);
      const controls = ['shift', 'column', 'control', ...(level < 3 ? ['level'] : [])]
        .map((desk) => ['desk-' + desk, { open: 'desk', desk }]);
      const list = (plan: RoomPlan) => plan.objects.map(({ id, action }) => [id, action]);
      expect(list(read({ level, recipe, status: 'retooling' }))).toEqual(stocks);
      for (const item of [undefined, 'ram_scoop']) {
        const plan = read({ level, recipe }, {}, 1, item ? [ticket(item)] : []);
        expect(list(plan)).toEqual([...controls, ['bench', { open: 'desk', desk: 'bench', item }], ...stocks]);
      }
    }
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'column', 'control', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'column', 'control']);
    expect(desks(read({}, { tech: { maxLevel: { refinery: 1 } } }))).not.toContain('level');
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) { expect(desks(read(patch))).toEqual([]); expect(bench(read(patch))).toBeUndefined(); }
    expect(desks(read({ workforce: 0 }))).toContain('shift');
    expect(new Set(read().objects.map((o) => o.id)).size).toBe(read().objects.length);
  });
  it('refits for another recipe or works, never for a reading, a missing good or a stop', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { stock: { crystal_cold: flow(4), silicon: flow(8), fuel_cells: flow(44) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'input:silicon' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'cells_from_nox' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
    expect(contentSignature(read({}, {}, 0.6, [ticket('ram_scoop')]))).not.toBe(now);
  });
});

describe('the bench for ship accessories', () => {
  const made = madeHere(site).map((d) => d.key);
  it('knows every article that this building makes', () => {
    expect([...made].sort()).toEqual(['heat_recycler', 'heat_recycler_enhanced', 'ram_scoop', 'ram_scoop_enhanced']);
    // Nothing of the game is mounted on a building: the room has no accessory of its own to show.
    expect(made.every((key) => GEAR[key]!.kind === 'accessory' && GEAR[key]!.slot === 'fuel')).toBe(true);
  });
  it('is empty without an order, and tells which one it works on', () => {
    expect(read().refinery!.bench).toBeNull();
    expect(bench(read())).toMatchObject({ item: null, making: false, action: { open: 'desk', desk: 'bench' } });
    for (const key of made) {
      const plan = read({}, {}, 0.6, [ticket(key)]);
      expect(plan.refinery!.bench).toEqual({ item: key, making: true });
      for (const lang of ['en', 'fr'] as const) expect(objectName(bench(plan)!, lang)).toContain(titleTerm(lang, key));
      expect(bench(plan)).toMatchObject({ action: { desk: 'bench', item: key } });
    }
    expect(objectName(bench(read())!, 'en')).toBe('Accessory bench · nothing ordered');
  });
  it('reads its own orders only, the one at work first', () => {
    expect(read({}, {}, 0.6, [ticket('ram_scoop', { hostId: 'elsewhere' })]).refinery!.bench).toBeNull();
    expect(read({}, {}, 0.6, [ticket('ram_scoop', { waitingForStorage: true })]).refinery!.bench).toBeNull();
    expect(read({}, {}, 0.6, [ticket('ram_scoop', { order: { status: 'queued' } }), ticket('heat_recycler')]).refinery!.bench).toEqual({ item: 'heat_recycler', making: true });
    // Paid before the machining plan: it has its date, and no step to wait for.
    expect(read({}, {}, 0.6, [ticket('ram_scoop', { completesAt: '2030-01-01', order: null })]).refinery!.bench).toEqual({ item: 'ram_scoop', making: true });
  });
  it.each(['queued', 'starved', 'no_line', 'suspended'])('stands still over an order that is %s', (status) => {
    expect(read({}, {}, 0.6, [ticket('ram_scoop', { order: { status } })]).refinery!.bench).toEqual({ item: 'ram_scoop', making: false });
  });
  it('goes on while the line stands, and stops with nobody there', () => {
    expect(read({ runPct: 0 }, {}, 0, [ticket('ram_scoop')]).refinery).toMatchObject({ pace: 0, bench: { making: true } });
    expect(read({ workforce: 0 }, {}, 0, [ticket('ram_scoop')]).refinery!.bench).toEqual({ item: 'ram_scoop', making: false });
  });
});

describe('the words of the refinery', () => {
  it('names the product and the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe(`${resourceName('en', 'fuel_cells')} · 42% of full pace`);
    expect(roomLine(read({ effBatchesPerDay: 0.01 }), 'en')).toContain('less than 1%');
    expect(roomLine(read(), 'fr')).toMatch(new RegExp(`^${resourceName('fr', 'fuel_cells')} · 42\\s%\\s?du plein rythme$`, 'u'));
    expect(objectName(read().objects.find((o) => o.id === 'bulk-crystal_cold')!, 'fr')).toMatch(/50/);
  });
  it('has every state and control in both languages, one short sentence', () => {
    const states = ['refineryWorks', 'refineryUpgrade', 'refineryAbandoned', 'refineryClosed', 'refineryRefit', 'refineryRepair', 'refineryDamaged', 'refineryPaused', 'refineryStorageFull'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.refinerySupply('x'), t.desks.column, t.desks.bench, t.inside.refinery, t.bench(null)];
      for (const note of [...states.map((s) => t[s]), t.refinerySupply('x'), t.unstaffed]) expect(note).toMatch(/^[^.!?]+\.$/);
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
  it('names no crystal of its own accord', () => {
    for (const lang of ['en', 'fr'] as const) for (const [key, text] of Object.entries(interiorLabels[lang])) if (key.startsWith('refinery') && typeof text === 'string')
      for (const r of ['crystal_hot', 'crystal_cold', 'crystal_temperate', 'crystal_nox'] as ResourceId[]) expect(text.toLowerCase()).not.toContain(resourceName(lang, r).toLowerCase());
  });
});

describe('a control of the refinery', () => {
  it.each([
    ['shift', undefined, '[data-room-desk=shift]'],
    ['column', undefined, '[data-room-desk=recipe]'],
    ['control', undefined, '[data-room-desk=pace]'],
    ['level', undefined, '[data-room-desk=level]:enabled'],
    ['bench', 'ram_scoop', '[data-use-target="make:ram_scoop"]'],
    ['bench', undefined, '[data-use-target^="make:"]'],
  ] as const)('unfolds the panel from the %s (%s) and focuses the control without ordering', (desk, item, selector) => {
    const key = { focus: vi.fn(), click: vi.fn(), matches: () => false };
    const block = { open: false, parentElement: null };
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => block };
    const panel = { querySelector: (s: string) => s === selector ? section : null } as unknown as HTMLElement;
    expect(showDesk(panel, desk, item)).toBe(true);
    expect(block.open).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(key.click).not.toHaveBeenCalled();
    expect(showDesk(null, desk, item)).toBe(false);
  });
  it('finds these marks in the panel', () => {
    const panel = ['ProductionBlock', 'TransformationBlock', 'GearBlock'].map((file) => readFileSync(new URL(`../components/panel/${file}.tsx`, import.meta.url), 'utf8')).join('');
    for (const mark of ['data-room-desk="recipe"', 'data-room-desk="pace"', 'data-room-desk="level"', 'room="shift" fieldClass="production-workforce"', "data-use-target={'make:' + d.key}"]) expect(panel).toContain(mark);
    const slider = readFileSync(new URL('../components/CrewSlider.tsx', import.meta.url), 'utf8');
    expect(slider).toMatch(/data-room-desk=\{room\}>\s*<input[^>]*type="number"/);
  });
});
