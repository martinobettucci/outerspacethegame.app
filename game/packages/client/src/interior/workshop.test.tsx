/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/MANUAL_PLAN.md §10.189 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/MANUAL_PLAN.md §10.189 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
import { readFileSync } from 'node:fs';
import { CHASSIS_COST, FEED_DAYS, GEAR, WORKSHOP_CHASSIS_PER_DAY, type ResourceId } from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { madeHere } from '../components/panel/GearBlock';
import { titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { workshopJob } from '../scenes/three/architecture/workshopJob';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { hasInterior, roomPlan, type Desk, type RoomPlan, type RoomState } from './roomPlan';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';
import { benchCount, couchCount } from './workshop';

const site = { key: 'workshop', id: 'shop', level: 1, status: 'active', workforce: 28, workforceOptimal: 28 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const people = (actives: number, seniors = 0) => ({ children: 0, actives, seniors });
interface Shop { capacity?: number; order?: number; overhauls?: number; hold?: string | null; recycle?: { order: number; today: { worn: number; inService: number }; posts: number } }
const article = (name: string, status = 'running', more: object = {}) => ({ id: 'w-' + name, kind: 'item', hostId: 'shop', name, status, ...more });
function read(patch: object = {}, shop: Shop = {}, world: object = {}, load = 0.6, worn = 0) {
  const building = { ...site, ...patch } as PlanetBuilding;
  const planet = {
    buildings: [building], stock: { steel_l: flow(1.2), silicon: flow(1e4), fuel_cells: flow(0.5) },
    peoples: {
      counts: { human: people(300), forged: people(300, worn), vess: people(200) }, forged: { awake: 300 },
      workshop: { capacity: WORKSHOP_CHASSIS_PER_DAY[(building.level ?? 1) - 1], order: 0, overhauls: 0, hold: null, recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 }, ...shop },
    }, ...world,
  } as unknown as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: null, vehicles: null, load } as RoomState);
}
const apart = (worn: number, inService = 0) => ({ order: 9, today: { worn, inService }, posts: 0 });
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const jobs = (plan: RoomPlan) => plan.workshop!.couches.map((c) => c.job);
const at = (plan: RoomPlan, id: string) => plan.objects.find((o) => o.id === id)!;

