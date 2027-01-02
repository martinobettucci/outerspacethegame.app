/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/MANUAL_PLAN.md §10.201 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/MANUAL_PLAN.md §10.201 */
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
import { LAB_RECIPES } from './lab';
import { hasInterior, roomPlan, type Desk, type RoomPlan, type RoomState } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'lab', id: 'lab', level: 1, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'med_1', limiting: 'ok', runPct: 100 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const ticket = (itemKey: string, more: object = {}) => ({ id: itemKey, itemKey, hostId: 'lab', completesAt: null, order: { status: 'running' }, ...more });
function read(patch: object = {}, world: object = {}, load = 0.6, tickets: object[] = [], more: Partial<RoomState> = {}) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], stock: { water: flow(1e4), lithium: flow(50), sulfur: flow(9), med_1: flow(30) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: { items: [], capacity: 50, fabricating: tickets } as unknown as RoomState['gear'], vehicles: null, load, ...more });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));
const bench = (plan: RoomPlan) => plan.objects.find((o) => o.kind === 'bench');

describe('what the lab reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('knows every recipe of the building: water, one ingredient, one medicine', () => {
    expect([...LAB_RECIPES].sort()).toEqual(Object.values(RECIPES).filter((r) => r.buildings.includes('lab')).map((r) => r.id).sort());
    expect(LAB_RECIPES).toHaveLength(3);
    for (const recipe of LAB_RECIPES) {
      const { feeds, product } = read({ recipe }).lab!;
      expect(feeds[0]!.resource).toBe('water');
      expect(feeds.map((f) => f.resource).sort()).toEqual(Object.keys(RECIPES[recipe].inputs).sort());
      expect([product.resource]).toEqual(Object.keys(RECIPES[recipe].outputs));
    }
    expect(read({ recipe: 'food_3' }).lab!.recipe).toBe('med_1');
  });
  it.each([['med_1', 'lithium'], ['med_2', 'sulfur'], ['med_3', 'phosphor']] as const)('shows the goods of %s, and no other ingredient of the world', (recipe, own) => {
    const plan = read({ recipe });
    expect(goods(plan)).toEqual(['water', own, recipe]);
    for (const other of ['lithium', 'sulfur', 'phosphor']) if (own !== other) expect(JSON.stringify(plan)).not.toContain(other);
  });
  it('fills each store against days of work and the room that is left', () => {
    const per = BUILDINGS.lab.batchesPerDayByLevel![0]!, { feeds, product } = read().lab!;
    expect(feeds[1]).toEqual({ resource: 'lithium', share: 50 / (per * FEED_DAYS), short: false });
    expect(feeds[0]!.share).toBe(1);
    expect(product).toEqual({ resource: 'med_1', share: 30 / 70 });
    expect(read({}, { storageUsedT: 100 }).lab!.product.share).toBe(1);
    expect(read({}, { stock: {} }, 0).lab!.product.share).toBe(0);
  });
  it.each([
    ['works', 'labWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'labWorks', { status: 'demolishing' }], ['refit', 'labRefit', { status: 'retooling' }],
    ['repair', 'labRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }], ['unstaffed', 'unstaffed', { limiting: 'no_team' }], ['paused', 'labPaused', { runPct: 0 }],
    ['paused', 'labPaused', { limiting: 'paused' }], ['full', 'labFull', { limiting: 'storage_full' }],
  ] as const)('is %s and says %s once for %o', (state, say, patch) => {
    const plan = read(patch, {}, 0);
    expect(plan.lab!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'labDamaged')).toEqual([{ say }]);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, lab: { pace: 0 } });
    else expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(['paused', 'full'].includes(state));
  });
  it('stands under the sky that its owner sees, by day until it is read, and an hour or a shower builds nothing again', () => {
    expect(read().lab!.outside).toEqual({ daylight: 1, fall: null });
    const storm = { daylight: 0.1, fall: { kind: 'rain', strength: 1 } } as const, wet = read({}, {}, 0.6, [], { outside: storm });
    expect(wet.lab!.outside).toEqual(storm);
    expect(contentSignature(wet)).toBe(contentSignature(read()));
    expect(read({ workforce: 0 }, {}, 0, [], { outside: storm }).lab!.outside).toEqual(storm);
  });
  it('names what is missing, and turns on what still arrives', () => {
    const none = read({ limiting: 'input:lithium' }, { stock: { water: flow(50) } }, 0);
    expect(none.lab).toMatchObject({ state: 'missing', pace: 0, feeds: [{ short: false }, { short: true }] });
    expect(none.notes).toEqual([{ say: 'labMissing', goods: ['lithium'] }]);
    expect(standsBy(none)).toBe(true);
    const slow = read({ limiting: 'input:water' }, {}, 0.2);
    expect(slow.lab).toMatchObject({ state: 'missing', pace: 0.2, feeds: [{ short: true }, { short: false }] });
    expect(standsBy(slow)).toBe(false);
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, {}, 1).lab!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, lab: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1).lab).toMatchObject({ pace: 0, state: 'closed' });
    expect(read({}, {}, 7).lab!.pace).toBe(1);
    expect(read().notes).toEqual([]);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ lab: { damaged: true, state: 'running' }, notes: [{ say: 'labDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'labRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'reactor', 'control', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'reactor', 'control']);
    expect(desks(read({}, { tech: { maxLevel: { lab: 1 } } }))).not.toContain('level');
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) { expect(desks(read(patch))).toEqual([]); expect(bench(read(patch))).toBeUndefined(); }
    expect(desks(read({ workforce: 0 }))).toContain('shift');
    expect(new Set(read().objects.map((o) => o.id)).size).toBe(read().objects.length);
  });
  it('refits for another recipe or works, never for a reading, a missing good or a stop', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { stock: { water: flow(4), lithium: flow(8), med_1: flow(44) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'input:lithium' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'med_3' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
    expect(contentSignature(read({}, {}, 0.6, [ticket('med_synth')]))).not.toBe(now);
  });
});

