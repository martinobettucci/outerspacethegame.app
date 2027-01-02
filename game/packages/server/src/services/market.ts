/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { gameNow } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices } from '../messages/catalogue.js';
import { bargain } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { fillReserve, requireSupplyLine } from './lifeSupport.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §1–§3 | docs/GAME_BOOK.md §9, §13 | docs/DESIGN_GUIDE.md §6, §11.1–§11.2 */
/** Local dock and planet forms share the same locked book and settlement as Market. */
import {
  EXCHANGE_SLOT_CUSTOMERS, INNATE_TRADABLE, REPRICE_MIN_INTERVAL_MS,
  dailyCapT, innatePriceMult, isAmmSlot, isExchangeResource, tradableAboveFloor, validExchangeQuantity,
  validateAmmSeed, validateInnateOffer, validateMarketSlot,
  type ExchangeTerms, type FuelSignature, type InnateOffer, type MarketSlot, type ResourceId, type SlotInput,
} from '@atg/shared';
import type pg from 'pg';
import { isExcluded } from './diplomacyAccess.js';
import {
  assertTradeAccess, changeCargo, exchangeTransaction, forbidden, insufficient, lockShip,
  lockWorlds, marketModifiers, missing, moveStock, ms, ownWorld, readStock, recordExchange,
  unavailable, writeHold, type Reader,
} from './exchangeBase.js';
import { exchangeMarkets } from './exchangeBook.js';
import {
  changeLiquidity, lockSlot, registerFixedPrice, registerPool, writeSlots,
} from './exchangePools.js';
import { executeSwap } from './exchangeSwap.js';
import { settlePayment } from './fuelPayment.js';
import { CommandError, governingArchetypes, worldLevelCap } from './planets.js';

function validateTerms(terms: ExchangeTerms) {
  if (![terms.dailyLimitT, terms.absoluteLimitT].every((n) => Number.isFinite(n) && n >= 0)
      || !Array.isArray(terms.whitelist) || terms.whitelist.length > EXCHANGE_SLOT_CUSTOMERS) {
    unavailable(notices.chooseValidCustomerVolumeLimits);
  }
}

export function setMarketSlot(
  pool: pg.Pool, player: string, bodyId: string, marketId: string, slotIndex: number,
  input: SlotInput, opts: { nowMs?: number } = {},
) {
  return exchangeTransaction(pool, async (c) => {
    const invalid = validateMarketSlot(input);
    if (invalid) unavailable(invalid);
    validateTerms(input);
    await ownWorld(c, bodyId, player);
    const { slot, slots } = await lockSlot(c, { bodyId, marketId, slotIndex });
    if (isAmmSlot(slot)) unavailable(notices.poolStaysOpenUntilEveryProvider);
    const updated = await registerFixedPrice(c, marketId, slotIndex, slot, input, opts.nowMs ?? gameNow());
    slots[slotIndex] = { ...input, rateUpdatedAtMs: updated };
    await writeSlots(c, marketId, slots);
    return { slots };
  });
}

export interface AmmSlotView extends ExchangeTerms {
  mode: 'amm';
  slotIndex: number;
  x: ResourceId;
  y: ResourceId;
  rx: number;
  ry: number;
  spot: number;
  lpFeeBp: number;
  houseFeeBp: number;
}

export interface MarketView {
  buildingId: string;
  level: number;
  slots: ((MarketSlot & { slotIndex: number; payableStockT: number }) | AmmSlotView)[];
}

