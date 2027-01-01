/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { describe, expect, it, vi } from 'vitest';
import { GEAR, type ItemTicket } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { foundryStep, patterns } from './foundry';
import { objectName, roomLine, signText } from './signs';
import { showDesk } from './useInterior';
import { roomAudible, roomTone } from './useRoomSound';
import { readWorksite } from '../scenes/three/worksite/site';
import { hasInterior, roomPlan, type RoomState } from './roomPlan';

const building = { id: 'one', key: 'weapon_foundry', level: 1, status: 'active', runPct: 100,
  workforce: 60, workforceOptimal: 60, upgradeTo: null } as RoomState['building'];
const order = (name = 'weapon_l3', doneMs = 300, extra = {}) => ({
  id: 'first', kind: 'item', subject: { name, hostId: 'one', store: 'world' }, state: 'running',
  asOf: new Date(0).toISOString(), doneMs, totalMs: 900, waitingFor: [], ...extra,
});
function read(orders: object[] = [order()], patch = {}, world = {}, gear: RoomState['gear'] = null) {
  const b = { ...building, ...patch };
  const planet = { buildings: [b], population: 100, serverNowMs: 0, orders, ...world } as RoomState['planet'];
  return roomPlan({ building: b, planet, craft: null, gear, vehicles: null });
}

describe('the one line of a weapon foundry', () => {
  it('opens at every standing level, including during an upgrade', () => {
    expect(hasInterior(building)).toBe(true);
    expect(hasInterior({ ...building, status: 'constructing', upgradeTo: 2 })).toBe(true);
    for (const level of [1, 2, 3]) expect(read([], { level }).foundry?.piece).toBeNull();
  });
  it('takes either weapon and the router at level one and shows the steps of just that order', () => {
    for (const item of ['weapon_l2', 'weapon_l3', 'salvo_router']) {
      for (const [done, stage] of [[0, 1], [299, 1], [300, 2], [599, 2], [600, 3], [899, 3]] as const)
        expect(read([order(item, done)]).foundry).toMatchObject({ state: 'running', pace: 1, piece: { item, stage } });
    }
  });
  it('keeps the active piece ahead of a namesake and keeps neighbouring orders out', () => {
    const other = { ...order(), subject: { name: 'weapon_l2', store: 'world', hostId: 'two' } };
    expect(read([other]).foundry?.piece).toBeNull();
    const held = order('weapon_l3', 700, { id: 'old', state: 'suspended' });
    expect(read([held, order()]).foundry).toMatchObject({ piece: { item: 'weapon_l3', stage: 2 }, queue: true });
    expect(read([order('weapon_l3', 0, { state: 'waiting' })]).foundry).toMatchObject({ state: 'queued', pace: 0, piece: null });
  });
});

