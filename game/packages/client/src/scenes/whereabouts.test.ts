/** @verifies docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { describe, expect, it } from 'vitest';
import { chartStations, whereabouts, worldRoster, type Craft } from './whereabouts';

const craft = (id: string, over: Partial<Craft> = {}): Craft & { name: string } => ({
  id,
  name: id,
  status: 'docked',
  hullCategory: 'cargo',
  hullSize: 's',
  dockedBodyId: null,
  hoverBodyId: null,
  followShipId: null,
  ...over,
});
const home = { dockedBodyId: 'home' };

describe('where one craft is', () => {
  it.each([
    [{ status: 'transit' }, 'flight', null],
    [{ status: 'idle' }, 'anchor', null],
    [{ status: 'stranded' }, 'anchor', null],
    [{ status: 'hovering', hoverBodyId: 'home' }, 'orbit', 'home'],
    [{ status: 'docked', ...home }, 'dock', 'home'],
    [{ status: 'docked', ...home, hullCategory: 'personal', hullSize: null }, 'ground', 'home'],
    [{ status: 'docked', ...home, hullCategory: 'combat' }, 'ground', 'home'],
    [{ status: 'docked', ...home, hullCategory: 'combat', hullSize: 'm' }, 'dock', 'home'],
    [{ status: 'colonizing', ...home, hullCategory: 'civil' }, 'ground', 'home'],
    [{ status: 'warehoused', ...home }, 'warehouse', 'home'],
    [{ status: 'docked', followShipId: 'carrier' }, 'aboard', null],
    [{ status: 'cargo' }, 'aboard', null],
    [{ status: 'docked' }, 'anchor', null],
    [{ status: 'warehoused' }, 'anchor', null],
    [{ status: 'something new' }, 'anchor', null],
  ] as const)('%o reads as %s', (state, place, bodyId) => {
    expect(whereabouts(craft('a', state))).toEqual({ place, bodyId });
  });

  it('puts a docked hull on bare ground only when the world is known to have no port', () => {
    const ship = craft('a', home);
    expect(whereabouts(ship, new Map(), new Map([['home', false]])).place).toBe('ground');
    expect(whereabouts(ship, new Map(), new Map([['home', true]])).place).toBe('dock');
    expect(whereabouts(ship, new Map(), new Map([['other', false]])).place).toBe('dock');
  });

  it('gives an escort the state of its flagship, but never loops', () => {
    const lead = craft('lead', { status: 'hovering', hoverBodyId: 'home' });
    const wing = craft('wing', { status: 'idle', followShipId: 'lead' });
    expect(whereabouts(wing, new Map([['lead', lead]]))).toEqual({ place: 'orbit', bodyId: 'home' });
    expect(whereabouts(wing).place).toBe('anchor');
    const self = craft('self', { status: 'idle', followShipId: 'self' });
    expect(whereabouts(self, new Map([['self', self]])).place).toBe('anchor');
  });
});

describe('the chart', () => {
  const fleet = [
    craft('sovereign', { ...home, hullCategory: 'personal', hullSize: null }),
    craft('berthed', home),
    craft('stored', { ...home, status: 'warehoused' }),
    craft('flying', { status: 'transit' }),
    craft('circling', { status: 'hovering', hoverBodyId: 'home' }),
    craft('lost', { dockedBodyId: 'unseen' }),
    craft('carrier', { status: 'idle', hullCategory: 'combat', hullSize: 'l' }),
    craft('guest', { followShipId: 'carrier' }),
    craft('orphan', { followShipId: 'gone' }),
  ];
  it('drops only what its worlds or carriers hold, and counts it', () => {
    const { drawn, stations, held } = chartStations(fleet, new Set(['home']));
    expect(drawn.map((s) => s.id)).toEqual(['flying', 'circling', 'lost', 'carrier', 'orphan']);
    expect([...held]).toEqual([['home', 3]]);
    expect(stations.size).toBe(fleet.length);
    // No disc to stand on: the craft keeps its own marker.
    expect(stations.get('lost')).toEqual({ place: 'anchor', bodyId: null });
  });
  it('lists every craft of a world once, in reading order', () => {
    const groups = worldRoster(fleet, 'home');
    expect(groups.map((g) => [g.place, g.craft.map((s) => s.id)])).toEqual([
      ['ground', ['sovereign']],
      ['dock', ['berthed']],
      ['warehouse', ['stored']],
      ['orbit', ['circling']],
    ]);
    expect(worldRoster(fleet, 'elsewhere')).toEqual([]);
  });
});