describe('what the workshop reads', () => {
  it('has an inside, from its first works on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('gains a couch at each level, and its benches with the first articles', () => {
    expect([1, 2, 3].map(couchCount)).toEqual([1, 2, 3]);
    const made = madeHere(site), least = (d: (typeof made)[number]) => d.fabricatorMinLevel ?? 1;
    for (const level of [1, 2, 3]) expect(benchCount(level) > 0, String(level)).toBe(made.some((d) => least(d) <= level));
    expect(made).toHaveLength(20);
    // A plan of a building is printed at the spaceport: the server refuses it here.
    expect(Object.values(GEAR).filter((d) => d.design && d.fabricator === 'workshop')).toEqual([]);
    expect(JSON.stringify(read({ level: 3 }).objects)).not.toContain('press');
  });
  it('gives each job of the day its couch, in the order of the day', () => {
    expect(jobs(read({ level: 3 }, { order: 5, overhauls: 2, recycle: apart(1, 1) }))).toEqual(['apart', 'overhaul', 'build']);
    expect(jobs(read({}, { order: 5 }))).toEqual(['build']);
    expect(jobs(read({}))).toEqual([null]);
  });
  it('keeps the largest jobs under way when couches are lacking', () => {
    expect(jobs(read({ level: 2 }, { order: 5, overhauls: 2, recycle: apart(1) }))).toEqual(['overhaul', 'build']);
    // A few worn Forged a day do not hide the order that fills the day.
    expect(jobs(read({}, { order: 40, overhauls: 0.4 }))).toEqual(['build']);
    expect(jobs(read({}, { order: 40, overhauls: 3 }))).toEqual(['overhaul']);
    // A job at work comes before a larger one that waits.
    expect(jobs(read({}, { order: 40, overhauls: 0.4, hold: 'room' }))).toEqual(['overhaul']);
  });
  it('gives the couches left over to the job with the most to do', () => {
    expect(jobs(read({ level: 3 }, { order: 50, overhauls: 2 }))).toEqual(['overhaul', 'build', 'build']);
    expect(jobs(read({ level: 3 }, { order: 1, overhauls: 15 }))).toEqual(['overhaul', 'overhaul', 'build']);
    expect(jobs(read({ level: 2 }, { order: 3 }))).toEqual(['build', 'build']);
    // The whole day is taken: the new ones wait for tomorrow.
    expect(jobs(read({ level: 2 }, { order: 30, overhauls: 10 }))).toEqual(['overhaul', 'overhaul']);
  });
  it('puts the articles of this building on their benches, each one keeping its own', () => {
    const machining = [article('repair_cassette', 'queued'), article('ram_scoop', 'running', { hostId: 'elsewhere' }), article('cargo', 'running', { kind: 'ship' }), article('harvest_rig')];
    expect(read({ level: 2 }, {}, { machining }).workshop).toMatchObject({ benches: [{ item: 'repair_cassette', going: false }, { item: 'harvest_rig', going: true }], more: 0 });
    expect(read({ level: 3 }, {}, { machining }).workshop!.benches[2]).toEqual({ item: null, going: false });
    // With more articles than benches, the ones at work are shown first.
    expect(read({ level: 2 }, {}, { machining: [...machining, article('claim_rig')] }).workshop).toMatchObject({ benches: [{ item: 'harvest_rig' }, { item: 'claim_rig' }], more: 1 });
    // A suspended article does not change bench in front of the player.
    const two = (first: string) => read({ level: 2 }, {}, { machining: [article('harvest_rig', first), article('fab_bay')] });
    expect(two('suspended').workshop!.benches).toEqual([{ item: 'harvest_rig', going: false }, { item: 'fab_bay', going: true }]);
    expect(contentSignature(two('suspended'))).toBe(contentSignature(two('running')));
    const many = ['electrolyzer', 'vivarium', 'fab_bay', 'claim_rig'].map((k) => article(k));
    expect(read({ level: 2 }, {}, { machining: many }).workshop!.more).toBe(2);
    expect(objectName(at(read({ level: 2 }, {}, { machining: many }), 'bench-2'), 'en')).toContain('2 more');
    expect(objectName(at(read({ level: 2 }, {}, { machining: many }), 'bench-1'), 'en')).not.toContain('more');
    expect(read({}).workshop!.benches).toEqual([]);
  });
  it('fills each stock against days of work at the full rate of the level', () => {
    for (const level of [1, 2, 3]) {
      const { feeds } = read({ level }).workshop!, day = WORKSHOP_CHASSIS_PER_DAY[level - 1]! * FEED_DAYS;
      expect(feeds.map((f) => f.resource)).toEqual(Object.keys(CHASSIS_COST));
      expect(feeds[0]!.share).toBeCloseTo(Math.min(1, 1.2 / (CHASSIS_COST.steel_l * day)));
      expect(feeds[1]!.share).toBe(1);
      expect(feeds[2]!.share).toBeCloseTo(Math.min(1, 0.5 / (CHASSIS_COST.fuel_cells * day)));
    }
    expect(read({}, {}, { stock: {} }).workshop!.feeds.every((f) => f.share === 0 && !f.short)).toBe(true);
  });
  it.each([
    ['works', 'workshopWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'workshopWorks', { status: 'demolishing' }],
    ['repair', 'workshopRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s and says %s once for %o, with nobody and nobody lying there', (state, say, patch) => {
    const plan = read({ level: 3, ...patch }, { order: 9, overhauls: 2 }, { machining: [article('harvest_rig')] });
    expect(plan.workshop!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'workshopDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0, workshop: { pace: 0 } });
    expect(jobs(plan)).toEqual([null, null, null]);
    expect(plan.workshop!.benches.every((b) => !b.going && !b.item)).toBe(true);
    expect(standsBy(plan)).toBe(false);
  });
  it.each([
    ['idle', 'workshopIdle', {}, {}], ['room', 'workshopRoom', { order: 5, hold: 'room' }, {}],
    ['suspended', 'workshopSuspended', {}, { machining: [article('harvest_rig', 'suspended')] }],
    ['queued', 'workshopQueued', {}, { machining: [article('harvest_rig', 'queued')] }], ['queued', 'workshopQueued', {}, { machining: [article('harvest_rig', 'no_line')] }],
  ] as const)('is %s and says %s once', (state, say, shop, world) => {
    const plan = read({ level: 2 }, shop, world, 0);
    expect(plan.workshop!.state).toBe(state);
    expect(plan.notes).toEqual([{ say }]);
    expect(plan.crew).toBe(6);
    expect(standsBy(plan)).toBe(true);
    expect([...plan.workshop!.couches, ...plan.workshop!.benches].every((p) => !p.going)).toBe(true);
  });
  it('names what is missing, for the Forged and for an article, and lets the rest go on', () => {
    const steel = read({}, { order: 5, hold: 'steel_l' }, {}, 0);
    expect(steel.workshop).toMatchObject({ state: 'missing', missing: ['steel_l'], feeds: [{ short: true }, { short: false }, { short: false }], couches: [{ job: 'build', going: false }] });
    expect(steel.notes).toEqual([{ say: 'workshopMissing', goods: ['steel_l'] }]);
    expect(standsBy(steel)).toBe(true);
    // Worn Forged wait for their parts before a new one is built.
    expect(jobs(read({}, { order: 5, hold: 'silicon' }, {}, 0, 9))).toEqual(['overhaul']);
    const world = { machining: [article('harvest_rig', 'starved')], orders: [{ id: 'w-harvest_rig', waitingFor: ['carbon', 'steel_l'] }] };
    const both = read({ level: 2 }, { overhauls: 3 }, world, 0.4);
    expect(both.workshop).toMatchObject({ state: 'missing', missing: ['carbon', 'steel_l'], couches: [{ going: true }, { going: true }], benches: [{ item: 'harvest_rig', going: false }, { item: null }] });
    expect(both.notes).toHaveLength(1);
    expect(standsBy(both)).toBe(false);
    // A hold with nothing to do is no missing good.
    expect(read({}, { hold: 'steel_l' }, {}, 0).workshop!.state).toBe('idle');
  });
  it('is at work whenever the surface shows a part on the fixture', () => {
    for (const [shop, world] of [[{ order: 5 }, {}], [{ overhauls: 1 }, {}], [{ recycle: apart(0, 2) }, {}], [{}, { machining: [article('harvest_rig')] }]] as const) {
      const plan = read({ level: 2 }, shop, world), planet = { machining: [], ...world, peoples: { workshop: { capacity: 10, overhauls: 0, hold: null, ...(shop as object) } } } as never;
      expect(workshopJob('shop', planet)).not.toBeNull();
      expect([...plan.workshop!.couches, ...plan.workshop!.benches].some((p) => p.going)).toBe(true);
      expect(plan.notes).toEqual([]);
    }
  });
  it('stands still without hands, whatever the surface still asks for', () => {
    expect(read({ workforce: 0 }, { order: 5 }, {}, 1).workshop!.pace).toBe(0);
    expect(read({}, { order: 5 }, { hibernation: { mode: 'sealed' } }, 1).workshop).toMatchObject({ pace: 0, state: 'closed' });
    expect(read({}, { order: 5 }, {}, 7).workshop!.pace).toBe(1);
    expect(read({}, { order: 5 }, { peoples: undefined }, 1).workshop!.couches).toEqual([{ job: null, going: false }]);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read({ condition: { hp: 5, maxHp: 9 } }, { order: 5 })).toMatchObject({ workshop: { damaged: true, state: 'running' }, notes: [{ say: 'workshopDamaged' }] });
    expect(read({ condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }).notes).toEqual([{ say: 'workshopRepair' }]);
    expect(read({ condition: { hp: 9, maxHp: 9 } }, { order: 5 }).notes).toEqual([]);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read())).toEqual(['shift', 'level']);
    expect(desks(read({ level: 3 }))).toEqual(['shift']);
    for (const patch of [{ status: 'constructing', upgradeTo: 2 }, { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }])
      expect(read({ level: 2, ...patch }).objects.map((o) => o.kind)).toEqual(['bulk', 'bulk', 'bulk']);
    const plan = read({ level: 3 }, { overhauls: 4, recycle: apart(1) }, { machining: [article('harvest_rig')] });
    expect(at(plan, 'couch-1').action).toEqual({ open: 'desk', desk: 'recycle' });
    expect(at(plan, 'couch-2').action).toEqual({ open: 'desk', desk: 'forged' });
    expect(at(plan, 'bench-1').action).toEqual({ open: 'desk', desk: 'bench', item: 'harvest_rig' });
    expect(at(plan, 'bench-3').action).toEqual({ open: 'desk', desk: 'bench' });
    expect(new Set(plan.objects.map((o) => o.id)).size).toBe(plan.objects.length);
  });
  it('is built again for another job or article, never for a reading, a missing good or a stop', () => {
    const world = { machining: [article('harvest_rig')] }, now = contentSignature(read({ level: 2 }, { order: 5 }, world));
    expect(contentSignature(read({ level: 2 }, { order: 4 }, { ...world, stock: { steel_l: flow(0.2) } }, 0.2))).toBe(now);
    expect(contentSignature(read({ level: 2 }, { order: 5, hold: 'steel_l' }, world, 0))).toBe(now);
    expect(contentSignature(read({ level: 2 }, { order: 5, hold: 'room' }, { machining: [article('harvest_rig', 'suspended')] }, 0))).toBe(now);
    for (const other of [read({ level: 2 }, { overhauls: 5 }, world), read({ level: 2 }, { order: 5 }), read({ level: 2, workforce: 0 }, { order: 5 }, world), read({ level: 2, condition: { hp: 5, maxHp: 9 } }, { order: 5 }, world)])
      expect(contentSignature(other)).not.toBe(now);
  });
});

