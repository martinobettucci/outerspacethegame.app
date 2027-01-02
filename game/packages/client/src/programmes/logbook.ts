/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import {
  ALL_RESOURCE_IDS,
  containersUsedTotal,
  gateTollMult,
  isExchangeResource,
  programmePoints,
  programmeTape,
  samePosition,
  shuttleForecast,
  type FlightProgramme,
  type Consignment,
  type ResourceId,
  type ApprovedPoint,
  type Shuttle,
  type Manoeuvre,
  type safetyChecks,
} from '@atg/shared';
import { resourceName } from '../i18n/terms';
import { percentSign } from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';
import type { GalaxyBody, ShipView, StargateView, PlanetDetail } from '../api';
import { passages, type Via, type Anchorage } from './Pilotage';
export type Language = 'en' | 'fr';
export type Mode = FlightProgramme['kind'];
export type WorldSnapshot = Pick<PlanetDetail, 'stock' | 'storageCapT' | 'storageUsedT'>;
export const modes: Record<Mode, [string, string]> = {
  shuttle: ['Supply shuttle', 'Navette'],
  trade: ['Trade circuit', 'Commerce'],
  patrol: ['Patrol', 'Patrouille'],
  escort: ['Escort', 'Escorte'],
  support: ['Refuel', 'Soutien'],
};
const labels: Record<Manoeuvre['kind'], [string, string]> = {
  load: ['Load', 'Charger'],
  unload: ['Deliver', 'Livrer'],
  fly: ['Fly to', 'Vol vers'],
  arrive: ['Confirm arrival', 'Constater l’arrivée'],
  land: ['Land', 'Atterrir'],
  gate: ['Cross gate', 'Franchir la porte'],
  sell: ['Sell', 'Vendre'],
  buy: ['Buy', 'Acheter'],
  receipts: ['Bank remainder', 'Rendre le solde'],
  refill: ['Refuel', 'Faire le plein'],
  intercept: ['Intercept', 'Rejoindre'],
  meet: ['Rendezvous', 'Rendez-vous'],
  transfer: ['Transfer fuel', 'Transférer'],
  guard: ['Guard', 'Protéger'],
};
export function modeName(mode: Mode, lang: Language) {
  return modes[mode][lang === 'fr' ? 1 : 0];
}
export const point = (p: ApprovedPoint): ApprovedPoint => ({ id: p.id, x: p.x, y: p.y });
export const origin = (ship: ShipView) => ({ x: ship.x, y: ship.y });
/** Bind the shared resource names to the language of the desk. */
export const resourceNamer = (lang: Language) => (id: string) => resourceName(lang, id);
export const resource = (id: string): ResourceId => {
  if (!isExchangeResource(id)) throw Error('Unknown commodity');
  return id;
};
export const supplies = ALL_RESOURCE_IDS.filter(isExchangeResource);
const stocks = {
  en: supplies.map((id) => ({ id, name: resourceName('en', id) })),
  fr: supplies.map((id) => ({ id, name: resourceName('fr', id) })),
};
export const goodsFor = (lang: Language) => stocks[lang];
export const spare = (s: ShipView) =>
  Math.max(0, s.containers - containersUsedTotal(s.cargo, s.itemCargo, s.vehicleContainers));
