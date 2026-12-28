/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1, 11.5, 11.7 | docs/DESIGN_GUIDE.md §3.5, §11.5 | docs/SCHEMA.md §125 | docs/DAT.md §14.106 */
/**
 * The rates of a world: tonnes of each star-fuel for one tonne of each good.
 * A rate that the owner has not set follows the fair value. How that value is
 * found stays on the server.
 */
import { gameNow } from '../sim/devClock.js';
import {
  FUEL_RATE_MAX, FUEL_RATE_MIN, isExchangeResource, STAR_FUELS, validFuelRate,
  type FuelRates, type FuelTerms, type ResourceId, type StarFuel,
} from '@atg/shared';
import type pg from 'pg';
import { notices } from '../messages/catalogue.js';
import {
  censusTotals, exchangeTransaction, forbidden, ownWorld, unavailable, type Reader,
} from './exchangeBase.js';
import { balancedRates } from './fairValue.js';

/** One global reading. The proposal never contains its inputs. */
export async function proposedRates(c: Reader): Promise<FuelRates> {
  return balancedRates(await censusTotals(c));
}

async function chosenRates(c: Reader, bodyId: string) {
  const { rows } = await c.query<{ resource: ResourceId; fuel: StarFuel; rate: number }>(
    'SELECT resource,fuel,rate FROM world_fuel_rates WHERE body_id=$1', [bodyId],
  );
  return rows.filter((row) => isExchangeResource(row.resource));
}

function applied(proposed: FuelRates, chosen: Awaited<ReturnType<typeof chosenRates>>): FuelRates {
  const rates = structuredClone(proposed);
  for (const { resource, fuel, rate } of chosen) rates[resource][fuel] = Number(rate);
  return rates;
}

/** Rates that a payment on this world uses. The caller holds the world. */
export async function worldFuelRates(c: Reader, bodyId: string, proposal?: FuelRates): Promise<FuelRates> {
  return applied(proposal ?? await proposedRates(c), await chosenRates(c, bodyId));
}

/** One reader per transaction. A board can show many sales at the same port.
 * A sealed snapshot needs neither the current census nor a port lookup. */
export function saleRates(c: Reader) {
  let proposed: Promise<FuelRates> | undefined;
  const fair = () => proposed ??= proposedRates(c);
  const worlds = new Map<string, Promise<FuelRates>>();
  type Port = { id: string; owner_id: string };
  type Quote<T> = { rateSource: 'port' | 'fair'; fuelRates: T };
  type Rates = Record<StarFuel, number>;
  function read(port: Port, seller: string): Promise<Quote<FuelRates>>;
  function read(port: Port, seller: string, resource: ResourceId, kept?: Rates | null): Promise<Quote<Rates>>;
  async function read(port: Port, seller: string, resource?: ResourceId, kept?: Rates | null): Promise<Quote<FuelRates | Rates>> {
    const rateSource = port.owner_id === seller ? 'port' : 'fair';
    if (kept) return { rateSource, fuelRates: kept };
    if (rateSource === 'port' && !worlds.has(port.id)) {
      worlds.set(port.id, fair().then(async (rates) => applied(rates, await chosenRates(c, port.id))));
    }
    const table = await (rateSource === 'fair' ? fair() : worlds.get(port.id)!);
    return { rateSource, fuelRates: resource ? table[resource] : table };
  }
  return read;
}

/** The owner reads the proposal beside the rates. A captain on the spot reads
 * the asked rates, and nothing that tells who set them. */
export function fuelTerms(pool: pg.Pool, player: string, bodyId: string): Promise<FuelTerms> {
  return exchangeTransaction(pool, async (c) => {
    const { rows: [world] } = await c.query(
      `SELECT owner_id, EXISTS(SELECT 1 FROM ships WHERE owner_id=$2 AND
         ((status='docked' AND docked_body_id=b.id) OR (status='hovering' AND hover_body_id=b.id) OR
          (status='hovering' AND line_course->'held'->'world'->>'id'=b.id::text AND EXISTS
            (SELECT FROM ships host WHERE host.id=ships.follow_ship_id AND host.owner_id=$2 AND host.hover_body_id=b.id)))) AS present
       FROM bodies b WHERE id=$1 AND body_type='planet'`, [bodyId, player],
    );
    if (!world?.owner_id || (world.owner_id !== player && !world.present)) {
      forbidden(notices.fuelRatesOnSite);
    }
    const proposed = await proposedRates(c);
    const chosen = await chosenRates(c, bodyId);
    const terms: FuelTerms = { bodyId, rates: applied(proposed, chosen) };
    if (world.owner_id !== player) return terms;
    const owned: NonNullable<FuelTerms['chosen']> = {};
    for (const { resource, fuel } of chosen) (owned[resource] ??= []).push(fuel);
    return { ...terms, proposed, chosen: owned };
  }, true);
}

/** Null returns a rate to the proposal. */
export async function setFuelRates(
  pool: pg.Pool, player: string, bodyId: string,
  input: { resource: string; rates: Partial<Record<StarFuel, number | null>> }, nowMs = gameNow(),
): Promise<FuelTerms> {
  await exchangeTransaction(pool, async (c) => {
    const { resource } = input;
    if (!isExchangeResource(resource)) unavailable(notices.chooseKnownResource);
    await ownWorld(c, bodyId, player);
    for (const fuel of STAR_FUELS) {
      const rate = input.rates[fuel];
      if (rate === undefined) continue;
      if (resource === fuel) unavailable(notices.fuelWorthItself);
      if (rate === null) {
        await c.query('DELETE FROM world_fuel_rates WHERE body_id=$1 AND resource=$2 AND fuel=$3',
          [bodyId, resource, fuel]);
        continue;
      }
      if (!validFuelRate(rate)) unavailable(notices.fuelRateRange(FUEL_RATE_MIN, FUEL_RATE_MAX));
      await c.query(
        `INSERT INTO world_fuel_rates(body_id,resource,fuel,rate,updated_at) VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(body_id,resource,fuel) DO UPDATE SET rate=EXCLUDED.rate,updated_at=EXCLUDED.updated_at`,
        [bodyId, resource, fuel, rate, new Date(nowMs)],
      );
    }
  });
  return fuelTerms(pool, player, bodyId);
}

/** A new owner starts from the proposal, never from the rates of the former one. */
export async function forgetFuelRates(c: pg.PoolClient, bodyId: string) {
  await c.query('DELETE FROM world_fuel_rates WHERE body_id=$1', [bodyId]);
}
