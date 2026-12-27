/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import { ALL_RESOURCE_IDS, type ResourceId } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { LanguageScope } from '../i18n/session';
import { contentSignature } from '../scenes/three/sideview/stage';
import { RoomKey } from './RoomKey';
import { roomPlan, type RoomPlan } from './roomPlan';
import { objectName, roomLine, settleSigns, signText } from './signs';

const site = { key: 'depot', id: 'bulk', level: 1, status: 'active', workforce: 100, workforceOptimal: 100 } as PlanetBuilding;
const flow = (amount: number) => ({ amount, ratePerDay: 0 });
const other = { ...site, id: 'second', level: 2 };
const adults = (actives: number) => ({ actives, seniors: 500, children: 100 });
function read(patch: Partial<PlanetBuilding> = {}, world: Partial<PlanetDetail> = {}) {
  const building = { ...site, ...patch };
  const planet = {
    buildings: [building], stock: { ore: flow(30), water: flow(10), secret: flow(70) },
    storageUsedT: 60, storagePooledT: 20, storageCapT: 100,
    population: 2500, peoples: { counts: { human: adults(20), forged: adults(600), vess: adults(40) }, forged: { awake: 20 } },
    ...world,
  } as PlanetDetail;
  return roomPlan({ building, planet, craft: null, gear: { items: [{ itemKey: 'beam', count: 100 }], fabricating: [], capacity: 100 }, vehicles: null });
}
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => o.kind === 'desk' ? o.desk : []);
const good = (plan: RoomPlan, id: ResourceId) => plan.objects.find((o) => o.kind === 'bulk' && o.resource === id)!;

describe('the way into a building', () => {
  it.each([['en', 'This building is not open for visits yet.'], ['fr', 'L’intérieur ne se visite pas encore.']] as const)('has one line and no key for a missing room in %s', (lang, words) => {
    const html = renderToStaticMarkup(<LanguageScope lang={lang}><RoomKey /></LanguageScope>);
    expect(html).toContain(words);
    expect(html).not.toMatch(/<button|tabindex|data-room-key|role="button"/i);
  });
});

it('keeps the reach of a depot sign clear of the keeper and folded camera', () => {
  const corner = { x: 915 - 314, y: 330 - 194 };
  const at = settleSigns([
    { id: 'scale', x: 270, y: 61, width: 30 },
    { id: 'shift', x: 1, y: 168, width: 30 },
    { id: 'level', x: 588, y: 152, width: 30 },
  ], 24, 108, 915, corner);
  expect(at.get('scale')).toEqual({ x: 270, y: 108 });
  expect(at.get('shift')!.x).toBeGreaterThanOrEqual(22);
  expect(at.has('level')).toBe(false);
});

describe('private bulk stock', () => {
  it('names every good even at zero, no gear, fleet or unknown product', () => {
    const plan = read();
    expect(plan.objects.flatMap((o) => o.kind === 'bulk' ? o.resource : []).sort()).toEqual([...ALL_RESOURCE_IDS].sort());
    expect(plan.objects.every((o) => o.kind === 'bulk' || o.kind === 'desk')).toBe(true);
    expect(new Set(plan.objects.map((o) => o.id)).size).toBe(plan.objects.length);
    expect(good(plan, 'ore')).toMatchObject({ amount: 30, action: { open: 'stock', resource: 'ore' } });
    expect(good(plan, 'water')).toMatchObject({ amount: 10 });
    expect(good(plan, 'fuel_hot')).toMatchObject({ amount: 0, action: { open: 'stock', resource: 'fuel_hot' } });
    expect(plan.storage).toEqual({ used: 60, pooled: 20, cap: 100, free: 40 });
    expect(desks(plan)).toEqual(['scale', 'shift', 'level']);
    expect(plan.notes).toEqual([]);
  });
  it('reads one stock, whatever the number of standing depots, counting pools once', () => {
    const world = { buildings: [site, other] }, a = read({}, world), b = read(other, world);
    expect(a.notes).toContainEqual({ say: 'sharedDepot' });
    expect(a.storage).toEqual(b.storage);
    expect(good(a, 'water')).toEqual(good(b, 'water'));
    expect(read({}, { buildings: [site, { ...other, status: 'constructing' }] }).notes).toEqual([]);
    expect(roomLine(a, 'en')).toMatch(/40.*free/);
    expect(roomLine(a, 'fr')).toMatch(/40.*libre/);
    const over = read({}, { storageCapT: 55 });
    expect(over.storage?.free).toBe(0);
    expect(roomLine(over, 'en')).toMatch(/5.*over/);
    expect(roomLine(over, 'fr')).toMatch(/5.*excédent/);
  });
  it('names the product and tonnes when aimed at, in both languages', () => {
    const water = good(read(), 'water');
    expect(objectName(water, 'fr')).toMatch(/Eau.*10/);
    expect(objectName(water, 'en')).toMatch(/Water.*10/);
    expect(signText(water, 'fr')).toBeNull();
    expect(objectName(good(read({}, { stock: { water: flow(0.0002) } }), 'water'), 'fr')).not.toMatch(/\b0\s*T$/);
  });
  it('uses only this shift, including when a second depot has a full crew', () => {
    expect(read().folk).toEqual([2, 2, 4]);
    const service = { present: 260, needed: 250, rate: 1, standby: 50, lacks: [] };
    expect(read({ service }).crew).toBe(3);
    expect(read({ workforce: 0, service: { ...service, standby: 0 } }).crew).toBe(0);
    expect(read({ service: { ...service, standby: 100 } }).crew).toBe(0);
    expect(read({}, { population: 0 }).crew).toBe(0);
    expect(read({}, { hibernation: { mode: 'sealed' } as PlanetDetail['hibernation'] })).toMatchObject({ active: false, crew: 0 });
  });
  it('does not count the same absence twice between school and standby', () => {
    const shift = { assigned: 200, attending: 50, actives: 220 } as PlanetDetail['shift'];
    const service = { present: 110, needed: 250, rate: 0.6, standby: 45, lacks: [] };
    expect(read({ service }, { shift }).crew).toBe(3);
    expect(read({ service: { ...service, standby: 0 } }, { shift }).crew).toBe(5);
    expect(read({ service: { ...service, present: 0 } }, { shift }).active).toBe(false);
  });
  it('leaves the stock in a dark room on works or breakdown, never offers a missing control', () => {
    for (const patch of [{ status: 'constructing', upgradeTo: 2 }, { status: 'demolishing' }, { condition: { hp: 0 } }, { condition: { repairDueAt: 1 } }, { condition: { abandoned: true } }]) {
      const room = read(patch as Partial<PlanetBuilding>);
      expect(room).toMatchObject({ active: false, crew: 0 });
      expect(room.notes).toContainEqual({ say: 'closed' });
      expect(good(room, 'ore')).toMatchObject({ amount: 30 });
      expect(desks(room)).toEqual(['scale']);
    }
    expect(desks(read({ workforce: 0 }))).toContain('shift');
    expect(desks(read({ level: 3 }))).not.toContain('level');
    expect(desks(read({}, { tech: { maxLevel: { depot: 1 }, available: [], unlocked: [], maskAllowed: [], governingArchetypes: [] } }))).not.toContain('level');
  });
  it('updates stock readings without rebuilding the room or resetting its clock', () => {
    const a = read(), b = read({}, { stock: { ore: flow(35) }, storageUsedT: 55 });
    expect(good(a, 'ore')).not.toEqual(good(b, 'ore'));
    expect(contentSignature(a)).toBe(contentSignature(b));
  });
});
