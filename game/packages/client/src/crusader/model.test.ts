/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import { ALL_GEAR_KEYS } from '@atg/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whole } from '../scenes/three/sideview/pace';
import { combat, flagship, fullFleet, order, plate } from '../testkit/crusader';
import type { Deck } from './manifest';
import { readDeck } from './manifest';
import { UpperWorks } from './model';
import { checkDeck } from './deckCheck';

vi.mock('../scenes/three/decodedPicture', () => ({
  loadPicture: async () => new T.Texture(), closePicture: () => undefined,
}));

const built: UpperWorks[] = [];
function open(deck: Deck) {
  const view = new UpperWorks();
  built.push(view);
  whole(view.build(deck));
  view.tick(2000, 0, false);
  return view;
}
afterEach(() => { built.splice(0).forEach((view) => view.dispose()); });

describe('The upper works in relief', () => {
  it('moves only a running tool, freezes sky-independent machinery, people, guns and jets on a hold', () => {
    const view = open(readDeck('Sillage', fullFleet(), [], combat())!);
    const snapshot = () => {
      const poses: number[] = [];
      view.root.updateMatrixWorld(true);
      view.root.traverseVisible((o) => poses.push(...o.matrixWorld.elements));
      return poses;
    };
    const slip = view.root.getObjectByName('hoist-ship')!;
    const press = view.root.getObjectByName('hoist-item')!;
    const gun = view.root.getObjectByName('mount-0')!;
    const x = slip.position.x, p = press.position.y, angle = gun.rotation.y;
    for (let i = 0; i < 80; i++) view.tick(2000 + i * 30, 0.03, false);
    expect(slip.position.x).not.toBe(x);
    expect(press.position.y).toBe(p);
    expect(gun.rotation.y).not.toBe(angle);
    view.tick(5000, 0.1, true);
    const held = snapshot();
    view.tick(9500, 0.1, true);
    expect(snapshot()).toEqual(held);
    expect(view.clock).toBeCloseTo(2.4);
  });

  it('keeps the fixed hull and the fitted loads between polls, updates damage and stops a starved tool', () => {
    const fleet = fullFleet(), deck = readDeck('Sillage', fleet)!;
    const view = open(deck), keel = view.root.getObjectByName('keel'), rack = view.root.getObjectByName('loads');
    const changed = flagship({ ...deck.ship.crusader, orders: [order('ship', 'starved')] },
      { ...deck.ship, hull: { ...plate, hp: 700 } });
    expect(view.root.getObjectByName('scars')!.visible).toBe(true);
    view.reconcile(readDeck('Sillage', [changed, ...fleet.slice(1)])!);
    expect(view.root.getObjectByName('keel')).toBe(keel);
    expect(view.root.getObjectByName('loads')).toBe(rack);
    const slip = view.root.getObjectByName('hoist-ship')!;
    view.tick(3000, 0.1, false);
    const pose = slip.position.x;
    view.tick(4000, 0.1, false);
    expect(slip.position.x).toBe(pose);
    expect(view.root.getObjectByName('scars')!.visible).toBe(false);
    view.reconcile(readDeck('Sillage', [flagship()])!);
    expect(view.root.getObjectByName('loads')).not.toBe(rack);
    expect(view.root.getObjectByName('keel')).toBe(keel);
    expect(view.envelopes.size).toBe(0);
  });

  it.each(['ship', 'item', 'unit'] as const)('checks the actual solids in motion with a full ship and a %s job', (kind) => {
    const fleet = fullFleet();
    const ticket = order(kind, 'running');
    ticket.stepsDone = ticket.stepsTotal - 1;
    fleet[0]!.crusader!.orders = [ticket];
    const action = combat();
    const deck = readDeck('Sillage', fleet, [], action)!;
    const shot = combat({ station: { ...action.ships[0]!.station!, fired: 7 } });
    const report = checkDeck(deck, 70, readDeck('Sillage', fleet, [], shot)!);
    console.info(kind, report);
    expect(report.roundTrip).toBeLessThan(70);
    expect(report.shots).toBeGreaterThan(0);
    expect(report.samples).toBe(700);
    expect(report.static).toBeGreaterThan(500);
    expect(report.moving).toBeGreaterThan(60);
    expect(report.people).toBe(6);
    expect(report.loads).toBe(30);
    expect(report.contacts).toEqual([]);
  }, 45000);

  it('detects an actual hoist entering its own workpiece', () => {
    const original = UpperWorks.prototype.tick;
    const jam = vi.spyOn(UpperWorks.prototype, 'tick').mockImplementation(function (this: UpperWorks, ...args) {
      const burn = original.apply(this, args);
      this.root.getObjectByName('hoist-ship')!.position.y = 8.6;
      return burn;
    });
    try {
      const report = checkDeck(readDeck('Sillage', fullFleet())!, 0.3);
      expect(report.contacts.some(([pair]) => pair.includes('hoist-ship') && pair.includes('blank-ship'))).toBe(true);
    } finally { jam.mockRestore(); }
  });
});

