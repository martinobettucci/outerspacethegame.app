/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/MANUAL_PLAN.md §10.209 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/MANUAL_PLAN.md §10.209 */
import { readFileSync } from 'node:fs';
import { buildableSizes, HULLS, shipBuildCost, type ResourceId } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding } from '../api';
import { madeHere } from '../components/panel/GearBlock';
import { TransformationBlock } from '../components/panel/TransformationBlock';
import { titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { sampleYard as read } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { hasInterior, type Desk, type RoomPlan } from './roomPlan';
import { objectName, roomLine, signText } from './signs';
import { showDesk } from './useInterior';
import { bayOf, HULL_STAGES, stageOf, YARD_GOODS } from './yard';

const site = { key: 'shipyard', id: 'yard', level: 3, status: 'active', workforce: 60, workforceOptimal: 60 } as PlanetBuilding;
const desks = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'desk' ? o.desk : []));
const at = (plan: RoomPlan, id: string) => plan.objects.find((o) => o.id === id)!;
const ACCESSORY = 'gyro_stabilizers';

describe('what the shipyard reads', () => {
  it('has an inside from its building site on', () => {
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('goes through five stages, each step in its order, and never past the last one', () => {
    const seen = Array.from({ length: 1001 }, (_, i) => stageOf(i / 1000)), keys = [...new Set(seen.map((s) => s.stage + s.step))];
    expect(keys).toEqual(HULL_STAGES.flatMap(({ stage, steps }) => Array.from({ length: steps }, (_, i) => stage + (i + 1))));
    for (const { stage, from } of HULL_STAGES) expect(stageOf(from)).toEqual({ stage, step: 1 });
    expect(stageOf(-1)).toEqual({ stage: 'keel', step: 1 }); expect(stageOf(NaN).stage).toBe('keel'); expect(stageOf(7)).toEqual({ stage: 'closed', step: 1 });
  });
  it('puts the real order on the slip, by category, size and progress', () => {
    expect(read(2, { hull: 'civil m', done: 0.5 }).yard.hull).toEqual({ category: 'civil', size: 'm', stage: 'plates', step: 3 });
    // A running order goes on between two readings, by the clock of the server.
    expect(read(2, { done: 0.39, planet: { serverNowMs: Date.parse('2026-12-31T00:00:00.000Z') + 0.02e9 } }).yard.hull).toMatchObject({ stage: 'plates' });
    expect(read(2, { done: 0.39, status: 'starved', waitingFor: ['steel_l'], planet: { serverNowMs: Date.parse('2026-12-31T00:00:00.000Z') + 0.02e9 } }).yard.hull).toMatchObject({ stage: 'frames' });
    expect(read(2, { hull: null }).yard.hull).toBeNull();
    // Nothing is shown of an order that has not begun, nor of a hull that this level cannot build.
    expect(read(2, { done: 0, status: 'queued' }).yard.hull).toBeNull();
    expect(read(2, { hull: 'cargo l' }).yard.hull).toBeNull();
    expect(read(3, { hull: 'cargo l' }).yard.hull).toMatchObject({ size: 'l' });
  });
  it('shows the hull of a job read from the machining line alone', () => {
    const machining = [{ id: 'm', kind: 'ship', hostId: 'a', name: 'Lark', category: 'combat', size: 's', status: 'running', stepsDone: 8, stepsTotal: 10 }];
    expect(read(1, { hull: null, planet: { orders: [], machining } }).yard).toMatchObject({ hull: { category: 'combat', size: 's', stage: 'engine', step: 2 }, main: 1 });
  });
  it('keeps the hull that is being built in front of the next one', () => {
    const plan = read(3, { hull: 'cargo l', done: 0.3 }), orders = (plan: object[]) => plan, first = { id: 'w-1', kind: 'ship', subject: { name: 'A', hostId: 'a', store: 'world', category: 'cargo', size: 'l' }, waitingFor: [], stop: null, state: 'running', asOf: '2026-12-31T00:00:00.000Z', doneMs: 3e8, totalMs: 1e9 };
    const two = read(3, { hull: null, planet: { orders: orders([{ ...first, id: 'w-0', subject: { ...first.subject, category: 'civil', size: 's' }, doneMs: 0, state: 'queued' }, first]) } });
    expect(two.yard.hull).toEqual(plan.yard.hull);
  });
  it('has the engine that the yard is set to, or the one of its star', () => {
    for (const engine of ['cold', 'hot', 'gas'] as const) expect(read(1, { engine }).yard.engine).toBe(engine);
    expect(read(1, { patch: { recipe: null }, planet: { natalEngine: 'gas' } }).yard.engine).toBe('gas');
  });
  it('fills each bay against the dearest hull of the level', () => {
    for (const level of [1, 2, 3] as const) for (const good of YARD_GOODS) {
      const dearest = Math.max(...Object.values(HULLS).filter((h) => buildableSizes(level).includes(h.size)).map((h) => shipBuildCost(h, level)[good] ?? 0));
      expect(bayOf(level, good)).toBe(dearest); expect(dearest).toBeGreaterThan(0);
      const { feeds } = read(level, { stock: { [good]: dearest / 2 } }).yard;
      expect(feeds.find((f) => f.resource === good)!.share).toBeCloseTo(0.5);
    }
    // The goods of every hull have a bay.
    for (const h of Object.values(HULLS)) for (const good of Object.keys(h.buildCost)) expect(YARD_GOODS).toContain(good);
    expect(read(1, { stock: { steel_l: 1e6, steel_h: -4 } }).yard.feeds.slice(0, 2).map((f) => f.share)).toEqual([1, 0]);
  });
  it('names what is missing, for the hull and for an accessory, and lets the other one go on', () => {
    const steel = read(3, { hull: 'combat l', status: 'starved', waitingFor: ['steel_h'], stock: { steel_h: 0 } });
    expect(steel.yard).toMatchObject({ state: 'missing', missing: ['steel_h'], pace: 0, hull: { stage: 'plates' }, feeds: [{ short: false }, { short: true, share: 0 }, { short: false }] });
    expect(steel.notes).toEqual([{ say: 'yardMissing', goods: ['steel_h'] }]); expect(standsBy(steel)).toBe(true);
    const both = read(2, { item: ACCESSORY, itemStatus: 'starved', itemWaits: ['silicon'] });
    expect(both.yard).toMatchObject({ state: 'missing', missing: ['silicon'], main: 1, side: 0, bench: { item: ACCESSORY, making: false } });
    expect(both.notes).toHaveLength(1); expect(standsBy(both)).toBe(false);
    // The bench alone: the slip is bare and the hall is at work.
    expect(read(2, { hull: null, item: ACCESSORY }).yard).toMatchObject({ state: 'running', main: 0, side: 1, hull: null, bench: { making: true, done: 0.4 } });
  });
  it.each([
    ['idle', 'yardIdle', { hull: null }], ['suspended', 'yardSuspended', { status: 'suspended' }], ['queued', 'yardQueued', { status: 'queued' }], ['queued', 'yardQueued', { status: 'held' }],
    ['delivery', 'yardDelivery', { done: 1 }], ['paused', 'yardPaused', { patch: { runPct: 0 } }],
  ] as const)('is %s and says %s once', (state, say, options) => {
    const plan = read(2, options);
    expect(plan.yard).toMatchObject({ state, pace: 0 }); expect(plan.notes).toEqual([{ say }]); expect(plan.crew).toBe(6); expect(standsBy(plan)).toBe(true);
    expect(!!plan.yard.hull).toBe(state !== 'idle');
  });
  it.each([
    ['works', 'yardWorks', { patch: { status: 'constructing', upgradeTo: 3 } }], ['refit', 'yardRefit', { patch: { status: 'retooling' } }],
    ['repair', 'yardRepair', { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }], ['closed', 'closed', { patch: { condition: { hp: 5, maxHp: 9, abandoned: true } } }], ['closed', 'closed', { planet: { hibernation: { mode: 'sealed' } } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s and says %s once, with nobody and no pace, and keeps the hull as it was', (state, say, options) => {
    const plan = read(2, options as never);
    expect(plan.yard).toMatchObject({ state, pace: 0, main: 0, side: 0, hull: { category: 'cargo', size: 'm' } });
    expect(plan.notes.filter((n) => n.say !== 'yardDamaged')).toEqual([{ say }]); expect(plan).toMatchObject({ active: false, crew: 0 }); expect(standsBy(plan)).toBe(false);
  });
  it('marks no bay when nobody is there to wait for it', () => {
    const plan = read(3, { hull: 'combat l', status: 'starved', waitingFor: ['steel_h'], stock: { steel_h: 0 }, workforce: 0 });
    expect(plan.yard).toMatchObject({ state: 'unstaffed', missing: [], feeds: [{ short: false }, { short: false, share: 0 }, { short: false }] });
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(read(1, { patch: { condition: { hp: 5, maxHp: 9 } } })).toMatchObject({ yard: { damaged: true, state: 'running' }, notes: [{ say: 'yardDamaged' }] });
    // One point left out of nine: the order still advances at the pace of its crew, as on the server.
    expect(read(1, { patch: { condition: { hp: 1, maxHp: 9 } } }).yard).toMatchObject({ pace: read(1, {}).yard!.pace, main: read(1, {}).yard!.main });
    expect(read(1, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'yardRepair' }]);
  });
  it('stands still as soon as the surface does', () => {
    const still = read(1, { load: 0 });
    // The reason comes with the next reading: until then nothing false is said.
    expect(still.yard).toMatchObject({ pace: 0, state: 'running' }); expect(still.notes).toEqual([]); expect(read(1, { load: 0.4, rate: 0.4 }).yard.pace).toBeCloseTo(0.4);
  });
  it('opens only the controls that the panel has now', () => {
    expect(desks(read(1))).toEqual(['shift', 'engine', 'level']); expect(desks(read(3))).toEqual(['shift', 'engine']);
    expect(read(1, { patch: { status: 'constructing', upgradeTo: 2 } }).objects.map((o) => o.kind)).toEqual(['bulk', 'bulk', 'bulk']);
    const plan = read(3, { item: ACCESSORY });
    expect(at(plan, 'slip').action).toEqual({ open: 'desk', desk: 'slip' }); expect(at(plan, 'bench').action).toEqual({ open: 'desk', desk: 'bench', item: ACCESSORY });
    expect(at(plan, 'bulk-steel_h').action).toEqual({ open: 'stock', resource: 'steel_h' });
    expect(new Set(plan.objects.map((o) => o.id)).size).toBe(plan.objects.length);
  });
  it('is built again for another hull, step, engine or article, never for a reading or a stop', () => {
    const now = contentSignature(read(2, { item: ACCESSORY }));
    for (const same of [{ rate: 0.3 }, { stock: { steel_l: 1 } }, { status: 'suspended' }, { status: 'starved', waitingFor: ['steel_l'] as ResourceId[] }, { itemDone: 0.9 }, { itemStatus: 'suspended' }, { done: 0.61 }])
      expect(contentSignature(read(2, { item: ACCESSORY, ...same })), JSON.stringify(same)).toBe(now);
    for (const other of [{ done: 0.7 }, { hull: 'civil m' as const }, { hull: null }, { engine: 'hot' as const }, { item: 'trim_vanes' }, { workforce: 0 }, { patch: { condition: { hp: 5, maxHp: 9 } } }])
      expect(contentSignature(read(2, { item: ACCESSORY, ...other })), JSON.stringify(other)).not.toBe(now);
  });
});

describe('the words of the shipyard', () => {
  it('names the hull and its pace under the title, and never the share done', () => {
    expect(roomLine(read(2, { rate: 0.6 }), 'en')).toBe(`${titleTerm('en', 'cargo')} M · 60% of full pace`);
    expect(roomLine(read(2, { hull: null }), 'fr')).toMatch(/^0\s%\s?du plein rythme$/u);
    expect(roomLine(read(2, { rate: 0.004 }), 'en')).toContain('less than 1%');
  });
  it('names the slip with its hull and its stage', () => {
    for (const lang of ['en', 'fr'] as const) {
      const names = [0.05, 0.2, 0.5, 0.8, 0.95].map((done) => objectName(at(read(2, { done }), 'slip'), lang));
      expect(new Set(names).size).toBe(5); expect(names.every((n) => n.includes(titleTerm(lang, 'cargo') + ' M') && !/\d/.test(n))).toBe(true);
      for (const { key } of madeHere(site)) expect(objectName(at(read(3, { item: key }), 'bench'), lang)).toContain(titleTerm(lang, key));
    }
    expect(objectName(at(read(1, { hull: null }), 'slip'), 'en')).toBe('Slip · no hull'); expect(signText(at(read(1), 'slip'), 'en')).toBe('');
  });
  it('has every state in both languages, one short sentence each', () => {
    const states = ['yardWorks', 'yardRepair', 'yardRefit', 'yardDamaged', 'yardPaused', 'yardSuspended', 'yardQueued', 'yardDelivery', 'yardIdle'] as const;
    for (const lang of ['en', 'fr'] as const) {
      const t = interiorLabels[lang], said = [...states.map((s) => t[s]), t.yardMissing('x'), t.inside.shipyard, t.desks.engine, t.desks.slip];
      expect(new Set(said).size).toBe(said.length); expect(said.every((s) => s.length > 8 && s.length < 90)).toBe(true);
    }
    for (const key of states) expect(interiorLabels.fr[key]).not.toBe(interiorLabels.en[key]);
  });
});

describe('a control of the shipyard', () => {
  it.each([['engine', undefined, '[data-use-target="recipe"]'], ['slip', undefined, '[data-use-target="hull"]'], ['shift', undefined, '[data-room-desk=shift]'], ['bench', ACCESSORY, `[data-use-target="make:${ACCESSORY}"]`]] as const)('leads from the %s (%s) to what the panel already holds', (desk, item, selector) => {
    const key = { focus: vi.fn(), matches: () => false }, asked: string[] = [], section = { scrollIntoView: vi.fn(), matches: () => false, querySelectorAll: () => [key], closest: () => null };
    expect(showDesk({ querySelector: (s: string) => { asked.push(s); return section; } } as unknown as HTMLElement, desk as Exclude<Desk, 'store'>, item)).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true }); expect(asked[0]).toBe(selector);
  });
  it('gives the keyboard the choice of the engine, as the key that changes it is shut until another one is chosen', () => {
    const html = renderToStaticMarkup(<TransformationBlock building={site} levelCap={3} yardEngine="hot" lang="en" onLevelUp={vi.fn()} onRetoolRecipe={vi.fn()} onDemolish={vi.fn()} />), at = html.indexOf('data-use-target="recipe"'), place = html.slice(at);
    expect(at).toBeGreaterThan(0);
    const first = /<(?:select|input|button)[^>]*>/.exec(place)![0];
    expect(first).toMatch(/^<select/); expect(first).not.toContain('disabled');
    expect(/<button[^>]*data-room-desk="recipe"[^>]*>/.exec(place)![0]).toContain('disabled');
  });
  it('finds these marks in the panel', () => {
    const panel = ['panel/TransformationBlock', 'panel/HullBlock', 'panel/GearBlock'].map((file) => readFileSync(new URL(`../components/${file}.tsx`, import.meta.url), 'utf8')).join('');
    for (const mark of ['data-use-target="recipe"', 'target="hull"', "data-use-target={'make:' + d.key}"]) expect(panel).toContain(mark);
  });
});
