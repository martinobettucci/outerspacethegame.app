/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/MANUAL_PLAN.md §10.183 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/MANUAL_PLAN.md §10.183 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { ALL_RESOURCE_IDS, BUILDINGS, BURN_FUEL_PER_T, BURN_T_PER_DAY, burnPrice, FEED_DAYS, RECIPES, STAR_FUELS, type ResourceId } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { driveDemand } from '../scenes/three/architecture/buildingDrive';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { hasInterior, roomPlan, type Desk, type RoomPlan } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';

const site = { key: 'smelter', id: 'forge', level: 2, status: 'active', workforce: 100, workforceOptimal: 100, recipe: 'steel_l', limiting: 'ok', runPct: 100 } as PlanetBuilding;
/** Every recipe of the game that a smelter may run. */
const steels = Object.values(RECIPES).filter((r) => (r.buildings as readonly string[]).includes('smelter')).map((r) => r.id as ResourceId & keyof typeof RECIPES);
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const full = { ore: flow(30), carbon: flow(20), uranium: flow(9), steel_l: flow(12), steel_h: flow(4), water: flow(50), hydrogen: flow(3), gold: flow(8) };
function read(patch: object = {}, world: object = {}, load = 0.6) {
  const building = { ...site, effBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]! * 0.427, ...patch } as PlanetBuilding;
  const planet = { buildings: [building], stock: full, storageUsedT: 60, storageCapT: 100, ...world } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, load });
}
const order = (good: ResourceId, fuel: ResourceId, patch: object = {}) => ({ id: 'o', kind: 'burn', subject: { name: good, hostId: 'forge', store: 'world' }, price: burnPrice(good, fuel, 40), state: 'running', waitingFor: [], ...patch });
/** A smelter that burns: its recipe makes nothing meanwhile. */
const burning = (good: ResourceId = 'water', fuel: ResourceId = 'hydrogen', patch: object = {}, world: object = {}, load = 0.6, site: object = {}) =>
  read({ burn: { pace: load }, effBatchesPerDay: null, ...site }, { orders: [order(good, fuel, patch)], ...world }, load);
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const goods = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'bulk' ? o.resource : []));