describe('the condition, supplies and clock of this order', () => {
  it('counts completed time up to a stop, never beyond the next physical checkpoint', () => {
    const stop = { at: new Date(299).toISOString(), goods: ['steel_h'] };
    const orders = [order('weapon_l3', 0, { stop })], planet = { orders } as unknown as PlanetDetail;
    expect(foundryStep('one', planet, 0)).toEqual(foundryStep('one', planet, 298));
    expect(foundryStep('one', planet, 299)).not.toEqual(foundryStep('one', planet, 298));
    expect(foundryStep('two', planet, 300)).toBe('');
    expect(read(orders, {}, { serverNowMs: 800 }).foundry).toMatchObject({
      state: 'missing', missing: ['steel_h'], piece: { stage: 1 }, pace: 0,
    });
    const limit = order('weapon_l3', 0, { limitMs: 410 });
    expect(read([limit], {}, { serverNowMs: 700 }).foundry).toMatchObject({ pace: 0, piece: { stage: 2 } });
    expect(read([order()], {}, { serverNowMs: 320 }).foundry?.piece?.stage).toBe(3);
    expect(read([order()], {}, { serverNowMs: 600 }).foundry).toMatchObject({ piece: null, pace: 0, state: 'delivery' });
  });
  it('uses the short reading alone only in the absence of the full order', () => {
    const m = { kind: 'item', status: 'running', id: 'first', name: 'weapon_l2', hostId: 'one', stepsDone: 8, stepsTotal: 10 };
    expect(read([], {}, { machining: [m] }).foundry?.piece).toMatchObject({ item: 'weapon_l2', stage: 3 });
    expect(read([order()], {}, { machining: [m] }).foundry).toMatchObject({ queue: false, piece: { item: 'weapon_l3', stage: 2 } });
    expect(read([order('gyro_stabilizers')]).foundry?.piece).toBeNull();
    expect(read([order('weapon_l2', 500, { subject: { name: 'weapon_l2', store: 'ship', hostId: 'one' } })]).foundry?.piece).toBeNull();
  });
  it('distinguishes a paid delivery from no room for a new order', () => {
    const ticket: ItemTicket = { id: 'h', hostId: 'one', order: null, itemKey: 'weapon_l2', completesAt: new Date(0).toISOString(), waitingForStorage: true };
    const gear = { items: [], capacity: 100, privateFree: 0, fabricating: [] };
    expect(read([], {}, {}, gear).foundry).toMatchObject({ state: 'full', piece: null, waiting: false });
    expect(read([order()], {}, {}, gear).foundry).toMatchObject({ state: 'running', pace: 1, full: true });
    const paid = { ...gear, privateFree: 1, fabricating: [ticket] };
    expect(read([], {}, {}, paid).foundry).toMatchObject({ state: 'full', pace: 0, piece: null, waiting: true });
    expect(read([], {}, {}, gear).notes).toEqual([{ say: 'foundryFull' }]);
    expect(read([], {}, {}, paid).notes).toEqual([{ say: 'foundrySpace' }]);
    expect(read([order()], {}, {}, paid).notes).toEqual([{ say: 'foundrySpace' }]);
    expect(read([], {}, {}, { ...paid, fabricating: [{ ...ticket, hostId: 'two' }] }).foundry?.state).toBe('idle');
    expect(read([order()], {}, {}, paid).foundry?.piece?.item).toBe('weapon_l3');
  });
  it('damps the room ambience after a hit without taking time off the actual line', () => {
    const listen = (hp: number, orders: object[]) => {
      const b = { ...building, tileIndex: null, workforce: 42, workforceU: 0.7,
        condition: { hp, maxHp: 100, abandoned: false, repairDueAt: null, revision: 1, incidentAt: 0 },
        service: { rate: 0.77, effective: 0.77, standby: 0, present: 42, needed: 42 },
      } as PlanetDetail['buildings'][number];
      const planet = { buildings: [b], population: 100, serverNowMs: 0, orders } as PlanetDetail;
      const site = readWorksite(planet, b, 1);
      const plan = roomPlan({ building: b, planet, craft: null, vehicles: null, gear: null, load: site.load });
      return { pace: plan.foundry!.pace, ...roomTone(site, roomAudible(plan), 999) };
    };
    const active = listen(100, [order()]), hurt = listen(35, [order()]);
    expect(active).toMatchObject({ clip: 'weapon_foundry', pace: 0.77 });
    expect(hurt.pace).toBe(active.pace);
    expect(hurt.power).toBeGreaterThan(0);
    expect(hurt.power).toBeLessThan(active.power);
    expect(listen(100, []).power).toBe(0);
    expect(listen(35, [order('weapon_l2', 300, { state: 'suspended' })]).power).toBe(0);
  });
  it('reads the crew of this line, including workers on standby, separately from its speed', () => {
    const service = { present: 42, needed: 42, rate: 1, effective: 1, standby: 0, lacks: [] };
    const normal = read([order()], { workforce: 42, service });
    const few = read([order()], { workforce: 21, service: { ...service, present: 21, rate: 0.6, effective: 0.66 } });
    expect(normal.foundry).toMatchObject({ short: false, pace: 1 });
    expect(few.foundry).toMatchObject({ short: true, pace: 0.66 });
    expect(normal.notes).toEqual([]);
    expect(few.notes).toEqual([{ say: 'foundryShort' }]);
    // The plate keeps the piece alone: a shift, a stop or damage never lengthens it.
    for (const lang of ['fr', 'en'] as const)
      expect(roomLine(few, lang)).toBe(roomLine(normal, lang));
    const asleep = read([order()], { workforce: 42, service: { ...service, present: 0, standby: 42, lacks: ['water', 'fuel_cells'] } });
    expect(asleep.crew).toBe(0);
    expect(asleep.foundry).toMatchObject({ short: false, pace: 0, state: 'missing', missing: ['water', 'fuel_cells'] });
    expect(asleep.notes).toEqual([{ say: 'foundryMissing', goods: ['water', 'fuel_cells'] }]);
    expect(roomAudible(asleep)).toBe(false);
  });
  it('measures all and only fabrication goods against the dearest order and shows even empty shelves', () => {
    const stock = { steel_l: { amount: 30 }, fuel_cells: { amount: 150 } };
    const plan = read([order()], {}, { stock }), feeds = plan.foundry!.feeds;
    expect(feeds.map(f => f.resource).sort()).toEqual([...new Set(patterns.flatMap(g => Object.keys(g.fabricationCost)))].sort());
    expect(feeds.map(f => f.share)).toEqual([0.5, 0, 1, 0]);
    expect(plan.foundry?.state).toBe('running');
    for (const { resource, amount } of feeds) {
      const o = plan.objects.find(o => o.id === 'bulk-' + resource)!;
      expect(o).toMatchObject({ amount, action: { open: 'stock', resource } });
      for (const lang of ['en', 'fr'] as const) expect(signText(o, lang)).toBeNull();
    }
  });
  it('has a real stop, smaller shift, silent empty room and no loss of work from damage', () => {
    const condition = { hp: 28, maxHp: 120 };
    expect(read([order()], { condition }).foundry).toMatchObject({ pace: 1, damaged: true });
    expect(read([order()], { condition }).notes).toEqual([{ say: 'foundryDamaged' }]);
    expect(read([order()], { workforce: 30 }).crew).toBe(3);
    for (const [state, patch] of [
      ['repair', { condition: { ...condition, repairDueAt: 100 } }], ['abandoned', { condition: { ...condition, abandoned: true } }],
      ['unstaffed', { workforce: 0 }], ['paused', { runPct: 0 }], ['works', { status: 'demolishing' }],
      ['upgrade', { status: 'constructing', upgradeTo: 2 }], ['closed', { condition: { ...condition, hp: 0 } }],
    ] as const) {
      const plan = read([order()], patch);
      expect(plan.foundry).toMatchObject({ state, pace: 0 });
      const say = state === 'closed' || state === 'unstaffed' ? state : 'foundry' + state[0]!.toUpperCase() + state.slice(1);
      expect(plan.notes.filter(n => n.say !== 'foundryDamaged')).toEqual([{ say }]);
      expect(roomAudible(plan)).toBe(false);
      if (state !== 'paused') expect(plan.crew).toBe(0);
    }
    const waiting = read([order('salvo_router', 310, { state: 'suspended' })], {}, { serverNowMs: 9999 });
    expect(waiting.foundry).toMatchObject({ state: 'suspended', piece: { stage: 2, board: true }, pace: 0 });
    expect(roomAudible(waiting)).toBe(false);
    expect(roomAudible(read())).toBe(true);
  });
});

