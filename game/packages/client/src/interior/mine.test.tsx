/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/MANUAL_PLAN.md §10.181 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/MANUAL_PLAN.md §10.181 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { BUILDINGS, BASIC_RESOURCES, GENERIC_MINE, type ResourceId } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { hasInterior, roomPlan, type Desk, type RoomPlan } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'mine', id: 'pit', level: 1, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'extract:ore', limiting: 'ok', runPct: 100 } as PlanetBuilding;
const separator = { level: 3, recipe: GENERIC_MINE.recipe, workforce: 0, workforceOptimal: 0, workforceU: null,
  effBatchesPerDay: GENERIC_MINE.totalPerDay };
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const bed = (resource: string, remainingT: number, initialT = 1000) => ({ resource, remainingT, initialT, ratePerDay: 0, dryAt: null });
function read(patch: object = {}, world: object = {}, load = 0.6) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], deposits: [bed('ore', 400), bed('gold', 90)], stock: { ore: flow(30), uranium: flow(9) }, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, load });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));
const extracts = BASIC_RESOURCES.map((r) => 'extract:' + r);

describe('what the mine reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('knows every extraction of the game, and gives each the look of its kind', () => {
    expect(extracts).toHaveLength(12);
    const looks = Object.fromEntries(extracts.map((recipe) => [recipe.slice(8), read({ recipe }).mine!.look]));
    expect(Object.keys(looks).sort()).toEqual([...BASIC_RESOURCES].sort());
    expect(looks).toMatchObject({ ore: 'ore', hydrogen: 'hydrogen', oxygen: 'oxygen', deuterium: 'deuterium' });
    expect(Object.values(looks).filter((l) => l === 'dry')).toHaveLength(8);
  });
  it.each(extracts)('shows the product of %s, and no other stock or deposit of the world', (recipe) => {
    const plan = read({ recipe }), made = [recipe.slice(8)];
    expect(goods(plan)).toEqual(made);
    expect(plan.mine!.seams.map((s) => s.resource)).toEqual(made);
    for (const other of ['gold', 'uranium', 'ore']) if (!made.includes(other)) expect(JSON.stringify({ ...plan, climate: 0 })).not.toContain(`"${other}"`);
  });
  it('shrinks the face with the deposit that the panel lists', () => {
    expect(read().mine!.seams).toEqual([{ resource: 'ore', kind: 'deposit', left: 0.4 }]);
    expect(read({}, { deposits: [bed('ore', 0)] }).mine!.seams[0]!.left).toBe(0);
    expect(read({}, { deposits: [bed('ore', 5, 0)] }).mine!.seams[0]!.left).toBe(0);
  });
  it('shows a thin vein without a deposit, and bare rock when nothing comes out for good', () => {
    expect(read({}, { deposits: [] }).mine!.seams).toEqual([{ resource: 'ore', kind: 'trace', left: 1 }]);
    expect(read({ limiting: 'deposit_dry' }, { deposits: [] }, 0).mine).toMatchObject({ state: 'dry', seams: [{ kind: 'none', left: 0 }] });
  });
  it('gives a generic mine twelve equal seams that draw on no deposit', () => {
    const plan = read(separator);
    expect(plan.mine!.look).toBe('generic');
    expect(goods(plan)).toEqual([...BASIC_RESOURCES]);
    expect(plan.mine!.seams.every((s) => s.kind === 'trace' && s.left === 1)).toBe(true);
    // Its panel holds no change of extraction and no higher level.
    expect(desks(plan)).toEqual(['winder']);
    expect(plan).toMatchObject({ active: true, crew: 0, mine: { state: 'running', pace: 0.6 }, notes: [] });
    expect(read({ ...separator, workforce: 175, workforceOptimal: 250, limiting: 'no_team' }, { population: 0 }, 1))
      .toMatchObject({ active: true, crew: 0, mine: { state: 'running', pace: 1 }, notes: [] });
  });
  it.each([
    ['full', { limiting: 'storage_full' }], ['paused', { runPct: 0 }], ['paused', { limiting: 'stopped' }],
    ['closed', { condition: { hp: 0, maxHp: 10 } }], ['closed', { condition: { abandoned: true } }],
    ['works', { status: 'demolishing' }], ['works', { works: { state: 'suspended' } }],
    ['repair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', {}],
  ] as const)('leaves a silent separator dark when %s, without blaming an empty shift', (state, patch) => {
    const plan = read({ ...separator, ...patch, effBatchesPerDay: 0 }, {}, 0);
    expect(plan).toMatchObject({ active: false, crew: 0, mine: { state, pace: 0 } });
    expect(desks(plan)).not.toContain('shift');
    expect(plan.notes).not.toContainEqual({ say: 'unstaffed' });
  });
  it('lets the separator run while damaged and cuts it on a sealed world', () => {
    expect(read({ ...separator, condition: { hp: 1, maxHp: 9 } })).toMatchObject({ active: true, crew: 0, mine: { damaged: true, pace: 0.6 } });
    expect(read(separator, { hibernation: { mode: 'sealed' } })).toMatchObject({ active: false, crew: 0, mine: { state: 'closed', pace: 0 } });
  });
  it('fills the stores with the room that is left in the colony', () => {
    expect(read().mine!.goods).toEqual([{ resource: 'ore', share: 30 / 70 }]);
    expect(read({}, { storageUsedT: 100 }).mine!.goods[0]!.share).toBe(1);
    expect(read({}, { stock: {} }).mine!.goods[0]!.share).toBe(0);
  });
  it.each([
    ['works', 'mineWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'mineWorks', { status: 'demolishing' }], ['refit', 'mineRefit', { status: 'retooling' }],
    ['repair', 'mineRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }], ['unstaffed', 'unstaffed', { limiting: 'no_team' }], ['paused', 'minePaused', { runPct: 0 }],
    ['paused', 'minePaused', { limiting: 'paused' }], ['dry', 'mineDry', { limiting: 'deposit_dry' }], ['full', 'mineFull', { limiting: 'storage_full' }],
  ] as const)('is %s and says %s once for %o', (state, say, patch) => {
    const plan = read(patch, {}, 0);
    expect(plan.mine!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'mineDamaged')).toEqual([{ say }]);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, mine: { pace: 0 } });
    else expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(['paused', 'dry', 'full'].includes(state));
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, {}, 1).mine!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, mine: { pace: 0, state: 'unstaffed' } });
    expect(read({}, { hibernation: { mode: 'sealed' } }, 1).mine).toMatchObject({ pace: 0, state: 'closed' });
    expect(read({}, {}, 7).mine!.pace).toBe(1);
    expect(read().notes).toEqual([]);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ mine: { damaged: true, state: 'running' }, notes: [{ say: 'mineDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'mineRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now, by the name of what is there', () => {
    expect(desks(read())).toEqual(['shift', 'seam', 'winder', 'level']);
    expect(desks(read({ recipe: 'extract:oxygen' }))).toEqual(['shift', 'well', 'flow', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'seam', 'winder']);
    expect(desks(read({}, { tech: { maxLevel: { mine: 1 } } }))).not.toContain('level');
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) expect(desks(read(patch))).toEqual([]);
    expect(desks(read({ workforce: 0 }))).toContain('shift');
    expect(new Set(read().objects.map((o) => o.id)).size).toBe(read().objects.length);
  });
  it('digs again for another recipe or works, never for a reading, a deposit or a stop', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { deposits: [bed('ore', 12)], stock: { ore: flow(44) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'deposit_dry' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'extract:gold' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
    // A vein and a deposit are two pictures.
    expect(contentSignature(read({}, { deposits: [] }))).not.toBe(now);
  });
});