describe('the words of the workshop', () => {
  it('names the jobs under way and the pace under the title', () => {
    // The chassis made in a day, against the most of the level. The speed of the fixture does not count.
    const most = (level: number, share: number) => WORKSHOP_CHASSIS_PER_DAY[level - 1]! * share;
    expect(roomLine(read({ level: 3 }, { capacity: most(3, 0.6), overhauls: 2, recycle: apart(1) }, { machining: [article('harvest_rig')] }), 'en')).toBe('Recycling, overhaul, 1 article · 60% of full pace');
    expect(roomLine(read({}, { capacity: most(1, 0.609), order: 5 }), 'fr')).toMatch(/^Assemblage · 60\s%\s?du plein rythme$/u);
    expect(roomLine(read({}, {}, {}, 0), 'en')).toBe('0% of full pace');
    expect(roomLine(read({}, { capacity: most(1, 0.004), order: 5 }), 'en')).toContain('less than 1%');
  });
  it('names each place with what lies on it', () => {
    for (const lang of ['en', 'fr'] as const) {
      const plan = read({ level: 3 }, { order: 4, overhauls: 2, recycle: apart(1) }), names = [1, 2, 3].map((n) => objectName(at(plan, 'couch-' + n), lang));
      expect(new Set(names).size).toBe(3);
      for (const key of madeHere(site).map((d) => d.key)) expect(objectName(at(read({ level: 3 }, {}, { machining: [article(key)] }), 'bench-1'), lang)).toContain(titleTerm(lang, key));
    }
    expect(objectName(at(read(), 'couch-1'), 'en')).toBe('Couch 1 · empty');
    expect(objectName(at(read({}, { order: 3, hold: 'steel_l' }, {}, 0), 'couch-1'), 'en')).toBe('Couch 1 · a Forged is assembled, waiting');
    expect(objectName(at(read({ level: 2 }), 'bench-2'), 'fr')).toBe('Établi 2 · vide');
  });
  it('has every state in both languages, one short sentence each', () => {
    const states = ['workshopWorks', 'workshopRepair', 'workshopDamaged', 'workshopRoom', 'workshopSuspended', 'workshopQueued', 'workshopIdle'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.workshopMissing('x'), t.inside.workshop, t.desks.forged, t.desks.recycle];
      expect(new Set(said).size).toBe(said.length);
      expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
    expect(interiorLabels.fr.workshopMissing(resourceName('fr', 'steel_l' as ResourceId))).toContain('cier');
  });
});

describe('a control of the workshop', () => {
  it.each([['forged', undefined, '[data-room-desk=forged]'], ['recycle', undefined, '[data-room-desk=recycle]'], ['bench', 'harvest_rig', '[data-use-target="make:harvest_rig"]'], ['bench', undefined, '[data-use-target^="make:"]']] as const)('leads from the %s (%s) to what the panel already holds', (desk, item, selector) => {
    const key = { focus: vi.fn(), matches: () => false }, asked: string[] = [];
    const section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk as Exclude<Desk, 'store'>, item)).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(asked[0]).toBe(selector);
  });
  it('finds these marks in the panel', () => {
    const panel = ['WorkshopDesk', 'panel/GearBlock'].map((file) => readFileSync(new URL(`../components/${file}.tsx`, import.meta.url), 'utf8')).join('');
    for (const mark of ['data-room-desk="forged"', 'data-room-desk="recycle"', "data-use-target={'make:' + d.key}"]) expect(panel).toContain(mark);
  });
});
