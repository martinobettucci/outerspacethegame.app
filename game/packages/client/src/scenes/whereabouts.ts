/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 14, 17, 21 | docs/DAT.md §§14.77, 14.230 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.241 | docs/MANUAL_PLAN.md §§10.74, 10.217 */
import { occupiesDock, type CombatShip, type ExchangeShip, type ShipContact } from '@atg/shared';
import type { ShipView } from '../api';
import { term } from '../i18n/catalogue';
import { whereLabels } from '../i18n/whereLabels';

export type Place = 'flight' | 'anchor' | 'orbit' | 'ground' | 'dock' | 'warehouse' | 'aboard';
export type Craft = Pick<
  ShipView,
  'id' | 'status' | 'hullCategory' | 'hullSize' | 'followShipId' | 'standingPort'
> & {
  /** Absent for a contact: the reading names no world of another captain. */
  dockedBodyId?: string | null;
  hoverBodyId?: string | null;
};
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
      if (world !== null) {
        // The reading of the colony wins: it follows a work just ordered.
        const port = (world === undefined ? undefined : ports.get(world)) ?? ship.standingPort;
        const berthed = occupiesDock(ship.hullCategory, ship.hullSize) && port !== false;
        return { place: berthed ? 'dock' : 'ground', bodyId: world ?? null };
      }
      return ship.followShipId
        ? { place: 'aboard', bodyId: null }
        : { place: 'anchor', bodyId: null };
    case 'warehoused':
      return world ? { place: 'warehouse', bodyId: world } : { place: 'anchor', bodyId: null };
    case 'colonizing':
      return world ? { place: 'ground', bodyId: world } : { place: 'anchor', bodyId: null };
    case 'cargo':
      return { place: 'aboard', bodyId: world ?? null };
  }
  // An escort shares the course of its flagship, never its own last fix.
  const leader = ship.followShipId ? fleet.get(ship.followShipId) : undefined;
  if (leader && leader.id !== ship.id && !leader.followShipId) return whereabouts(leader, fleet, ports);
  if (ship.status === 'transit') return { place: 'flight', bodyId: null };
  if (ship.status === 'hovering' && ship.hoverBodyId !== null)
    return { place: 'orbit', bodyId: ship.hoverBodyId ?? null };
  return { place: 'anchor', bodyId: null };
}

type Lang = 'en' | 'fr';
/** French duty words that the catalogue writes for a resting station. */
const dutyFr: Record<string, string> = {
  idle: 'en attente',
  derelict: 'épave',
  stranded: 'en panne',
  colonizing: 'colonisation',
  sealed: 'sous scellés',
  packing: 'conditionnement',
};
/** A state that is no place: at anchor, a wreck, a founding, a custody. */
export function stateWord(status: string, lang: Lang) {
  return (lang === 'fr' && dutyFr[status]) || term(lang, status);
}
/** The word of the world list for a place, written like a state. */
export function placeName(place: Exclude<Place, 'anchor'>, lang: Lang) {
  const word = whereLabels[lang].places[place];
  return word.charAt(0).toLocaleLowerCase(lang) + word.slice(1);
}
/** These states say more than the place does, and keep their word. */
const ownWord = new Set(['stranded', 'derelict', 'colonizing']);

/** The one word for the place of a craft, on every screen. It reads like the
 * state words beside it: a screen that capitalises them capitalises it too.
 * `fleet` holds the carrier of a craft that follows or boards one.
 * @spec docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
export function placeWord(craft: Craft, lang: Lang, fleet: readonly Craft[] = []) {
  if (ownWord.has(craft.status)) return stateWord(craft.status, lang);
  const leader = craft.followShipId ? fleet.find((other) => other.id === craft.followShipId) : undefined;
  const { place } = whereabouts(craft, new Map(leader ? [[leader.id, leader]] : []));
  return place === 'anchor' ? stateWord(craft.status, lang) : placeName(place, lang);
}

/** The same word where a screen writes its states with a capital. */
export function placeTitle(craft: Craft, lang: Lang, fleet: readonly Craft[] = []) {
  const word = placeWord(craft, lang, fleet);
  return word.charAt(0).toLocaleUpperCase(lang) + word.slice(1);
}

/** The sheet of one's own hull on the defence screens. */
export function combatCraft(sheet: CombatShip): Craft {
  return {
    id: sheet.id,
    status: sheet.status as Craft['status'],
    hullCategory: sheet.category,
    hullSize: sheet.size,
    followShipId: sheet.followShipId ?? null,
    standingPort: sheet.standingPort,
    dockedBodyId: sheet.status === 'hovering' ? null : sheet.bodyId,
    hoverBodyId: sheet.status === 'hovering' ? sheet.bodyId : null,
  };
}
/** The sheet of one's own hull at an exchange port: docked on it or above it. */
export function exchangeCraft(sheet: ExchangeShip): Craft {
  return {
    id: sheet.id,
    status: sheet.docked ? 'docked' : 'hovering',
    hullCategory: sheet.hull.hullCategory as Craft['hullCategory'],
    hullSize: sheet.hull.hullSize as Craft['hullSize'],
    followShipId: null,
    standingPort: sheet.standingPort,
  };
}
/** A hull of another captain says its state and its hull, never its world:
 * a craft of a berth class in a field there still reads as at the dock. */
export function contactCraft(contact: Pick<ShipContact, 'status' | 'category' | 'size'>): Craft {
  return {
    id: '',
    status: contact.status as Craft['status'],
    hullCategory: contact.category,
    hullSize: contact.size,
    followShipId: null,
  };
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