describe('the words of the mine', () => {
  it('names what comes out and the pace under the title', () => {
    expect(roomLine(read(), 'en')).toBe(`${resourceName('en', 'ore')} · 42% of full pace`);
    expect(roomLine(read(), 'fr')).toMatch(new RegExp(`^${resourceName('fr', 'ore')} · 42\\s%\\s?du plein rythme$`, 'u'));
    expect(roomLine(read(separator), 'en')).toBe('12 resources · 100% of full pace');
    expect(roomLine(read(separator), 'fr')).toMatch(/^12 ressources · 100/);
    expect(objectName(read().objects.find((o) => o.id === 'bulk-ore')!, 'fr')).toMatch(/30/);
  });
  it('has every state and control in both languages, one short sentence or two', () => {
    const states = ['mineWorks', 'mineRefit', 'mineRepair', 'mineDamaged', 'minePaused', 'mineFull', 'mineDry'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.desks.seam, t.desks.well, t.desks.winder, t.desks.flow, t.inside.mine];
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
  it('names no resource of its own accord', () => {
    const named = BASIC_RESOURCES.filter((r: ResourceId) => r !== 'ore');
    for (const lang of ['en', 'fr'] as const) for (const [key, text] of Object.entries(interiorLabels[lang])) if (key.startsWith('mine') && typeof text === 'string')
      for (const r of named) expect(text.toLowerCase()).not.toContain(resourceName(lang, r).toLowerCase());
  });
});

describe('a control of the mine', () => {
  it.each([['seam', 'recipe'], ['well', 'recipe'], ['winder', 'pace'], ['flow', 'pace']] as const)('leads from the %s to the %s that the panel already holds', (desk, control) => {
    const key = { focus: vi.fn(), matches: () => false }, asked: string[] = [];
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk as Exclude<Desk, 'store'>)).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(asked[0]).toBe(`[data-room-desk=${control}]`);
    const panel = ['ProductionBlock', 'TransformationBlock'].map((file) => readFileSync(new URL(`../components/panel/${file}.tsx`, import.meta.url), 'utf8')).join('');
    expect(panel).toContain(`data-room-desk="${control}"`);
  });
});