export function listMarkets(
  pool: pg.Pool, player: string, bodyId: string, nowMs = gameNow(),
): Promise<MarketView[]> {
  return exchangeTransaction(pool, async (c) => {
    const { rows: [world] } = await c.query(
      `SELECT owner_id,name FROM bodies WHERE id=$1 AND body_type='planet' AND
         (owner_id=$2 OR EXISTS(SELECT 1 FROM ships WHERE owner_id=$2
           AND status='docked' AND docked_body_id=$1))`, [bodyId, player],
    );
    if (!world?.owner_id) forbidden(notices.dockPortSeeAvailablePairs);
    await assertTradeAccess(c, bodyId, player);
    const { houseBp, dailyMultiplier } = await marketModifiers(c, bodyId, world.owner_id, player);
    const markets = await exchangeMarkets(c, player, {
      id: bodyId, name: world.name, own: world.owner_id === player, ships: [],
    }, await readStock(c, bodyId, nowMs), houseBp, [], nowMs);
    return markets.map((m) => {
      const slots: MarketView['slots'] = [];
      for (const pair of m.slots) {
        if (!pair || pair.mode === 'listing' || !pair.available || (pair.mode === 'fixed' && pair.stockT === null)) continue;
        // @spec docs/BACKLOG.md#O5-23. 0 still means no limit.
        const cap = dailyCapT(pair, dailyMultiplier);
        const terms = {
          slotIndex: pair.index, dailyLimitT: Number.isFinite(cap) ? cap : 0,
          absoluteLimitT: pair.absoluteLimitT, whitelist: pair.whitelist,
        };
        if (pair.mode === 'amm') {
          slots.push({
            ...terms, mode: 'amm', x: pair.x, y: pair.y,
            rx: Math.floor(pair.rx * 1000) / 1000, ry: Math.floor(pair.ry * 1000) / 1000,
            spot: Math.round(pair.ry / pair.rx * 10_000) / 10_000,
            lpFeeBp: pair.lpBp, houseFeeBp: pair.houseBp,
          });
        } else {
          slots.push({
            ...terms, give: pair.give, get: pair.get, rate: pair.rate,
            payableStockT: Math.floor(pair.stockT! * 10) / 10,
            rateUpdatedAtMs: ms(pair.nextPriceAt) - REPRICE_MIN_INTERVAL_MS,
          });
        }
      }
      return { buildingId: m.id, level: m.level, slots };
    });
  }, true);
}

export async function executeTrade(
  pool: pg.Pool, player: string, marketId: string, slotIndex: number,
  shipId: string, giveT: number, opts: { nowMs?: number } = {},
) {
  const { gaveT, gotT, gotResource } = await executeSwap(pool, player,
    { action: 'fixed', marketId, slotIndex, shipId, giveT }, opts.nowMs);
  return { gaveT, gotT, gotResource };
}

export function seedAmmPool(
  pool: pg.Pool, player: string, bodyId: string, marketId: string, slotIndex: number,
  input: ExchangeTerms & { x: string; y: string; depositX: number; depositY: number },
  opts: { nowMs?: number } = {},
) {
  return exchangeTransaction(pool, async (c) => {
    const invalid = validateAmmSeed(input, isExchangeResource);
    if (invalid) unavailable(invalid);
    validateTerms(input);
    const nowMs = opts.nowMs ?? gameNow();
    await ownWorld(c, bodyId, player);
    const { market, slot, slots } = await lockSlot(c, { bodyId, marketId, slotIndex });
    if (market.level < 2) unavailable(await worldLevelCap(c, bodyId, 'market') < 2
      ? notices.liquidityPoolsBeyondWorld : notices.liquidityPoolsRequireMarketL2);
    if (isAmmSlot(slot)) unavailable(notices.ammPoolOccupiesSlotWithdraw);
    if (slot) unavailable(notices.closeFixedPairOpeningPool);
    await registerPool(c, marketId, slotIndex, player);
    slots[slotIndex] = {
      mode: 'amm', pool: {
        x: input.x as ResourceId, y: input.y as ResourceId,
        rx: input.depositX, ry: input.depositY, seededAtMs: nowMs,
      },
      dailyLimitT: input.dailyLimitT, absoluteLimitT: input.absoluteLimitT, whitelist: input.whitelist,
    };
    await writeSlots(c, marketId, slots);
    await moveStock(c, bodyId, { [input.x]: -input.depositX, [input.y]: -input.depositY }, nowMs);
    return { slots };
  });
}

