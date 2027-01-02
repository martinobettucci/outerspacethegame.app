/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/MANUAL_PLAN.md §10.185 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/MANUAL_PLAN.md §10.185 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { BUILDINGS, CLIMATE_CRYSTAL, CRYSTAL_RESOURCES } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { hasInterior, roomPlan, type Desk, type RoomPlan } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'crystal_extractor', id: 'gem', level: 1, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'extract:crystal_hot', limiting: 'ok', runPct: 100 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const bed = (resource: string, remainingT: number, initialT = 1000) => ({ resource, remainingT, initialT, ratePerDay: 0, dryAt: null });
function read(patch: object = {}, world: object = {}, load = 0.6, outside?: NonNullable<RoomPlan['crystal']>['outside']) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { climate: 'hot', buildings: [building], deposits: [bed('crystal_hot', 400), bed('gold', 90)], stock: { crystal_hot: flow(30), uranium: flow(9) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, load, outside });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));

describe('what the crystal extractor reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it.each(Object.entries(CLIMATE_CRYSTAL))('on a %s world draws %s, and shows no other crystal, stock or deposit', (climate, resource) => {
    const plan = read({ recipe: 'extract:' + resource }, { climate, deposits: [bed(resource!, 250), bed('gold', 90)] });
    expect(plan.crystal).toMatchObject({ resource, left: 0.25 });
    expect(goods(plan)).toEqual([resource]);
    // The server refuses another recipe here. A building without one reads as the crystal of its world.
    expect(read({ recipe: null }, { climate }).crystal!.resource).toBe(resource);
    const said = JSON.stringify({ ...plan, climate: 0 });
    for (const other of ['gold', 'uranium', ...CRYSTAL_RESOURCES.filter((r) => r !== resource)]) expect(said).not.toContain(`"${other}"`);
  });
  it('knows every crystal of the game', () => {
    expect(new Set(Object.values(CLIMATE_CRYSTAL))).toEqual(new Set(CRYSTAL_RESOURCES));
  });
  it('lowers the spires with the deposit that the panel lists, down to nothing', () => {
    expect(read().crystal!.left).toBe(0.4);
    for (const deposits of [[bed('crystal_hot', 0)], [bed('crystal_hot', 5, 0)], [bed('crystal_hot', -2)], []]) expect(read({}, { deposits }).crystal!.left).toBe(0);
    expect(read({}, { deposits: [bed('crystal_hot', 2000)] }).crystal!.left).toBe(1);
  });
  it('fills the stores with the room that is left in the colony', () => {
    expect(read().crystal!.share).toBe(30 / 70);
    expect(read({}, { storageUsedT: 100 }).crystal!.share).toBe(1);
    expect(read({}, { stock: {} }).crystal!.share).toBe(0);
  });
  it.each([
    ['works', 'crystalWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'crystalWorks', { status: 'demolishing' }], ['refit', 'crystalRefit', { status: 'retooling' }],
    ['repair', 'crystalRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }], ['unstaffed', 'unstaffed', { limiting: 'no_team' }], ['paused', 'crystalPaused', { runPct: 0 }],
    ['paused', 'crystalPaused', { limiting: 'paused' }], ['dry', 'crystalDry', { limiting: 'deposit_dry' }], ['full', 'crystalFull', { limiting: 'storage_full' }],
  ] as const)('is %s and says %s once for %o', (state, say, patch) => {
    const plan = read(patch, {}, 0);
    expect(plan.crystal!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'crystalDamaged')).toEqual([{ say }]);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, crystal: { pace: 0 } });
    else expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(['paused', 'dry', 'full'].includes(state));
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, {}, 1).crystal!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, crystal: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1).crystal).toMatchObject({ pace: 0, state: 'closed' });
    expect(read({}, {}, 7).crystal!.pace).toBe(1);
    expect(read().notes).toEqual([]);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ crystal: { damaged: true, state: 'running' }, notes: [{ say: 'crystalDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'crystalRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'spires', 'beams', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'spires', 'beams']);
    expect(desks(read({}, { tech: { maxLevel: { crystal_extractor: 1 } } }))).not.toContain('level');
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) expect(desks(read(patch))).toEqual([]);
    expect(desks(read({ workforce: 0 }))).toContain('shift');
    expect(new Set(read().objects.map((o) => o.id)).size).toBe(read().objects.length);
  });
  it('has the light of the hour and what falls, whoever serves, and is not built again for them', () => {
    const storm = { daylight: 0.1, fall: { kind: 'rain', strength: 1 } } as const, wet = (patch: object = {}) => read(patch, {}, 0.6, storm);
    expect(read().crystal!.outside).toEqual({ daylight: 1, fall: null });
    expect(wet().crystal!.outside).toEqual(storm); expect(wet({ workforce: 0 }).crystal!.outside).toEqual(storm);
    expect(contentSignature(wet())).toBe(contentSignature(read()));
  });
  it('is built again for works, damage or a crew, never for a reading, a deposit or a stop', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { deposits: [bed('crystal_hot', 12)], stock: { crystal_hot: flow(44) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'deposit_dry' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'extract:crystal_cold' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
  });
});

describe('the words of the crystal extractor', () => {
  it('names what comes out and the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe(`${resourceName('en', 'crystal_hot')} · 42% of full pace`);
    expect(roomLine(read(), 'fr')).toMatch(new RegExp(`^${resourceName('fr', 'crystal_hot')} · 42\\s%\\s?du plein rythme$`, 'u'));
    expect(roomLine(read({ effBatchesPerDay: 0.01 }), 'en')).toContain('less than 1%');
    expect(objectName(read().objects.find((o) => o.id === 'bulk-crystal_hot')!, 'fr')).toMatch(/30/);
  });
  it('has every state and control in both languages, one short sentence', () => {
    const states = ['crystalWorks', 'crystalRefit', 'crystalRepair', 'crystalDamaged', 'crystalPaused', 'crystalFull', 'crystalDry'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.desks.spires, t.desks.beams, t.inside.crystal_extractor];
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
      for (const key of states) expect(t[key].match(/\./g), key).toHaveLength(1);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
  it('names no crystal of its own accord, and promises none after an empty deposit', () => {
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], all = [...Object.entries(t).flatMap(([k, v]) => (k.startsWith('crystal') && typeof v === 'string' ? [v] : [])), t.desks.spires, t.desks.beams, t.inside.crystal_extractor];
      expect(all.length).toBeGreaterThan(9);
      for (const r of CRYSTAL_RESOURCES) for (const text of all) expect(text.toLowerCase()).not.toContain(resourceName(lang, r).toLowerCase());
      expect(t.crystalDry).not.toMatch(/something else|another|other|autre/i);
    }
  });
});

describe('a control of the crystal extractor', () => {
  it.each([['spires', 'recipe'], ['beams', 'pace']] as const)('leads from the %s to the %s that the panel already holds', (desk, control) => {
    const key = { focus: vi.fn(), matches: () => false }, asked: string[] = [];
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk as Exclude<Desk, 'store'>)).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(asked[0]).toBe(`[data-room-desk=${control}]`);
    const panel = ['ProductionBlock', 'TransformationBlock'].map((file) => readFileSync(new URL(`../components/panel/${file}.tsx`, import.meta.url), 'utf8')).join('');
    expect(panel).toContain(`data-room-desk="${control}"`);
  });
});