export function portOf(p: GalaxyBody): Anchorage {
  return { ...point(p), own: p.owned, name: p.name };
}
export function readyPorts(planets: GalaxyBody[]) {
  return planets.filter((p) => p.bodyType === 'planet' && !p.annihilated && p.ownerId).map(portOf);
}
export function gatePaths(home: Anchorage, ports: Anchorage[], gates: StargateView[], ship: ShipView, lang: Language = 'en') {
  const known = gates
    .filter((g) => g.status === 'active' && g.admitted !== false && !g.lostBodyId)
    .map((g) => ({
      id: g.id,
      a: g.aBodyId,
      b: g.bBodyId,
      resource: g.tollAmount > 0 ? g.tollResource : null,
      toll: g.tollAmount,
    }));
  if (!known.length) return [];
  const discount = gateTollMult(ship.accessories);
  return ports
    .filter((q) => q.id !== home.id)
    .flatMap((away) =>
      passages(home, away, ports, known, discount).map((via) => ({
        id: via.key,
        port: away.id,
        name: via.entry.name + ' → ' + via.exit.name + ' · ' + routeValue(via.distance, lang, 1) + ' pc',
        resource: via.gate.resource,
        toll: via.fee,
        via,
      })),
    );
}
export function routeTicket(
  p: FlightProgramme,
  points: readonly GalaxyBody[],
  fleet: ShipView[],
  lang: Language,
) {
  const fr = lang === 'fr',
    names = new Map(points.map((w) => [w.id, w.name]));
  return programmeTape(p).map((s) => {
    const where =
      'port' in s
        ? (names.get(s.port.id) ?? (fr ? 'Hors champ' : 'Off chart'))
        : (fleet.find((h) => h.id === s.leader)?.name ?? (fr ? 'Hors flotte' : 'Out of fleet'));
    const name = labels[s.kind][fr ? 1 : 0] + ' · ' + where;
    let description = '';
    if ('cargo' in s)
      description =
        resourceName(lang, s.cargo.resource) +
        ' · ' +
        routeValue(s.cargo.tons, lang) +
        ' T' +
        (s.kind === 'load' ? (fr ? ' · conserver ' : ' · retain ') + routeValue(s.cargo.floor, lang) + ' T' : '');
    else if (p.kind === 'trade') {
      if (s.kind === 'gate' && p.gate)
        description = p.gate.resource
          ? '≤ ' + routeValue(p.gate.tollCap, lang) + ' T · ' + resourceName(lang, p.gate.resource)
          : fr
            ? 'Gratuit'
            : 'No toll';
      if (s.kind === 'sell')
        description =
          resourceName(lang, p.out.resource) + ' ≥ ' + routeValue(p.out.minimum, lang) + (fr ? ' piles/T' : ' cells/T');
      if (s.kind === 'buy')
        description =
          routeValue(p.back.tons, lang) +
          ' T · ' +
          resourceName(lang, p.back.resource) +
          ' ≤ ' +
          routeValue(p.back.maximum, lang) +
          (fr ? ' piles/T' : ' cells/T');
      if (s.kind === 'refill') description = '< ' + p.refillBelow + percentSign(lang);
    } else if (p.kind === 'support' && s.kind === 'transfer')
      description = resourceName(lang, p.resource) + ' ≤ ' + routeValue(p.limit, lang) + ' u';
    return { name, description };
  });
}
export function scopeError(p: FlightProgramme, checks: readonly safetyChecks.GateCheck[], lang: Language) {
  const fr = lang === 'fr';
  for (const c of checks) {
    if (
      (c.kind === 'stock' && p.kind !== 'shuttle' && p.kind !== 'trade') ||
      (c.kind === 'rights' && p.kind !== 'trade' && p.kind !== 'shuttle')
    )
      return fr
        ? 'Les droits et stocks nécessitent deux ports.'
        : 'Stock and rights require a two-port route.';
    if (c.kind === 'toll' && !(p.kind === 'trade' && p.gate))
      return fr ? 'Choisissez une porte pour contrôler le péage.' : 'The toll check requires a gate.';
    if (
      c.kind === 'price' &&
      !(p.kind === 'trade' && c.resource === (c.side === 'sell' ? p.out.resource : p.back.resource))
    )
      return fr
        ? 'Choisissez la marchandise correspondant à la vente ou à l’achat.'
        : 'Choose the signed good for this side of the trade.';
  }
  return null;
}
export function preflight(
  p: FlightProgramme,
  ship: ShipView,
  ports: GalaxyBody[],
  fleet: ShipView[],
  via: Via | undefined,
  lang: Language,
) {
  const fr = lang === 'fr';
  if (
    !samePosition(p.start, ship) ||
    programmePoints(p).some(
      (x) => !ports.some((q) => q.id === x.id && !q.annihilated && samePosition(x, q)),
    )
  )
    return fr ? 'Position modifiée. Reprendre le tracé.' : 'A position changed. Plot the course again.';
  if ('leader' in p && !fleet.some((h) => h.id === p.leader))
    return fr ? 'Chef de file absent.' : 'Lead ship unavailable.';
  if ('home' in p) {
    if (ship.dockedBodyId !== p.home.id || !ports.some((q) => q.owned && q.id === p.home.id))
      return fr ? 'Le quai a changé.' : 'The berth has changed.';
    if (p.kind === 'shuttle' && !ports.some((q) => q.owned && q.id === p.away.id))
      return fr ? 'La navette dessert vos mondes.' : 'The shuttle can only supply your own worlds.';
    if (p.kind === 'trade' && p.gate) {
      if (!via || via.gate.resource !== p.gate.resource || p.gate.tollCap < via.fee)
        return fr ? 'Relire les conditions de passage.' : 'Review the gate terms again.';
      if (via.gate.resource && (ship.cargo[via.gate.resource] ?? 0) + 1e-9 < 2 * via.fee)
        return fr ? 'Embarquez deux péages à part.' : 'Carry two separate toll payments first.';
    }
  }
  return scopeError(p, p.checks, lang);
}

const available = (n: number) => Math.floor(Math.max(0, n) * 1_000_000) / 1_000_000;
function site(p: WorldSnapshot) {
  const stocks = Object.fromEntries(supplies.map((r) => [r, available(p.stock[r]?.amount ?? 0)]));
  // @spec docs/BACKLOG.md#O5-23. A delivery may overfill: the store never stops a shuttle.
  return { stocks, freeT: shuttleForecast.MAX_READING_T, acceptsCargo: true };
}
export function predictSupply(p: Shuttle, free: number, home: WorldSnapshot, away?: WorldSnapshot) {
  const line = (c: Consignment) => ({ resource: c.resource, amountT: c.tons, floorT: c.floor });
  return shuttleForecast.forecast({
    trips: 10,
    shipFreeHoldT: free,
    manifest: { out: line(p.out), back: p.back ? line(p.back) : null },
    home: site(home),
    receiver: away ? { ...site(away), owned: true } : null,
    previewLimit: 2,
  });
}