export async function ammLiquidity(
  pool: pg.Pool, player: string, bodyId: string, marketId: string, slotIndex: number,
  input: { action: 'add'; tonsX: number } | { action: 'remove'; pct: number },
  opts: { nowMs?: number } = {},
) {
  const { slots } = await changeLiquidity(pool, player, { bodyId, marketId, slotIndex, ...input }, opts.nowMs, true);
  return { slots };
}

export async function executeAmmTrade(
  pool: pg.Pool, player: string, marketId: string, slotIndex: number, shipId: string,
  give: string, giveT: number, opts: { nowMs?: number } = {},
) {
  const { gaveT, gotT, gotResource, lpFeeT, houseFeeT, spotAfter } = await executeSwap(
    pool, player, { action: 'amm', marketId, slotIndex, shipId, give, giveT }, opts.nowMs,
  );
  return { gaveT, gotT, gotResource, lpFeeT, houseFeeT, spotAfter };
}

export interface AmmRouteResult {
  gotT: number;
  gotResource: ResourceId;
  midResource: ResourceId | null;
  legs: {
    buildingId: string;
    slotIndex: number;
    give: ResourceId;
    gaveT: number;
    got: ResourceId;
    gotT: number;
    lpFeeT: number;
    houseFeeT: number;
  }[];
}

export async function executeAmmRoute(
  pool: pg.Pool, player: string, bodyId: string, shipId: string, give: string,
  get: string, giveT: number, opts: { nowMs?: number } = {},
): Promise<AmmRouteResult> {
  const { gotT, gotResource, midResource, legs } = await executeSwap(
    pool, player, { action: 'route', bodyId, shipId, give, get, giveT }, opts.nowMs,
  );
  return { gotT, gotResource, midResource, legs };
}

async function mercantile(c: Reader, bodyId: string, owner: string) {
  const powers = await governingArchetypes(c, bodyId, owner);
  return !!powers.length && powers.every((p) => p === 'mercantile');
}

async function requireMercantile(c: Reader, bodyId: string, owner: string) {
  if (!(await mercantile(c, bodyId, owner))) {
    throw new CommandError('mask_denied', notices.hospitalityRequiresFullyMercantileGovernment);
  }
}

export function setInnateOffers(pool: pg.Pool, player: string, bodyId: string, offers: InnateOffer[]) {
  return exchangeTransaction(pool, async (c) => {
    if (offers.length > INNATE_TRADABLE.length) unavailable(notices.offerEachHospitalityResourceOnce);
    const seen = new Set<string>();
    for (const offer of offers) {
      const invalid = validateInnateOffer(offer);
      if (invalid) unavailable(invalid);
      if (seen.has(offer.sell)) unavailable(notices.offerEachHospitalityResourceOnce);
      seen.add(offer.sell);
    }
    await ownWorld(c, bodyId, player);
    await requireMercantile(c, bodyId, player);
    await c.query(
      `UPDATE bodies SET config=config || jsonb_build_object('innateOffers',$2::jsonb) WHERE id=$1`,
      [bodyId, JSON.stringify(offers)],
    );
    return { offers };
  });
}

export interface InnateOfferView extends InnateOffer {
  offerIndex: number;
  availableT: number;
}

export function listInnateOffers(
  pool: pg.Pool, player: string, bodyId: string, nowMs = gameNow(),
): Promise<InnateOfferView[]> {
  return exchangeTransaction(pool, async (c) => {
    const { rows: [world] } = await c.query(
      "SELECT owner_id,config FROM bodies WHERE id=$1 AND body_type='planet'", [bodyId],
    );
    if (!world) missing(notices.unknownWorld);
    if (!world.owner_id) return [];
    if (world.owner_id !== player) {
      const { rowCount } = await c.query(
        `SELECT 1 FROM ships WHERE owner_id=$2 AND
          ((status='docked' AND docked_body_id=$1) OR (status='hovering' AND hover_body_id=$1)) LIMIT 1`,
        [bodyId, player],
      );
      if (!rowCount || await isExcluded(c, bodyId, player)) forbidden(notices.cannotRequestHospitalityHere);
    }
    if (!await mercantile(c, bodyId, world.owner_id)) return [];
    const stock = await readStock(c, bodyId, nowMs);
    const offers: InnateOffer[] = world.config?.innateOffers ?? [];
    return offers.map((offer, offerIndex) => ({
      ...offer, offerIndex,
      availableT: Math.floor(tradableAboveFloor(stock[offer.sell as ResourceId] ?? 0, offer.keepFloorT) * 10) / 10,
    }));
  }, true);
}