describe('the bench of the lab', () => {
  const made = madeHere(site).map((d) => d.key);
  it('knows every article that this building makes', () => {
    expect([...made].sort()).toEqual(['apothecary_still', 'cryo_larder', 'cryo_stasis_pod', 'med_synth'].flatMap((k) => [k, k + '_enhanced']).sort());
    // Nothing of the game is mounted on a building: the room has no accessory of its own to show.
    expect(made.every((key) => GEAR[key]!.kind === 'accessory')).toBe(true);
  });
  it('is empty without an order, and tells which one it works on', () => {
    expect(read().lab!.bench).toBeNull();
    expect(bench(read())).toMatchObject({ item: null, making: false, action: { open: 'desk', desk: 'bench' } });
    for (const key of made) {
      const plan = read({}, {}, 0.6, [ticket(key)]);
      expect(plan.lab!.bench).toEqual({ item: key, making: true, done: 0 });
      for (const lang of ['en', 'fr'] as const) expect(objectName(bench(plan)!, lang)).toContain(titleTerm(lang, key));
      expect(bench(plan)).toMatchObject({ action: { desk: 'bench', item: key } });
    }
    expect(objectName(bench(read())!, 'en')).toBe('Accessory bench · nothing ordered');
  });
  it('reads its own orders only, the one at work first', () => {
    expect(read({}, {}, 0.6, [ticket('med_synth', { hostId: 'elsewhere' })]).lab!.bench).toBeNull();
    expect(read({}, {}, 0.6, [ticket('med_synth', { waitingForStorage: true })]).lab!.bench).toBeNull();
    expect(read({}, {}, 0.6, [ticket('med_synth', { order: { status: 'queued' } }), ticket('cryo_larder')]).lab!.bench).toEqual({ item: 'cryo_larder', making: true, done: 0 });
    // Paid before the machining plan: it has its date, and no step to wait for.
    expect(read({}, {}, 0.6, [ticket('med_synth', { completesAt: '2030-01-01', order: null })]).lab!.bench).toEqual({ item: 'med_synth', making: true, done: 0 });
  });
  it('says how much of the work is done, and moves no wall for it', () => {
    const at = (stepsDone: number) => read({}, {}, 0.6, [ticket('med_synth', { order: { status: 'running', stepsDone, stepsTotal: 400 } })]);
    expect([0, 100, 400, 900].map((n) => at(n).lab!.bench!.done)).toEqual([0, 0.25, 1, 1]);
    expect(contentSignature(at(300))).toBe(contentSignature(at(100)));
  });
  it.each(['queued', 'starved', 'no_line', 'suspended'])('stands still over an order that is %s', (status) => {
    expect(read({}, {}, 0.6, [ticket('med_synth', { order: { status } })]).lab!.bench).toEqual({ item: 'med_synth', making: false, done: 0 });
  });
  it('goes on while the line stands, and stops with nobody there', () => {
    expect(read({ runPct: 0 }, {}, 0, [ticket('med_synth')]).lab).toMatchObject({ pace: 0, bench: { making: true } });
    expect(read({ workforce: 0 }, {}, 0, [ticket('med_synth')]).lab!.bench).toEqual({ item: 'med_synth', making: false, done: 0 });
  });
});

describe('the words of the lab', () => {
  it('names the product and the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe(`${resourceName('en', 'med_1')} · 42% of full pace`);
    expect(roomLine(read({ effBatchesPerDay: 0.01 }), 'en')).toContain('less than 1%');
    expect(roomLine(read(), 'fr')).toMatch(new RegExp(`^${resourceName('fr', 'med_1')} · 42\\s%\\s?du plein rythme$`, 'u'));
    expect(objectName(read().objects.find((o) => o.id === 'bulk-lithium')!, 'fr')).toMatch(/50/);
  });
  it('has every state and control in both languages, one short sentence or two', () => {
    const states = ['labWorks', 'labRefit', 'labRepair', 'labDamaged', 'labPaused', 'labFull'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.labMissing('x'), t.desks.reactor, t.desks.bench, t.inside.lab, t.bench(null)];
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
  it('names no ingredient of its own accord', () => {
    for (const lang of ['en', 'fr'] as const) for (const [key, text] of Object.entries(interiorLabels[lang])) if (key.startsWith('lab') && typeof text === 'string')
      for (const r of ['lithium', 'sulfur', 'phosphor'] as ResourceId[]) expect(text.toLowerCase()).not.toContain(resourceName(lang, r).toLowerCase());
  });
});

describe('a control of the lab', () => {
  it.each([['reactor', undefined, '[data-room-desk=recipe]'], ['control', undefined, '[data-room-desk=pace]'], ['bench', 'med_synth', '[data-use-target="make:med_synth"]'], ['bench', undefined, '[data-use-target^="make:"]']] as const)('leads from the %s (%s) to what the panel already holds', (desk, item, selector) => {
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