describe('the ground floor', () => {
  it('pairs each marked pattern and desk with its own existing control in either language', () => {
    const plan = read([order()], { condition: { hp: 80, maxHp: 90 } });
    expect(plan.objects.filter(o => o.kind === 'desk').map(o => o.desk)).toEqual(['shift', 'post', 'works', 'garrison', 'integrity', 'level']);
    expect(read([], { level: 3 }).objects.some(o => o.id === 'desk-level' || o.id === 'desk-works')).toBe(false);
    for (const { key } of Object.values(GEAR).filter(g => g.fabricator === 'weapon_foundry')) {
      const pattern = plan.objects.find(o => o.id === 'pattern-' + key)!;
      expect(pattern.action).toEqual({ open: 'desk', desk: 'bench', item: key });
      for (const lang of ['en', 'fr'] as const) expect(signText(pattern, lang)).toBe('');
    }
    for (const lang of ['fr', 'en'] as const) {
      const names = plan.objects.map(o => objectName(o, lang));
      expect(names.every(n => n && !n.includes('undefined'))).toBe(true);
      expect(new Set(names).size).toBe(names.length);
      expect(plan.notes).toEqual([{ say: 'foundryDamaged' }]);
      expect(roomLine(read([]), lang)).toBe(interiorLabels[lang].foundry.idle);
      const lines = [100, 400, 800].map(n => roomLine(read([order('weapon_l3', n)]), lang));
      expect(new Set(lines).size).toBe(3);
      expect(lines.every(s => !s.includes('%'))).toBe(true);
    }
  });
  it.each([['works', '[data-block=works]'], ['post', '[data-block=post]'], ['garrison', '[data-block=garrison]'],
    ['integrity', '[data-block=integrity]'], ['shift', '[data-room-desk=shift]'], ['level', '[data-room-desk=level]:enabled'],
    ['bench', '[data-use-target="make:salvo_router"]']] as const)('unfolds %s and focuses without ordering', (desk, selector) => {
    const key = { focus: vi.fn(), click: vi.fn(), scrollIntoView: vi.fn(), matches: () => false };
    const block = { open: false, parentElement: null };
    const section = { closest: () => block, matches: () => false, querySelector: () => null,
      scrollIntoView: vi.fn(), querySelectorAll: () => [key] };
    const asked: string[] = [];
    expect(showDesk({ querySelector: (q: string) => { asked.push(q); return section; } } as unknown as HTMLElement, desk, desk === 'bench' ? 'salvo_router' : undefined)).toBe(true);
    expect(asked).toEqual([selector]);
    expect(block.open).toBe(true);
    expect(key.focus).toHaveBeenCalledWith({ preventScroll: true });
    if (desk === 'works') expect(key.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'instant' });
    expect(key.click).not.toHaveBeenCalled();
  });
});
