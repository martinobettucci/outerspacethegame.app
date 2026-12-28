/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { describe, expect, it } from 'vitest';
import { CRUSADER, ESCORT_RANGE_PC, crusaderDocks, type CombatOperation, type CombatReport } from '@atg/shared';
import type { GalaxyBody } from '../api';
import { combat, flagship, fullFleet, hull, order, plate } from '../testkit/crusader';
import { commandShip, lossReason, readDeck } from './manifest';

describe('The owner of the selected Crusader', () => {
  it('refuses another ship with the same name, a contact, an ordinary hull and a sealed hull', () => {
    const ship = flagship();
    expect(commandShip(ship.id, [ship])).toBe(ship);
    expect(commandShip(ship.id, [flagship({}, { id: 'other', name: ship.name })])).toBeNull();
    expect(commandShip(ship.id, [hull(ship.id, { hullCategory: 'combat', hullSize: 'l' })])).toBeNull();
    expect(commandShip(ship.id, [flagship({}, { hullCategory: 'cargo' })])).toBeNull();
    expect(commandShip(ship.id, [flagship({}, { custody: 'packing' })])).toBeNull();
    expect(commandShip(ship.id, [flagship({}, { hull: { ...plate, hp: 0 } })])).toBeNull();
    expect(readDeck(ship.id, [], [], combat())).toBeNull();
  });

  it('distinguishes confirmed destruction, boarding and a lost command without guessing from a name', () => {
    const boarding = { kind: 'board', own: false, targetId: 'mine', id: 'attempt', dueAt: 200 } as CombatOperation;
    const receipt = { kind: 'board', incident: boarding.id, eventAt: 200, hits: [] } as unknown as CombatReport;
    expect(lossReason('mine', [receipt], boarding)).toBe('captured');
    expect(lossReason('other', [receipt], boarding)).toBe('gone');
    expect(lossReason('mine', [{ ...receipt, eventAt: 10 }], boarding)).toBe('gone');
    expect(lossReason('mine', [{ ...receipt, kind: 'cancel' }], boarding)).toBe('gone');
    for (const end of ['from', 'to']) {
      const action = { kind: 'lost', hits: [{ source: 'mine', target: 'mine', replay: {
        [end]: { kind: 'ship', ownId: 'mine' }, sourceLost: end === 'from', targetLost: end === 'to',
      } }] } as unknown as CombatReport;
      expect(lossReason('mine', [action])).toBe('destroyed');
      expect(lossReason('other', [action])).toBe('gone');
    }
  });
});

