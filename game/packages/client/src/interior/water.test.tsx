/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/MANUAL_PLAN.md §10.158 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/MANUAL_PLAN.md §10.158 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { BUILDINGS, FEED_DAYS, RECIPES, type ResourceId } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { contentSignature } from '../scenes/three/sideview/stage';
import { roomPlan, type RoomPlan } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'waterworks', id: 'plant', level: 1, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'water', limiting: 'ok', runPct: 100 } as PlanetBuilding;
const batches = (level: number) => BUILDINGS.waterworks.batchesPerDayByLevel![level - 1]!;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
function read(patch: object = {}, world: object = {}, load = 0.6) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], stock: { hydrogen: flow(20), oxygen: flow(10), water: flow(30), deuterium: flow(4), heavy_water: flow(5), secret: flow(9) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, load });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));

describe('what the water hall reads', () => {
  it.each(['water', 'heavy_water'] as const)('lets the recipe %s choose the vessels, and nothing else of the stock', (recipe) => {
    const plan = read({ recipe }), needs = Object.keys(RECIPES[recipe].inputs) as ResourceId[], made = Object.keys(RECIPES[recipe].outputs);
    expect(plan.water).toMatchObject({ recipe, state: 'running', pace: 0.6, damaged: false });
    expect(plan.water!.feeds.map((f) => f.resource)).toEqual(needs);
    expect(goods(plan)).toEqual([...needs, ...made]);
    for (const o of plan.objects) if (o.kind === 'bulk') expect(o.action).toEqual({ open: 'stock', resource: o.resource });
    expect(plan.objects.every((o) => o.kind === 'bulk' || o.kind === 'desk')).toBe(true);
    expect(new Set(plan.objects.map((o) => o.id)).size).toBe(plan.objects.length);
    expect(plan.notes).toEqual([]);
  });
  it.each([1, 2, 3])('fills a feed with the days of work that it holds at level %i', (level) => {
    const need = RECIPES.water.inputs.hydrogen! * batches(level) * FEED_DAYS;
    const at = (amount: number) => read({ level }, { stock: { hydrogen: flow(amount), oxygen: flow(1e6) } }).water!.feeds;
    expect(at(need / 2)[0]!.share).toBeCloseTo(0.5);
    expect(at(need * 4)[0]!.share).toBe(1);
    expect(at(0)[0]!.share).toBe(0);
    expect(at(0)[1]!.share).toBe(1);
  });
  it('fills the tanks with the room that is left for the product in the colony', () => {
    expect(read().water!.product).toEqual({ resource: 'water', share: 30 / 70 });
    expect(read({}, { storageUsedT: 100 }).water!.product.share).toBe(1);
    expect(read({}, { stock: {} }).water!.product.share).toBe(0);
  });
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['works', { status: 'demolishing' }], ['refit', { status: 'retooling' }],
    ['repair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', { workforce: 0 }], ['unstaffed', { limiting: 'no_team' }], ['paused', { runPct: 0 }], ['paused', { limiting: 'paused' }],
    ['full', { limiting: 'storage_full' }],
  ] as const)('says %s for %o', (state, patch) => {
    const plan = read(patch);
    expect(plan.water!.state).toBe(state);
    expect(plan.notes).toContainEqual({ say: state });
    expect(goods(plan)).toEqual(['hydrogen', 'oxygen', 'water']);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, water: { pace: 0 } });
    else expect(plan.crew).toBe(6);
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, {}, 1).water!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, water: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1)).toMatchObject({ crew: 0, water: { pace: 0, state: 'closed' } });
    expect(read({}, {}, 7).water!.pace).toBe(1);
  });
  it('names the feed that is short, and every one that is empty', () => {
    const one = read({ limiting: 'input:oxygen' });
    expect(one.water!.feeds.map((f) => f.short)).toEqual([false, true]);
    expect(one.notes).toEqual([{ say: 'missing', goods: ['oxygen'] }]);
    expect(read({ limiting: 'input:oxygen' }, { stock: {} }).notes).toEqual([{ say: 'missing', goods: ['hydrogen', 'oxygen'] }]);
    // An empty vessel alone is no shortage: the server says what stops the line.
    expect(read({}, { stock: {} }).water!.feeds.every((f) => !f.short)).toBe(true);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ water: { damaged: true, state: 'running' }, notes: [{ say: 'damaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'repair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'recipe', 'pace', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'recipe', 'pace']);
    expect(desks(read({}, { tech: { maxLevel: { waterworks: 1 } } }))).not.toContain('level');
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) expect(desks(read(patch))).toEqual([]);
    expect(desks(read({ workforce: 0 }))).toContain('shift');
  });
  it('builds a new hall for a new recipe or works, never for a reading or a stop of the line', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { stock: { hydrogen: flow(3), water: flow(44) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'input:oxygen' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'heavy_water' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
  });
});

describe('the words of the water hall', () => {
  it('names the product and the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe('Water · 42% of full pace');
    expect(roomLine(read(), 'fr')).toMatch(/^Eau · 42\s%\s?du plein rythme$/u);
    expect(roomLine(read({ effBatchesPerDay: 0.01 }), 'en')).toBe('Water · less than 1% of full pace');
    expect(roomLine(read({ effBatchesPerDay: 0.01 }), 'fr')).toMatch(/^Eau · moins de 1\u202f%\sdu plein rythme$/u);
    expect(roomLine(read({ effBatchesPerDay: 0 }), 'en')).toBe('Water · 0% of full pace');
    expect(roomLine(read({ recipe: 'heavy_water' }), 'en')).toMatch(/^Heavy water/);
    expect(objectName(read().objects.find((o) => o.id === 'bulk-water')!, 'fr')).toMatch(/Eau.*30/);
  });
  it('has every state and control in both languages', () => {
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [t.works, t.refit, t.repair, t.damaged, t.paused, t.full, t.closed, t.unstaffed, t.missing('X'), t.desks.recipe, t.desks.pace, t.inside.waterworks];
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8)).toBe(true);
      expect(t.missing('X')).toContain('X');
    }
    for (const key of ['works', 'refit', 'repair', 'damaged', 'paused', 'full'] as const) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
});

describe('a control of the hall', () => {
  it.each(['shift', 'recipe', 'pace', 'level'] as const)('leads to the %s control that the panel already holds', (desk) => {
    const control = { focus: vi.fn(), matches: () => false }, asked: string[] = [];
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [control], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk)).toBe(true);
    expect(showDesk({ querySelector: () => null } as unknown as HTMLElement, desk)).toBe(false);
    expect(control.focus).toHaveBeenCalledWith({ preventScroll: true });
    // The panel really marks this control; the crew is marked through its slider.
    const panel = ['panel/ProductionBlock', 'panel/TransformationBlock', 'ServiceShift']
      .map((file) => readFileSync(new URL(`../components/${file}.tsx`, import.meta.url), 'utf8')).join('');
    expect(asked[0]).toContain(`[data-room-desk=${desk}]`);
    expect(panel).toContain(desk === 'shift' ? 'room="shift"' : `data-room-desk="${desk}"`);
  });
});
