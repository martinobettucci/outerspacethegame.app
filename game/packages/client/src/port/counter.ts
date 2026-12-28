/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
import {
  dwellMult, EXCHANGE_MIN_T, FINE_FOOD, isPortSupply, isStarFuel, KG_PER_TONNE, occupiesDock,
  PORT_MAX_DAYS, PORT_PROVISION_KG, portPriceBasis,
  reserveGauge, STAPLE_FOOD, type FoodId, type PortBoard, type PortLine, type PortPrice, type PortService,
  type PortTill, type ResourceBundle, type ResourceId, type StarFuel,
} from '@atg/shared';
import type { ShipView } from '../api';
import { usePortText } from '../exchange/portText';
import { weight } from '../i18n/displayUnits';
import { portServices } from '../i18n/portServices';
import { purseOf } from '../payment/tender';

export type Choice = Exclude<PortService, 'berth'> | 'crew';
export type Visit = {
  bodyId?: string;
  shipId?: string;
  /** A direct movement still needs only the original key when free. */
  shortcut?: 'landing' | 'parking';
  free?: () => unknown;
  freight?: { id: string; name: string };
  refresh?: () => Promise<unknown>;
};

export const decimal = (value: string) => /^([0-9]+([.,][0-9]*)?|[.,][0-9]+)$/.test(value.trim())
  ? Number(value.replace(',', '.')) : NaN;
export const shipName = (ship: { name: string; id: string }) => ship.name + ' · #' + ship.id.slice(0, 6);
export const takesBerth = (ship: ShipView) => occupiesDock(ship.hullCategory, ship.hullSize);
export const dwell = (board: PortBoard, ship: ShipView) => board.dwellHours * dwellMult(ship.accessories);
export const onSite = (ship: ShipView, id: string) => !ship.followShipId &&
  (ship.status === 'hovering' ? ship.hoverBodyId === id :
    ['warehoused', 'docked'].includes(ship.status) && ship.dockedBodyId === id);

export function till(ship: ShipView): PortTill {
  const { cargo, tank } = purseOf(ship);
  return { cargo, tank: tank!.fuel, tankT: tank!.units };
}

export function maximum(ship: ShipView, board: PortBoard, action: PortService) {
  if (action === 'berth' || action === 'landing') return Math.min(PORT_MAX_DAYS, Math.ceil(dwell(board, ship) / 24));
  if (action === 'parking') return PORT_MAX_DAYS;
  if (action === 'repair') return Math.max(0, ship.hull.maxHp - ship.hull.hp);
  if (action === 'oxygen' && ship.survival.oxygen == null) return 0;
  return reserveGauge(ship, action)?.room ?? 0;
}

export function available(ship: ShipView, board: PortBoard, service: PortService) {
  if (board.excluded || !onSite(ship, board.bodyId) || !board.rates || ship.retrievesAt ||
      ship.custody || ship.hullCategory === 'probe' || ship.crusader) return false;
  if (service === 'landing') return ship.status === 'hovering' && !ship.noxWork;
  if (service === 'berth' || ship.status === 'hovering') return false;
  if (service === 'parking') return board.parking && !ship.withoutPort && ship.status === 'docked' && !!ship.hullSize;
  if (service === 'repair' && (!board.canRepair || ship.status !== 'docked')) return false;
  return maximum(ship, board, service) >= EXCHANGE_MIN_T;
}

/** One table for the existing movement keys and the tariff. A small combat
 * hull lands on the field. Its owner signs no days. */
export function asks(board: PortBoard, ship: ShipView, key: 'landing' | 'parking') {
  return board.prices[key].unitT > 0 || (key === 'landing' && takesBerth(ship) && board.prices.berth.unitT > 0);
}

export const chosenFood = (ship: ShipView) => ship.crewPeople.human && ship.crewPeople.vess ? STAPLE_FOOD :
  FINE_FOOD[ship.crewPeople.vess ? 'vess' : 'human'];

export function linesFor(board: PortBoard, ship: ShipView, key: Choice, amount: number, food: FoodId): PortLine[] {
  const line = (service: PortService, quantity: number) => ({ service, price: board.prices[service], quantity });
  if (key === 'landing') return [line('landing', 1), ...(takesBerth(ship) ? [line('berth', amount)] : [])];
  if (key === 'crew') return ([food, 'water', 'oxygen', 'fuel_cells'] as const)
    .filter(good => available(ship, board, good)).map(good => line(good, maximum(ship, board, good)));
  return [line(key, amount)];
}

export function useCounter() {
  const words = usePortText();
  const { number, lang, resourceName } = words;
  const mass = (tons: number) => weight(lang, tons, 'trade');
  const t = portServices[lang];
  const serviceName = (key: PortService) => isPortSupply(key) ? resourceName(key) : t.service[key];
  const each = (key: PortService) => key === 'landing' ? t.perVisit : key === 'repair' ? t.perPoint
    : isStarFuel(key) ? t.perUnit : isPortSupply(key) ? t.perBatch(number(PORT_PROVISION_KG)) : t.perDay;
  const material = (key: ResourceId, n: number) => mass(n) + ' ' + resourceName(key);
  const parcel = (cargo: ResourceBundle, empty = '—') => Object.entries(cargo)
    .filter(([, n]) => n > 0).map(([k, n]) => material(k as ResourceId, n)).join(' + ') || empty;
  const price = (key: PortService, p: PortPrice) => p.heavyT != null && p.heavyT !== p.unitT
    ? t.light + ' · ' + material(p.resource, p.unitT) + ' / ' + t.heavy + ' · ' + material(p.resource, p.heavyT)
    : p.unitT ? material(p.resource, p.unitT * (portPriceBasis(key) / KG_PER_TONNE)) : t.free;
  const quantity = (key: PortService, n: number) => key === 'landing' ? number(n) :
    isStarFuel(key) ? number(n) + ' ' + t.fuelUnit : isPortSupply(key) ? mass(n) :
    number(n) + ' ' + (key === 'repair' ? t.hp : t.day);
  return { ...words, t, mass, serviceName, each, material, parcel, price, quantity };
}

export type FuelChoices = Partial<Record<PortService, StarFuel>>;
