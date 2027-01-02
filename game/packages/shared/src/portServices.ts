/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Round 66 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Public units and signed terms of the service counter. Only the server
 * knows which prices are proposed and how to arrive at them. */
import { KG_PER_TONNE } from './portMass.js';
export { KG_PER_TONNE, portMass } from './portMass.js';
import { EXCHANGE_MAX_T } from './exchange.js';
import { isStarFuel, splitPayment, STAR_FUELS, type FuelSignature, type StarFuel } from './fuelPayment.js';
import type { ResourceBundle, ResourceId } from './resources.js';

export const PORT_MARGIN = 0.19; // [TUNE]
export const PORT_REDUCTION = 0.5; // [TUNE]
export const PORT_READING_DAYS = 30;
export const PORT_RECEIPTS_PER_PAGE = 50;
export const PORT_MAX_DAYS = 30; // [TUNE]
export const PORT_LEAVE_HOURS = 1; // [TUNE]
export const PORT_SUPPLIES = [...STAR_FUELS, 'food_1', 'food_2', 'food_3', 'water', 'fuel_cells', 'oxygen'] as const;
export const PORT_SERVICES = ['landing', 'berth', 'parking', 'repair', ...PORT_SUPPLIES] as const;
export const PORT_MATERIALS = ['steel_l', 'steel_h', ...PORT_SUPPLIES] as const;
export type PortService = (typeof PORT_SERVICES)[number];
export type PortSupply = (typeof PORT_SUPPLIES)[number];
export type PortMaterial = (typeof PORT_MATERIALS)[number];
export type AllyPrice = 'same' | 'half' | 'free';
export type PortRates = Record<StarFuel, number>;

export function isPortSupply(key: string): key is PortSupply {
  return (PORT_SUPPLIES as readonly string[]).includes(key);
}

export const PORT_PROVISION_KG = 100;

/** Fuel fills the drive by unit. Everything else on the supply shelf
 * is chosen by mass, including air and the cells for a Forged crew. */
export function isPortProvision(service: string) {
  return isPortSupply(service) && !isStarFuel(service);
}

/** Kilograms quoted for one stored tonne of price. Only a price uses
 * this basis. A quantity, reserve or payment always uses the whole mass. */
export function portPriceBasis(service: PortService) {
  return isPortProvision(service) ? PORT_PROVISION_KG : KG_PER_TONNE;
}

export interface PortPrice {
  resource: ResourceId;
  unitT: number;
  /** A repair can be paid at a different price for the work in heavy steel. */
  heavyT?: number;
}

export type PortSetting =
  | { service: PortService; mode: 'default' | 'gift'; ally: AllyPrice }
  | { service: PortService; mode: 'fixed'; ally: AllyPrice; resource: ResourceId; unitT: number }
  | { reserve: PortMaterial; tons: number };

export interface PortTotals {
  earned: ResourceBundle;
  used: ResourceBundle;
}

export interface PortBoard {
  bodyId: string;
  hostId: string;
  name: string;
  ally: boolean;
  excluded: boolean;
  canRepair: boolean;
  /** Quoted gross hull points a day per point of hull capacity. */
  repairRate?: number;
  parking: boolean;
  dwellHours: number;
  prices: Record<PortService, PortPrice>;
  /** Only a visitor on site can sign. */
  rates?: Partial<Record<ResourceId, PortRates>>;
  management?: {
    proposed: Record<PortService, PortPrice>;
    settings: Record<PortService, { mode: 'default' | 'fixed' | 'gift'; ally: AllyPrice }>;
    reserves: ResourceBundle;
    reading: Partial<Record<PortService, PortTotals>>;
  };
}

export interface PortLine {
  service: PortService;
  quantity: number;
  price: PortPrice;
  fuel?: FuelSignature;
  rate?: number;
}
export interface PortOrder {
  ref: string;
  bodyId: string;
  hostId: string;
  ally: boolean;
  payerId: string;
  lines: PortLine[];
  /** A carrier can unload a packaged hull into guest parking. */
  freightId?: string;
}
export interface PortReceipt {
  workId?: string;
  id: string;
  ref: string;
  bodyId: string;
  port: string;
  shipId: string;
  payerId: string;
  at: string;
  line: PortLine;
  delivered: number;
  paid: ResourceBundle;
  fromTankT: number;
  returned: ResourceBundle;
  state: 'open' | 'done' | 'left' | 'steel' | 'closed';
  until?: string;
}

export interface PortTill { cargo: ResourceBundle; tank: StarFuel; tankT: number }

export function portPriceFor(price: PortPrice, ally: AllyPrice, role: 'owner' | 'ally' | 'visitor'): PortPrice {
  const part = role === 'owner' ? 0 : role !== 'ally' || ally === 'same' ? 1 : ally === 'half' ? PORT_REDUCTION : 0;
  return { resource: price.resource, unitT: price.unitT * part,
    ...(price.heavyT != null && { heavyT: price.heavyT * part }) };
}

/** Duration agreed at the workshop, in whole real milliseconds. */
export function portRepairMs(points: number, maxHp: number, rate: number, dayMs: number) {
  return Math.ceil(points * dayMs / (maxHp * rate));
}

export function portLineDue(line: PortLine) {
  return line.quantity * Math.max(line.price.unitT, line.price.heavyT ?? 0);
}

/** The quantity and fixed price each have the exchange minimum. Their
 * product can be smaller, especially for a single pilot or an ally. */
export function validPortCharge(line: PortLine) {
  const due = portLineDue(line);
  return Number.isFinite(due) && due >= 0 && due <= EXCHANGE_MAX_T;
}

export function daysBegun(elapsedMs: number, dayMs: number, signedDays: number) {
  return elapsedMs < 0 ? 0 : Math.min(signedDays, 1 + Math.floor(elapsedMs / dayMs));
}

export function portOrderMatches(line: PortLine, price: PortPrice, rates: PortRates) {
  return line.price.resource === price.resource && line.price.unitT === price.unitT &&
    line.price.heavyT === price.heavyT && (!line.fuel || line.rate === rates[line.fuel.resource]);
}

/** Apply the common preview in order. A berth can spend only what the landing
 * left. The parts are a reading, never an input to settlement. */
export function portPreview(
  { service, quantity, price }: PortLine, rates: PortRates, till: PortTill, chosen?: StarFuel,
) {
  const line: PortLine = { service, quantity, price };
  const fuel = chosen ?? STAR_FUELS[0];
  const parts = splitPayment({ resource: price.resource, dueT: portLineDue(line),
    cargo: till.cargo, fuel, rate: rates[fuel], tankT: fuel === till.tank ? till.tankT : 0 });
  const debitable = !parts.fromTankT || till.tankT - parts.fromTankT < till.tankT;
  const ready = validPortCharge(line) && (!parts.replacedT || (!!chosen && chosen !== service && !parts.shortT && debitable));
  const cargo = { ...till.cargo };
  if (parts.goodT) cargo[price.resource] = (cargo[price.resource] ?? 0) - parts.goodT;
  if (chosen && parts.replacedT) {
    line.fuel = { resource: chosen, maxT: parts.fuelT };
    line.rate = rates[chosen];
    if (parts.fromHoldT) cargo[chosen] = (cargo[chosen] ?? 0) - parts.fromHoldT;
  }
  const left: PortTill = { ...till, cargo, tankT: till.tankT - (chosen ? parts.fromTankT : 0) };
  return { ready, parts, left, line };
}