export function executeInnateTrade(
  pool: pg.Pool, player: string, bodyId: string, offerIndex: number, shipId: string,
  buyT: number,
  opts: { nowMs?: number; stores?:boolean; expected?: { sell: string; want: string; maxT: number }; fuel?: FuelSignature } = {},
) {
  return exchangeTransaction(pool, async (c) => {
    if (!validExchangeQuantity(buyT)) unavailable(notices.choosePositiveAmount);
    const nowMs = opts.nowMs ?? gameNow();
    const world = (await lockWorlds(c, [bodyId])).get(bodyId)!;
    if (!world.owner_id) unavailable(notices.worldNoHost);
    await requireMercantile(c, bodyId, world.owner_id);
    if (await isExcluded(c, bodyId, player)) forbidden(notices.cannotRequestHospitalityHere);
    const offer: InnateOffer | undefined = world.config?.innateOffers?.[offerIndex];
    if (!offer) missing(notices.offerClosed);
    const ship = await lockShip(c, bodyId, player, shipId, true);
    await settleStore(c, ship, nowMs);
    const paidT = buyT * offer.price * innatePriceMult(ship.accessories ?? []);
    const { expected } = opts;
    if(opts.stores&&!expected)unavailable(notices.reviewPriceFillingReservoir);
    if (expected && (expected.sell !== offer.sell || expected.want !== offer.want ||
        !Number.isFinite(expected.maxT) || paidT > expected.maxT)) {
      unavailable(notices.hostChangedPriceOrPair);
    }
    const stock = await readStock(c, bodyId, nowMs, true);
    if (tradableAboveFloor(stock[offer.sell as ResourceId] ?? 0, offer.keepFloorT) < buyT) {
      insufficient(notices.remainingStockReservedByHost);
    }
    const { received, receivedT, fuel } = await settlePayment(c, {
      ship, bodyId, resource: offer.want, dueT: paidT, buying: offer.sell, nowMs,
      tender: { fuel: opts.fuel }, channel: 'hospitality',
      delivery: opts.stores ? undefined : { resource: offer.sell as ResourceId, tons: buyT },
    });
    if(!isExchangeResource(offer.sell))unavailable(notices.supplyTypeChanged);
    const delivery=opts.stores?await fillReserve(c,ship,offer.sell,buyT,nowMs):undefined;
    if(!delivery){
      await requireSupplyLine(c,ship,nowMs);
      changeCargo(ship, offer.sell, buyT);
    }
    await writeHold(c, ship, nowMs);
    await recordExchange(c, player, world.owner_id, receivedT, buyT, nowMs);
    await moveStock(c, bodyId, { ...received, [offer.sell]: -buyT }, nowMs);
    const {rows:[sale]} = await c.query(
      `INSERT INTO trades(market_building_id,body_id,trader,slot_index,gave_resource,gave_t,
                           got_resource,got_t,created_at)
       VALUES(NULL,$1,$2,-1,$3,$4,$5,$6,$7) RETURNING id`,
      [bodyId, player, offer.want, paidT, offer.sell, buyT, new Date(nowMs)],
    );
    await bargain(c,nowMs,{id:String(sale.id),trader:player,owner:world.owner_id,world:bodyId,ship:ship.id,channel:'innate_hospitality',
   give:offer.want,take:offer.sell,given:paidT,taken:buyT,fee:0});
    return { boughtT: buyT, paidT, paidResource: offer.want as ResourceId,
      ...(fuel && { paidFuel: { resource: fuel.resource, tons: fuel.tons } }),...(delivery?{delivery}:{}) };
  });
}