describe('what the smelter reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing', upgradeTo: 3 })).toBe(true);
  });
  it('knows every steel of the game', () => expect(steels).toEqual(['steel_l', 'steel_h']));
  it.each(steels)('shows what goes into %s and what comes out, and no other stock', (recipe) => {
    const plan = read({ recipe }), inputs = Object.keys(RECIPES[recipe].inputs);
    expect(plan.smelter).toMatchObject({ job: recipe, state: 'running', damaged: false, pace: 0.6, product: { resource: recipe } });
    expect(plan.smelter!.feeds.map((f) => f.resource)).toEqual(inputs);
    expect(goods(plan)).toEqual([...inputs, recipe]);
    expect(JSON.stringify(plan)).not.toContain('gold');
  });
  it('fills each glass with the days of stock at full pace, and the racks with the free store', () => {
    const { feeds, product } = read().smelter!, day = BUILDINGS.smelter.batchesPerDayByLevel![1]!;
    expect(feeds.map((f) => f.share)).toEqual([Math.min(1, 30 / (2 * day * FEED_DAYS)), Math.min(1, 20 / (day * FEED_DAYS))]);
    expect(product).toEqual({ resource: 'steel_l', share: 12 / 52 });
    expect(read({}, { storageUsedT: 100 }).smelter!.product!.share).toBe(1);
    expect(read({}, { stock: {} }).smelter).toMatchObject({ feeds: [{ share: 0 }, { share: 0 }], product: { share: 0 } });
  });
  it.each([
    ['works', { say: 'smelterWorks' }, { status: 'constructing', upgradeTo: 3 }], ['works', { say: 'smelterWorks' }, { status: 'demolishing' }], ['refit', { say: 'smelterRefit' }, { status: 'retooling' }],
    ['repair', { say: 'smelterRepair' }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', { say: 'closed' }, { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', { say: 'unstaffed' }, { workforce: 0 }], ['paused', { say: 'smelterPaused' }, { runPct: 0 }], ['paused', { say: 'smelterPaused' }, { limiting: 'paused' }],
    ['missing', { say: 'smelterMissing', goods: ['carbon'] }, { limiting: 'input:carbon' }], ['full', { say: 'smelterFull' }, { limiting: 'storage_full' }],
  ] as const)('is %s and says it once', (state, note, patch) => {
    const plan = read(patch, {}, 0);
    expect(plan.smelter!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'smelterDamaged')).toEqual([note]);
    if (['works', 'refit', 'repair', 'closed', 'unstaffed'].includes(state)) expect(plan).toMatchObject({ active: false, crew: 0, smelter: { pace: 0 } });
    else expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(['paused', 'missing', 'full'].includes(state));
  });
  it('names every empty vessel, and marks only them', () => {
    const plan = read({ limiting: 'input:ore' }, { stock: { ...full, carbon: flow(0) } }, 0);
    expect(plan.smelter!.feeds.map((f) => f.short)).toEqual([true, true]);
    expect(plan.notes).toEqual([{ say: 'smelterMissing', goods: ['ore', 'carbon'] }]);
    expect(read({ limiting: 'input:ore' }, {}, 0).smelter!.feeds.map((f) => f.short)).toEqual([true, false]);
    expect(read().smelter!.feeds.some((f) => f.short)).toBe(false);
  });
  it('stands still without hands, and tells damage next to the state', () => {
    expect(read({ workforce: 0 }, {}, 1).smelter!.pace).toBe(0);
    expect(read({}, { population: 0 }, 1)).toMatchObject({ crew: 0, smelter: { pace: 0, state: 'unstaffed' } });
    expect(read({}, {}, 7).smelter!.pace).toBe(1);
    expect(read({ condition: { hp: 5, maxHp: 9 } })).toMatchObject({ smelter: { damaged: true, state: 'running' }, notes: [{ say: 'smelterDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'smelterRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'furnace', 'control', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift', 'furnace', 'control']);
    for (const patch of [{ status: 'retooling' }, { status: 'constructing', upgradeTo: 3 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }]) expect(desks(read(patch))).toEqual([]);
    expect(desks(burning())).toEqual(['shift', 'furnace', 'burner', 'control', 'level']);
  });
  it('builds again for another job or works, never for a reading or a stop', () => {
    const now = contentSignature(read());
    expect(contentSignature(read({}, { stock: { ...full, ore: flow(1), steel_l: flow(33) }, storageUsedT: 71 }, 0.2))).toBe(now);
    for (const patch of [{ limiting: 'input:carbon' }, { limiting: 'storage_full' }, { runPct: 0 }]) expect(contentSignature(read(patch, {}, 0)), JSON.stringify(patch)).toBe(now);
    for (const patch of [{ recipe: 'steel_h' }, { status: 'retooling' }, { condition: { hp: 5, maxHp: 9 } }, { workforce: 0 }, { level: 3 }]) expect(contentSignature(read(patch)), JSON.stringify(patch)).not.toBe(now);
    const burn = contentSignature(burning());
    expect(burn).not.toBe(now);
    expect(contentSignature(burning('water', 'hydrogen', { state: 'waiting', waitingFor: ['hydrogen'] }, {}, 0))).toBe(burn);
    expect(contentSignature(burning('gold'))).not.toBe(burn);
  });
});

describe('a smelter that burns a stock', () => {
  it('shows what burns and its star fuel, for every resource, and no steel', () => {
    for (const good of ALL_RESOURCE_IDS) for (const fuel of STAR_FUELS.filter((f) => f !== good)) {
      const plan = burning(good, fuel);
      expect(plan.smelter).toMatchObject({ job: 'burn', product: null, state: 'running' });
      expect(goods(plan)).toEqual([good, fuel]);
    }
  });
  it('does not mix up the good and the fuel when the price lists the fuel first', () => {
    expect(goods(burning('hydrogen', 'deuterium', { price: { deuterium: 4, hydrogen: 40 } }))).toEqual(['hydrogen', 'deuterium']);
  });
  it('measures its glasses at the full rate of a burning', () => {
    const { feeds } = burning().smelter!, day = BURN_T_PER_DAY[1] * FEED_DAYS;
    expect(feeds[0]!.share).toBe(Math.min(1, 50 / day));
    expect(feeds[1]!.share).toBeCloseTo(Math.min(1, 3 / (day * BURN_FUEL_PER_T)));
  });
  it('waits for its goods, and never for the rate or the store of the steel', () => {
    const waits = burning('water', 'hydrogen', { state: 'waiting', waitingFor: ['hydrogen'] }, {}, 0);
    expect(waits.smelter!.state).toBe('missing');
    expect(waits.notes).toEqual([{ say: 'smelterBurnMissing', goods: ['hydrogen'] }]);
    for (const site of [{ runPct: 0 }, { limiting: 'storage_full' }, { limiting: 'input:ore' }]) expect(burning('water', 'hydrogen', {}, {}, 0.6, site)).toMatchObject({ smelter: { state: 'running' }, notes: [] });
    expect(burning('water', 'hydrogen', { state: 'held' }, {}, 0)).toMatchObject({ smelter: { state: 'paused' }, notes: [{ say: 'smelterHeld' }] });
    expect(burning('water', 'hydrogen', {}, {}, 0, { workforce: 0 }).notes).toEqual([{ say: 'unstaffed' }]);
  });
  it('is a burning with no name until its order is in the list, and never the order of a neighbour', () => {
    const lone = read({ burn: { pace: 0.5 } }, { orders: [order('gold', 'hydrogen', { subject: { name: 'gold', hostId: 'other', store: 'world' } })] });
    expect(lone.smelter).toMatchObject({ job: 'burn', feeds: [], product: null });
    expect(goods(lone)).toEqual([]);
    expect(roomLine(lone, 'en')).toBe('Burning · 50% of full pace');
  });
  it('runs at the pace that the surface shows', () => {
    const b = { ...site, burn: { pace: 0.25 } } as PlanetBuilding;
    expect(burning('water', 'hydrogen', {}, {}, driveDemand(b, 1)!).smelter!.pace).toBe(0.5);
  });
});

describe('the words of the smelter', () => {
  it('names the steel or the burning, and the pace, under the title', () => {
    expect(roomLine(read(), 'en')).toBe(`${resourceName('en', 'steel_l')} · 42% of full pace`);
    expect(roomLine(read({ recipe: 'steel_h' }), 'fr')).toMatch(new RegExp(`^${resourceName('fr', 'steel_h')} · 42\\s%\\s?du plein rythme$`, 'u'));
    expect(roomLine(burning(), 'en')).toBe(`Burning ${resourceName('en', 'water')} · 60% of full pace`);
    expect(roomLine(burning(), 'fr')).toContain(resourceName('fr', 'water'));
    expect(objectName(read().objects.find((o) => o.id === 'bulk-ore')!, 'fr')).toMatch(/30/);
  });
  it('has every state and control in both languages, one short sentence', () => {
    const states = ['smelterWorks', 'smelterRefit', 'smelterRepair', 'smelterDamaged', 'smelterPaused', 'smelterFull', 'smelterHeld'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.smelterMissing('x'), t.smelterBurnMissing('x'), t.desks.furnace, t.desks.burner, t.inside.smelter];
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90 && s.split('. ').length === 1)).toBe(true);
      for (const [key, text] of Object.entries(t)) if (key.startsWith('smelter') && typeof text === 'string')
        for (const r of ALL_RESOURCE_IDS) expect(` ${text.toLowerCase().replace(/[^\p{L}]+/gu, ' ')} `).not.toContain(` ${resourceName(lang, r).toLowerCase()} `);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
});

describe('a control of the smelter', () => {
  it.each([['furnace', '[data-room-desk=recipe]', 'TransformationBlock', 'data-room-desk="recipe"'], ['control', '[data-room-desk=pace]', 'ProductionBlock', 'data-room-desk="pace"']] as const)('leads from the %s to %s, which the panel already holds', (desk, control, file, text) => {
    const key = { focus: vi.fn(), matches: () => false }, asked: string[] = [];
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk as Exclude<Desk, 'store'>)).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(asked[0]).toBe(control);
    expect(readFileSync(new URL(`../components/panel/${file}.tsx`, import.meta.url), 'utf8')).toContain(text);
  });
  it('leads from the burner to the order that burns, by the mark that the order carries', () => {
    const asked: string[] = [];
    showDesk({ querySelector: (s: string) => { asked.push(s); return null; } } as unknown as HTMLElement, 'burner');
    expect(asked[0]).toBe('.burn-account');
    expect(readFileSync(new URL('../burn/BurnAccount.tsx', import.meta.url), 'utf8')).toContain('burn-account');
  });
});