it('shows only a new confirmed shot, marks a damaged turret and freezes jets during the launch', () => {
  const ship = flagship({}, { status: 'transit', mission: {
    departedAt: new Date(1500).toISOString(), arrivesAt: new Date(52000).toISOString(),
  } as NonNullable<ReturnType<typeof flagship>['mission']> });
  const board = combat(), station = board.ships[0]!.station!;
  const read = () => readDeck('Sillage', [ship], [], board)!;
  const view = open(read()), flash = view.root.getObjectByName('flash-0')!, base = view.root.getObjectByName('mount-0')!;
  expect(flash.visible).toBe(false);
  station.fired = 7;
  view.reconcile(read());
  view.tick(2120, 0.03, false);
  expect(flash.visible).toBe(true);
  for (let i = 0; i < 10; i++) view.tick(2160 + i * 30, 0.03, false);
  view.reconcile(read());
  view.tick(2500, 0.03, false);
  expect(flash.visible).toBe(false);
  station.guns = true;
  view.reconcile(read());
  const angle = base.rotation.y;
  view.tick(2550, 0.03, false);
  expect(base.rotation.y).not.toBe(angle);
  expect(view.root.getObjectByName('fault-0')!.visible).toBe(true);
  const first = view.tick(3400, 0.03, true);
  expect(view.tick(5200, 0.03, true)).toEqual(first);
  expect(view.tick(6000, 0.03, false).thrust).toBeGreaterThan(first.thrust);
});

it('trains only on the assigned turn and never mistakes a gap in Defence for a fresh volley', () => {
  const fleet = [flagship()], board = combat(), station = board.ships[0]!.station!;
  const watch = { id: 'fight', ships: ['Sillage'], ready: 'Sillage' };
  board.battles = [watch as NonNullable<typeof board.battles>[number]];
  const read = () => readDeck('Sillage', fleet, [], board)!;
  const view = open(read()), flash = view.root.getObjectByName('flash-0')!, base = view.root.getObjectByName('mount-0')!;
  view.tick(2100, 0.1, false);
  const bearing = base.rotation.y;
  station.fired = 7;
  watch.ready = 'other';
  view.reconcile(read());
  view.tick(2130, 0.03, false);
  expect(base.rotation.y).toBe(bearing);
  expect(flash.visible).toBe(true);
  view.tick(2160, 0.03, true);
  view.tick(2200, 0.03, false);
  expect(flash.visible).toBe(false);
  watch.ready = 'Sillage';
  delete board.ships[0]!.station;
  view.reconcile(read());
  view.tick(2230, 0.03, false);
  expect(base.rotation.y).toBe(bearing);
  expect(flash.visible).toBe(false);
  board.ships[0]!.station = station;
  view.reconcile(read());
  view.tick(2260, 0.03, false);
  expect(flash.visible).toBe(false);
  station.fired = 6;
  view.reconcile(read());
  view.tick(2290, 0.03, false);
  expect(flash.visible).toBe(false);
});

it('clears the alarm lights, installed transponder, fully exposed scars and a recoiling turret on a damaged hull', () => {
  const full = fullFleet(), carrier = full[0]!, board = combat();
  carrier.hull = { ...plate, hp: 1 };
  carrier.accessories = ['beacon_transponder', ...carrier.accessories];
  carrier.transponderOn = true;
  carrier.crusader!.items = Object.fromEntries(ALL_GEAR_KEYS.map((k) => [k, 2]));
  const station = board.ships[0]!.station!;
  station.guns = true;
  station.sensors = true;
  const shot = combat({ station: { ...station, fired: 7 } });
  const result = checkDeck(readDeck('Sillage', full, [], board)!, 9, readDeck('Sillage', full, [], shot)!);
  expect(result.shots).toBe(1);
  expect(result.contacts).toEqual([]);
});
