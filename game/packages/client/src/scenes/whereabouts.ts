/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 14, 17, 21 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { occupiesDock } from '@atg/shared';
import type { ShipView } from '../api';

export type Place = 'flight' | 'anchor' | 'orbit' | 'ground' | 'dock' | 'warehouse' | 'aboard';
export type Craft = Pick<
  ShipView,
  'id' | 'status' | 'hullCategory' | 'hullSize' | 'dockedBodyId' | 'hoverBodyId' | 'followShipId'
>;
export interface Station {
  place: Place;
  /** The world that holds the craft, or that it circles. */
  bodyId: string | null;
}
/** Worlds whose port is known. An absent world has not been read yet. */
export type Ports = ReadonlyMap<string, boolean>;

const landed: readonly Place[] = ['ground', 'dock', 'warehouse'];
export const isLanded = (place: Place) => landed.includes(place);

/** One reading of the states the server already sends. An unknown state
 * stays at anchor: a craft never leaves the chart without a reason. */
export function whereabouts(
  ship: Craft,
  fleet: ReadonlyMap<string, Craft> = new Map(),
  ports: Ports = new Map(),
): Station {
  const world = ship.dockedBodyId;
  switch (ship.status) {
    case 'docked':
      if (world) {
        const berthed = occupiesDock(ship.hullCategory, ship.hullSize) && ports.get(world) !== false;
        return { place: berthed ? 'dock' : 'ground', bodyId: world };
      }
      return ship.followShipId
        ? { place: 'aboard', bodyId: null }
        : { place: 'anchor', bodyId: null };
    case 'warehoused':
      return world ? { place: 'warehouse', bodyId: world } : { place: 'anchor', bodyId: null };
    case 'colonizing':
      return world ? { place: 'ground', bodyId: world } : { place: 'anchor', bodyId: null };
    case 'cargo':
      return { place: 'aboard', bodyId: world };
  }
  // An escort shares the course of its flagship, never its own last fix.
  const leader = ship.followShipId ? fleet.get(ship.followShipId) : undefined;
  if (leader && leader.id !== ship.id && !leader.followShipId) return whereabouts(leader, fleet, ports);
  if (ship.status === 'transit') return { place: 'flight', bodyId: null };
  if (ship.status === 'hovering' && ship.hoverBodyId) return { place: 'orbit', bodyId: ship.hoverBodyId };
  return { place: 'anchor', bodyId: null };
}

/** What the chart draws, and what each visible world holds instead. A craft
 * whose world is not on the chart keeps its own marker there. */
export function chartStations<S extends Craft>(
  ships: readonly S[],
  worlds: ReadonlySet<string>,
  ports?: Ports,
) {
  const fleet = new Map(ships.map((s) => [s.id, s]));
  const stations = new Map<string, Station>();
  const held = new Map<string, number>();
  const drawn: S[] = [];
  for (const ship of ships) {
    let station = whereabouts(ship, fleet, ports);
    const { place, bodyId } = station;
    const visible = !!bodyId && worlds.has(bodyId);
    if (isLanded(place) && visible) held.set(bodyId, (held.get(bodyId) ?? 0) + 1);
    else if (place === 'aboard' && (ship.status === 'cargo' || fleet.has(ship.followShipId ?? ''))) {
      // The carrier shows its own collars, and a hold hides its freight.
    } else {
      if (place !== 'flight' && !visible) station = { place: 'anchor', bodyId: null };
      drawn.push(ship);
    }
    stations.set(ship.id, station);
  }
  return { drawn, stations, held };
}

export const rosterPlaces = ['ground', 'dock', 'warehouse', 'orbit'] as const;
export type RosterPlace = (typeof rosterPlaces)[number];
/** The craft of one world, grouped in reading order. Empty groups are left out. */
export function worldRoster<S extends Craft & { name: string }>(
  ships: readonly S[],
  bodyId: string,
  ports?: Ports,
) {
  const fleet = new Map(ships.map((s) => [s.id, s]));
  const at = ships.flatMap((ship) => {
    const station = whereabouts(ship, fleet, ports);
    return station.bodyId === bodyId ? [{ ship, place: station.place }] : [];
  });
  return rosterPlaces.flatMap((place) => {
    const craft = at
      .filter((entry) => entry.place === place)
      .map((entry) => entry.ship)
      .sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));
    return craft.length ? [{ place, craft }] : [];
  });
}