describe('One private fleet reading feeds the picture and the register', () => {
  it('keeps every lock and variant, counts reservations separately and draws only an identified craft', () => {
    const ship = flagship({ vehiclePlaces: { s: 3, m: 0, l: 0 }, docks: { s: 2, m: 0, l: 0 } });
    const deck = readDeck(ship.id, [ship, hull('unrelated', { status: 'docked' })])!;
    expect(deck.locks).toHaveLength(Object.values(crusaderDocks()).reduce((a, n) => a + n, 0));
    expect(deck.locks.filter((p) => p.used)).toHaveLength(2);
    expect(deck.locks.filter((p) => p.draw)).toHaveLength(0);
    expect(deck.vehicles).toEqual([]);
    expect(deck.crew).toEqual([]);
    expect(deck.workers).toBeNull();
    expect(deck.stock).toBe(0);
    expect(deck.items).toEqual([]);
    expect(deck.fit).toEqual([]);
    expect(deck.battle).toBeUndefined();
  });

  it('spreads the drawing limit across sizes and variants without losing a count, level or fitting', () => {
    const fleet = fullFleet(), deck = readDeck('Sillage', fleet)!;
    expect(deck.workers).toBe(CRUSADER.fixedJobs);
    expect(deck.crew.sort()).toEqual(['forged', 'forged', 'human', 'human', 'human', 'vess']);
    expect(deck.fit).toContain('weapon_l3');
    expect(deck.fit).toContain('probe_cradle_enhanced');
    expect(deck.vehicles.map((v) => v.level)).toEqual([3, 2]);
    expect(deck.examples).toHaveLength(6);
    expect(deck.examples.map((v) => v.level)).toEqual([3, 2, 3, 2, 3, 2]);
    expect(deck.stock).toBe(800);
    expect(deck.escorts).toHaveLength(5);
    expect(deck.probes).toHaveLength(5);
    expect(deck.carried.map((p) => p.level)).toEqual([1, 3]);
    expect(deck.locks.filter((p) => p.draw).map((p) => p.size).sort()).toEqual(['l', 'l', 'm', 'm', 's', 's']);
    expect(deck.locks.every((p) => p.guest && fleet.includes(p.guest))).toBe(true);
    expect(deck.locks.filter((p) => p.draw).every((p) => p.guest?.accessories.includes('cargo_netting'))).toBe(true);
  });

  it('draws the known adults on shift only and never counts a member of the bridge crew twice', () => {
    const ship = flagship({ pop: { children: 5, actives: 3, seniors: 4 }, shift: { human: 0, forged: 0, vess: 2 } }, { crewCount: 10 });
    const deck = readDeck(ship.id, [ship])!;
    expect(deck.crew).toEqual(['vess', 'vess']);
    expect(deck.workers).toBe(2);
    expect(deck.residents?.total).toBe(12);
    const empty = flagship({ pop: { children: 5, actives: 0, seniors: 2 }, shift: { human: 0, forged: 0, vess: 0 } });
    expect(readDeck(empty.id, [empty])!.workers).toBe(0);
  });

  it('distinguishes a loose probe, a cradled one and a ship following another carrier', () => {
    const ship = flagship({}, { cradledProbes: [{ id: 'p', level: 2, fuelUnits: 8, hp: 3, name: 'P' }] });
    const probe = hull('here', { hullCategory: 'probe', hullSize: null, probeLevel: 1 });
    const deck = readDeck(ship.id, [ship, probe, { ...probe, id: 'far', x: ship.x + ESCORT_RANGE_PC + 1 },
      { ...probe, id: 'departed', status: 'transit' }, hull('guest', { followShipId: 'other', status: 'hovering' })])!;
    expect(deck.probes).toEqual([probe]);
    expect(deck.carried).toEqual(ship.cradledProbes);
    expect(deck.escorts).toEqual([]);
  });

  it('uses the actual order status, component damage and visible bodies of this captain only', () => {
    const orders = [order('unit', 'starved'), order('item', 'queued'), order('ship', 'running')];
    const ship = flagship({ orders }, { hull: { ...plate, hp: 350 } });
    const planet = { id: 'near', x: 8, y: 3, bodyType: 'planet' } as GalaxyBody;
    const deck = readDeck(ship.id, [ship], [{ ...planet, id: 'beyond', y: 1e5 }, planet], combat())!;
    expect(deck.damage).toBeCloseTo(0.5);
    expect(deck.active?.id).toBe('o-ship');
    expect(deck.skies).toEqual([planet]);
    expect(deck.battle?.engagement?.id).toBe('fight');
    expect(readDeck(ship.id, [ship], [], combat({ id: 'other' }))!.battle).toBeUndefined();
    const waiting = flagship({ orders: [order('unit', 'starved'), order('item', 'no_line')] });
    expect(readDeck(waiting.id, [waiting])!.active).toBeUndefined();
  });
});

it('takes the rotation for this ship only and keeps drive hits separate from gun damage', () => {
  const carrier = flagship();
  const board = combat(), own = board.ships[0]!, station = own.station!;
  const read = () => readDeck(carrier.id, [carrier], [], board)!;
  const watch = { id: 'fight', ships: [own.id], ready: 'other' };
  board.battles = [watch as NonNullable<typeof board.battles>[number]];
  expect(read().ready).toBe(false);
  watch.ready = own.id;
  station.stalled = own.engagement!.round;
  expect(read().ready).toBe(true);
  expect(read().driveHit).toBe(true);
  station.guns = true;
  expect(read().ready).toBe(true);
  watch.id = 'foreign';
  expect(read().ready).toBe(false);
  watch.id = 'fight';
  watch.ships = [];
  expect(read().ready).toBe(false);
  watch.ships = [own.id];
  watch.ready = 'other';
  board.battles[0]!.airTurn = own.id;
  expect(read().ready).toBe(true);
  own.stats.canFire = false;
  expect(read().ready).toBe(false);
  own.stats.canFire = true;
  delete own.station;
  expect(read().ready).toBe(false);
});

it('requires an explicit break-up of this hull in a confirmed debris incident', () => {
  const crossing = { kind: 'hazard', incident: 'mine', hits: [],
    title: 'Debris crossing · Dawn', detail: '3.2 HP lost. The hull broke apart.' } as unknown as CombatReport;
  const holding = { ...crossing, title: 'Debris · Dawn', detail: 'The hull broke apart while holding position in a debris field.' };
  for (const receipt of [crossing, holding]) {
    expect(lossReason('mine', [receipt])).toBe('destroyed');
    expect(lossReason('other', [receipt])).toBe('gone');
    expect(lossReason('mine', [{ ...receipt, kind: 'contact' }])).toBe('gone');
    expect(lossReason('mine', [{ ...receipt, detail: '3.2 HP lost.' }])).toBe('gone');
  }
  expect(lossReason('mine', [{ ...holding, title: 'A new star' }])).toBe('gone');
});
