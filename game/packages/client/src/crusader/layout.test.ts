/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { expect, it } from 'vitest';
import { ALL_GEAR_KEYS, CRUSADER, HULLS } from '@atg/shared';
import { flagship, fullFleet } from '../testkit/crusader';
import { readDeck } from './manifest';
import { areas, register, overlaps } from './layout';

it('gives every deck a physical location and every lock, tower, warehouse and mount a different key', () => {
  for (const fleet of [[flagship()], fullFleet()]) {
    const deck = readDeck('Sillage', fleet)!, keys = register(deck);
    const places = keys.filter((p) => p.box);
    expect(new Set(places.map((p) => p.area))).toEqual(new Set(areas));
    expect(new Set(keys.map((p) => p.id)).size).toBe(keys.length);
    expect(places.filter((p) => p.kind === 'gun')).toHaveLength(HULLS.combat_l.slots.weapon);
    expect(places.filter((p) => p.kind === 'warehouse')).toHaveLength(CRUSADER.infra.warehouses.length);
    expect(places.filter((p) => p.kind === 'port')).toHaveLength(CRUSADER.infra.spaceports.length);
    expect(places.filter((p) => p.kind === 'lock')).toHaveLength(deck.locks.length);
    expect(overlaps(keys)).toEqual([]);
    expect(overlaps([places[0]!, { ...places[0]!, id: 'collision' }])).toEqual([[places[0]!.id, 'collision']]);
  }
});

it('keeps individual access after the drawing limit and never fills a promise or a bare socket', () => {
  const keys = register(readDeck('Sillage', fullFleet())!);
  for (const [kind, pictured, total] of [['escort', 3, 5], ['loose', 3, 5], ['carried', 2, 2],
    ['part', 10, 10], ['vehicle', 6, 6], ['worker', 6, 6], ['ticket', 0, 3]] as const) {
    const rows = keys.filter((p) => p.kind === kind);
    expect(rows.filter((p) => p.box)).toHaveLength(pictured);
    expect(rows).toHaveLength(total);
  }
  const empty = register(readDeck('Sillage', [flagship()])!);
  expect(empty.some((p) => ['part', 'carried', 'vehicle', 'worker', 'loose', 'ticket', 'escort'].includes(p.kind))).toBe(false);
});

it('preserves selected identities through a refresh or a departure', () => {
  const fleet = fullFleet(), reversed = fleet.slice().reverse();
  const ids = (ships: typeof fleet) => register(readDeck('Sillage', ships)!)
    .filter((p) => p.kind === 'escort').map((p) => p.id).sort();
  expect(ids(fleet)).toEqual(ids(reversed));
  expect(ids(fleet.slice(0, -6)).length).toBeLessThan(ids(fleet).length);
});

it('uses one selectable case per stocked kind up to the shelf limit, with no case for an empty count', () => {
  const count = (n: number) => {
    const items = Object.fromEntries(ALL_GEAR_KEYS.slice(0, n + 1).map((id, i) => [id, i * 7]));
    const ship = flagship({ items });
    const keys = register(readDeck(ship.id, [ship])!);
    expect(overlaps(keys)).toEqual([]);
    const cases = keys.filter((p) => p.kind === 'item');
    expect(cases).toHaveLength(n);
    expect(cases.some((p) => p.id === 'item-' + ALL_GEAR_KEYS[0])).toBe(false);
    return cases.filter((p) => p.box).length;
  };
  expect(count(0)).toBe(0);
  expect(count(1)).toBe(1);
  expect(count(20)).toBe(15);
});
