/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §§14.196, 14.201 | docs/MANUAL_PLAN.md §10.179 */
/** @verifies docs/BACKLOG.md#O5-50 | docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §§14.196, 14.201 | docs/MANUAL_PLAN.md §10.179 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { BUILDINGS, FEED_DAYS, FOODS, farmLineLimit, RECIPES, type FoodId, type ResourceId } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { FarmLineReading, PlanetBuilding, PlanetDetail } from '../api';
import { lineState } from '../components/FarmLines';
import { interiorLabels } from '../i18n/interiorLabels';
import { mealWords } from '../i18n/mealWords';
import { foodDemand } from '../scenes/three/architecture/buildingDrive';
import { contentSignature } from '../scenes/three/sideview/stage';
import { roomPlan, type RoomPlan } from './roomPlan';
import { objectName, roomLine, signText } from './signs';
import { showDesk } from './useInterior';

const batches = (level: number) => BUILDINGS.farm.batchesPerDayByLevel![level - 1]!;
const line = (recipe: FoodId, patch: Partial<FarmLineReading> = {}): FarmLineReading =>
  ({ recipe, on: true, startedAt: null, readyAt: null, effBatchesPerDay: 10, limiting: 'ok', ...patch });
const starved = (recipe: FoodId, made = 0) => line(recipe, { limiting: 'input:' + Object.keys(RECIPES[recipe].inputs)[2]!, effBatchesPerDay: made });
const refit = (recipe: FoodId) => line(recipe, { startedAt: '2026-01-01T00:00:00Z', readyAt: '2026-01-02T00:00:00Z', effBatchesPerDay: 0, limiting: 'retooling' });
const stopped = (recipe: FoodId) => line(recipe, { on: false, effBatchesPerDay: 0, limiting: 'stopped' });
const site = { key: 'farm', id: 'field', level: 2, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'food_1', lines: [line('food_1'), line('food_2')], limiting: 'ok', runPct: 100 } as unknown as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
function read(patch: object = {}, world: object = {}, load = 0.6) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], stock: { carbon: flow(20), water: flow(30), phosphor: flow(5), sulfur: flow(6), silicon: flow(7), food_1: flow(8), secret: flow(9) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, load });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));
const states = (plan: RoomPlan) => plan.farm!.lines.map((l) => l.state);

describe('what the farm reads', () => {
  it.each([1, 2, 3])('gives every food its own line, its ingredients and its place at level %i', (level) => {
    const foods = FOODS.slice(0, level), plan = read({ level, lines: foods.map((f) => line(f)) });
    expect(plan.farm).toMatchObject({ state: 'running', pace: 0.6, damaged: false, places: farmLineLimit(level) });
    expect(plan.farm!.lines.map((l) => l.food)).toEqual(foods);
    for (const l of plan.farm!.lines) {
      expect(l.feeds.map((f) => f.resource)).toEqual(Object.keys(RECIPES[l.food].inputs));
      expect(l.product.resource).toBe(Object.keys(RECIPES[l.food].outputs)[0]);
    }
    expect(new Set(goods(plan))).toEqual(new Set(foods.flatMap((f) => [...Object.keys(RECIPES[f].inputs), ...Object.keys(RECIPES[f].outputs)])));
    for (const o of plan.objects) if (o.kind === 'bulk') expect(o.action).toEqual({ open: 'stock', resource: o.resource });
    expect(new Set(plan.objects.map((o) => o.id)).size).toBe(plan.objects.length);
    expect(plan.notes).toEqual([]);
  });
  it('shows the one line of its recipe when the reading has no lines', () => {
    const plan = read({ level: 1, lines: null, recipe: 'food_2' });
    expect(plan.farm!.lines).toMatchObject([{ food: 'food_2', state: 'running', pace: 0.6 }]);
  });
  it.each([
    ['running', line('food_1')], ['stopped', stopped('food_1')], ['refit', refit('food_1')], ['missing', starved('food_1')], ['slowed', starved('food_1', 3)],
    ['idle', line('food_1', { effBatchesPerDay: 0, limiting: 'paused' })],
  ] as const)('says %s for a line, like its row in the panel', (state, own) => {
    const plan = read({ lines: [own, line('food_2')] }), at = plan.farm!.lines[0]!;
    expect(at.state).toBe(state);
    const words = mealWords.en.lines, said = { running: words.working, stopped: words.stopped, refit: words.refit, missing: words.starved, slowed: words.slowed, idle: words.idle };
    expect(lineState(own, true, 'en').text).toBe(said[state]);
    expect(at.pace > 0).toBe(state === 'running' || state === 'slowed');
    expect(at.feeds.map((f) => f.short)).toEqual([false, false, state === 'missing' || state === 'slowed']);
    // The other line goes on, so the farm works and says nothing.
    expect(plan).toMatchObject({ farm: { state: 'running' }, notes: [] });
  });
  it('paces each line as the surface does, and the beds as the farm', () => {
    const lines = [line('food_1', { effBatchesPerDay: 12 }), starved('food_2', 3), stopped('food_3')], plan = read({ level: 3, lines }, {}, 0.7);
    expect(plan.farm!.pace).toBe(0.7);
    for (const [i, l] of plan.farm!.lines.entries()) expect(l.pace).toBeCloseTo(foodDemand({ key: 'farm', lines }, lines[i]!.recipe, 0.7));
    expect(plan.farm!.lines[0]!.pace).toBeGreaterThan(plan.farm!.lines[1]!.pace);
  });
  it.each([1, 2, 3])('fills a container with the days that the lines can take at level %i', (level) => {
    const foods = FOODS.slice(0, level), lines = foods.map((f) => line(f)), days = batches(level) * FEED_DAYS;
    const at = (stock: Partial<Record<ResourceId, number>>) => read({ level, lines }, { stock: Object.fromEntries(Object.entries(stock).map(([r, n]) => [r, flow(n!)])) }).farm!.lines;
    // Carbon serves every line, phosphor one alone.
    expect(at({ carbon: days / 2 }).map((l) => l.feeds[0]!.share)).toEqual(foods.map(() => 0.5));
    expect(at({ phosphor: days / level / 2 })[0]!.feeds[2]!.share).toBeCloseTo(0.5);
    expect(at({ phosphor: days * 9 })[0]!.feeds[2]!.share).toBe(1);
    expect(at({}).every((l) => l.feeds.every((f) => f.share === 0) && l.product.share === 0)).toBe(true);
  });
  it('adjusts feed requirements by inputShare and keeps default when absent', () => {
    const days = batches(1) * FEED_DAYS;
    const stock = { carbon: days * 0.8 };
    const planShare = read({ level: 1, lines: [line('food_1', { inputShare: 0.8 })] }, { stock: { carbon: flow(days * 0.8) } });
    const planDefault = read({ level: 1, lines: [line('food_1')] }, { stock: { carbon: flow(days * 0.8) } });
    expect(planShare.farm!.lines[0]!.feeds[0]!.share).toBeCloseTo(1);
    expect(planDefault.farm!.lines[0]!.feeds[0]!.share).toBeCloseTo(0.8);
  });
  it('fills the packed food with the room that is left for it in the colony', () => {
    expect(read().farm!.lines[0]!.product).toEqual({ resource: 'food_1', share: 8 / 48 });
    expect(read({}, { storageUsedT: 100 }).farm!.lines[0]!.product.share).toBe(1);
  });
  it.each([
    ['works', { status: 'constructing', upgradeTo: 3 }], ['works', { status: 'demolishing' }], ['refit', { status: 'retooling' }],
    ['repair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', { workforce: 0 }], ['unstaffed', { limiting: 'no_team' }],
  ] as const)('says %s for %o, with nobody at work', (state, patch) => {
    const plan = read(patch);
    expect(plan).toMatchObject({ active: false, crew: 0, farm: { state, pace: 0 } });
    expect(plan.farm!.lines.every((l) => l.pace === 0 && l.state !== 'running')).toBe(true);
    expect(plan.notes).toHaveLength(1);
  });
  it.each([
    ['paused', { runPct: 0 }, 'farmPaused'], ['paused', { limiting: 'paused' }, 'farmPaused'],
    ['paused', { limiting: 'stopped', lines: [stopped('food_1'), stopped('food_2')] }, 'farmPaused'],
    ['refit', { limiting: 'retooling', lines: [refit('food_1')] }, 'farmRefit'], ['full', { limiting: 'storage_full' }, 'farmFull'],
  ] as const)('says %s for %o, and keeps its crew', (state, patch, say) => {
    const plan = read(patch, {}, 0);
    expect(plan).toMatchObject({ active: true, crew: 6, farm: { state, pace: 0 }, notes: [{ say }] });
  });
  it('lacks an ingredient only when nothing at all is made, and names what is short', () => {
    const limiting = 'input:phosphor', none = read({ limiting, lines: [starved('food_1'), starved('food_2')] }, {}, 0);
    expect(none).toMatchObject({ farm: { state: 'missing' }, notes: [{ say: 'farmMissing', goods: ['phosphor', 'sulfur'] }] });
    const some = read({ limiting, lines: [starved('food_1'), line('food_2')] }, {}, 0.4);
    expect(some).toMatchObject({ farm: { state: 'running' }, notes: [] });
    expect(states(some)).toEqual(['missing', 'running']);
    // One word for each good, even when every line lacks it.
    const water = (food: FoodId) => line(food, { limiting: 'input:water', effBatchesPerDay: 0 });
    expect(read({ limiting: 'input:water', lines: [water('food_1'), water('food_2')] }, {}, 0).notes).toEqual([{ say: 'farmMissing', goods: ['water'] }]);
    // An empty container alone is no shortage: the server says what stops a line.
    expect(read({}, { stock: {} }).farm!.lines.every((l) => l.feeds.every((f) => !f.short))).toBe(true);
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, farm: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1)).toMatchObject({ crew: 0, farm: { pace: 0, state: 'closed' } });
    expect(read({}, {}, 7).farm!.pace).toBe(1);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ farm: { damaged: true, state: 'running' }, notes: [{ say: 'farmDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'farmRepair' }]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'control', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'control']);
    expect(desks(read({}, { tech: { maxLevel: { farm: 2 } } }))).not.toContain('level');
    expect(desks(read({ status: 'constructing', upgradeTo: 3 }))).toEqual([]);
    const lines = read().objects.filter((o) => o.kind === 'line');
    expect(lines.map((o) => o.action)).toEqual([{ open: 'desk', desk: 'line', item: 'food_1' }, { open: 'desk', desk: 'line', item: 'food_2' }]);
    expect(lines.map((o) => signText(o, 'en'))).toEqual(['1', '2']);
  });
  it('offers its free places as long as a food can be added', () => {
    const free = (plan: RoomPlan) => plan.objects.filter((o) => o.kind === 'free').map((o) => o.action);
    const add = { open: 'desk', desk: 'add' };
    expect(free(read({ level: 3, lines: [line('food_1')] }))).toEqual([add, add]);
    expect(free(read())).toEqual([]);
    expect(free(read({ level: 3, status: 'constructing', upgradeTo: 3 }))).toEqual([]);
    expect(free(read({ level: 3, condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }))).toEqual([]);
    // The key of the panel does not need a crew.
    expect(free(read({ level: 3, workforce: 0 }))).toHaveLength(1);
  });
  it('builds a new hall for another food or works, never for a reading or a stop', () => {
    const now = contentSignature(read()), same = (plan: RoomPlan) => contentSignature(plan) === now;
    expect(same(read({}, { stock: { carbon: flow(3) }, storageUsedT: 71 }, 0.2))).toBe(true);
    for (const patch of [{ lines: [stopped('food_1'), line('food_2')] }, { lines: [starved('food_1'), line('food_2')] }, { limiting: 'storage_full' }, { runPct: 0 },
      { limiting: 'stopped', lines: [stopped('food_1'), stopped('food_2')] }]) expect(same(read(patch, {}, 0)), JSON.stringify(patch)).toBe(true);
    for (const patch of [{ lines: [line('food_1')] }, { lines: [line('food_1'), line('food_3')] }, { lines: [refit('food_1'), line('food_2')] }, { status: 'constructing', upgradeTo: 3 },
      { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(same(read(patch)), JSON.stringify(patch)).toBe(false);
  });
});

describe('the words of the farm', () => {
  it('counts the lines at work and gives the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe('2 lines at work · 42% of full pace');
    expect(roomLine(read({ lines: [line('food_1'), stopped('food_2')] }), 'fr')).toMatch(/^1 ligne en service · 42\s%\s?du plein rythme$/u);
    expect(roomLine(read({ runPct: 0, effBatchesPerDay: 0 }, {}, 0), 'en')).toBe('0 lines at work · 0% of full pace');
  });
  it('names a line by the number and the food of its row, with its state', () => {
    const [first] = read({ lines: [stopped('food_1'), line('food_2')] }).objects.filter((o) => o.kind === 'line');
    for (const lang of ['en', 'fr'] as const) {
      const words = mealWords[lang].lines, name = objectName(first!, lang);
      expect(name).toContain(words.stopped);
      expect(name.startsWith(words.line(1, ''))).toBe(true);
    }
  });
  it('says each state in one short sentence, in both languages', () => {
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [t.farmWorks, t.farmRefit, t.farmRepair, t.farmDamaged, t.farmPaused, t.farmFull, t.farmMissing('X')];
      expect(new Set(said).size).toBe(said.length);
      for (const s of said) { expect(s.length, s).toBeLessThan(80); expect(s.match(/[.!?]/g), s).toHaveLength(1); }
      for (const words of [t.desks.control, t.inside.farm, t.freeLine]) expect(words.length).toBeGreaterThan(8);
    }
    expect(interiorLabels.fr.farmFull).not.toBe(interiorLabels.en.farmFull);
  });
});

describe('a control of the farm', () => {
  const panelOf = (found: boolean) => {
    const control = { focus: vi.fn(), matches: () => false }, asked: string[] = [], block = { open: false, parentElement: null };
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [control], closest: () => block };
    return { control, asked, block, panel: { querySelector: (s: string) => { asked.push(s); return found ? section : null; } } as unknown as HTMLElement };
  };
  const source = ['FarmLines', 'panel/ProductionBlock'].map((file) => readFileSync(new URL(`../components/${file}.tsx`, import.meta.url), 'utf8')).join('');
  it.each([['line', 'food_2', '[data-use-target="line:food_2"]', "'line:' + line.recipe"], ['add', undefined, '[data-use-target="line-add"]', '"line-add"'], ['control', undefined, '[data-room-desk=pace]', 'data-room-desk="pace"']] as const)('leads %s to a place of the folded panel and unfolds it', (desk, item, place, written) => {
    const { panel, asked, control, block } = panelOf(true);
    expect(showDesk(panel, desk, item)).toBe(true);
    expect(asked[0]).toBe(place);
    expect(source).toContain(written);
    expect(block.open).toBe(true);
    expect(control.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(showDesk(panelOf(false).panel, desk, item)).toBe(false);
  });
});
