/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { decimal, pair } from '../messages/facts.js';
import {
  HULLS,
  OXYGEN_RATION_RATIO,
  effectiveTankU,
  programmePurchase,
  programmeSale,
  safetyChecks,
  survivalCapacityT,
  survivalCapacityMult,
  type FlightProgramme,
  type HullCategory,
  type HullSize,
  type Passage,
  type ResourceId,
} from '@atg/shared';
import { evalShipFuelTotal, evalShipHull, evalShipSurvival } from '../sim/shipDrain.js';
import { checkBerth } from './diplomacyPorts.js';
import { canUseTrade } from './diplomacyAccess.js';
import { watchContacts } from './combatIntel.js';
import { CommandError } from './planets.js';
import { readStock } from './exchangeBase.js';
import { lockedPaths } from './exchangeSwap.js';
import { endpoint, denied, gateTerms, position, type FlightContext } from './flightSnapshot.js';

function hull(ctx: FlightContext) {
  return HULLS[(ctx.ship.hull_category + '_' + ctx.ship.hull_size) as `${HullCategory}_${HullSize}`];
}
function ratio(amount: number | null, capacity: number): number | null {
  return amount === null || capacity <= 0 ? null : Math.min(100, Math.max(0, (100 * amount) / capacity));
}
export function tankPercent(ctx: FlightContext) {
  return ratio(
    evalShipFuelTotal(ctx.ship, ctx.now),
    effectiveTankU(hull(ctx)?.tankU ?? 0, ctx.ship.upgrades),
  );
}

async function tradeReadings(ctx: FlightContext, p: Passage) {
  const { c, now, player } = ctx,
    world = endpoint(ctx, p.away);
  // A public invitation to land does not grant remote access to the book.
  if (
    world.owner_id !== player &&
    (!(await canUseTrade(c, world.id, player)) ||
      !(
        await c.query(
          `SELECT 1 FROM ships WHERE owner_id=$1 AND docked_body_id=$2
      AND status='docked' AND hull_category IN ('cargo','civil') LIMIT 1`,
          [player, world.id],
        )
      ).rowCount)
  )
    return;
  const book = await lockedPaths(c, world, player, now);
  const sell = programmeSale(book, p.out.resource, 'fuel_cells', p.out.tons);
  const buy = programmePurchase(book, 'fuel_cells', p.back.resource, p.back.tons);
  return {
    sell: { [p.out.resource]: { value: sell ? sell.getT / p.out.tons : null, observedAtMs: now } },
    buy: { [p.back.resource]: { value: buy ? buy.giveT / p.back.tons : null, observedAtMs: now } },
  };
}

export async function checkDeparture(ctx: FlightContext, p: FlightProgramme, returning = false) {
  if (!p.checks.length) return;
  const { c, now, ship, player } = ctx;
  const asks = (kind: safetyChecks.CheckKind) => p.checks.some((r) => r.kind === kind);
  function reading<T>(value: T | null) {
    return { value, observedAtMs: now };
  }
  const stores = evalShipSurvival(ship, now),
    body = evalShipHull(ship, now);
  const {
    rows: [crew],
  } = await c.query(
    "SELECT count(*)::int AS n FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1",
    [ship.id],
  );
  const capacity =
    survivalCapacityT(hull(ctx)?.survivalCrewDays ?? 0, Number(crew.n)) *
    survivalCapacityMult(ship.accessories ?? []);
  const gauges = {
    fuel: reading(tankPercent(ctx)),
    food: reading(ratio(stores.food, capacity)),
    water: reading(ratio(stores.water, capacity)),
    oxygen: reading(ratio(stores.oxygen, capacity * OXYGEN_RATION_RATIO)),
    hull: reading(ratio(body.hp, body.maxHp)),
  };
  const quiet = asks('quiet') ? reading(await watchContacts(c, player, now, position(ship))) : undefined;
  const toll =
    p.kind === 'trade' && p.gate && asks('toll') ? reading((await gateTerms(ctx, p)).due) : undefined;
  const prices = p.kind === 'trade' && asks('price') ? await tradeReadings(ctx, p) : undefined;
  const stock: Partial<Record<'home' | 'away', Record<string, safetyChecks.Reading<number>>>> = {};
  let rights: safetyChecks.FlightFacts['rights'];
  if (p.kind === 'trade' || p.kind === 'shuttle') {
    for (const port of ['home', 'away'] as const) {
      const world = endpoint(ctx, p[port]);
      if (world.owner_id !== player || !p.checks.some((s) => s.kind === 'stock' && s.port === port))
        continue;
      const inventory = await readStock(c, world.id, now, true);
      const values: Record<string, safetyChecks.Reading<number>> = {};
      for (const rule of p.checks)
        if (rule.kind === 'stock' && rule.port === port)
          values[rule.resource] = reading(inventory[rule.resource as ResourceId] ?? 0);
      stock[port] = values;
    }
    if (asks('rights')) {
      const [origin, destination] = returning ? [p.away, p.home] : [p.home, p.away];
      let land = true;
      try {
        await checkBerth(c, destination.id, { ...ship, flight_origin_id: origin.id }, false);
      } catch (error) {
        if (!(error instanceof CommandError)) throw error;
        land = false;
      }
      rights = {
        land: reading(land),
        trade: reading(await canUseTrade(c, destination.id, player)),
        store: reading(land && endpoint(ctx, destination).owner_id === player),
      };
    }
  }
  const answer = safetyChecks.evaluateChecks(p.checks, {
    nowMs: now,
    maxAgeMs: 0,
    gauges,
    quiet,
    rights,
    toll,
    stock,
    prices,
  });
  const first = answer.results.find((s) => s.status !== 'ok');
  if (first) {
    const value = first.measured;
    const detail =
      first.status === 'unknown'
        ? 'No current reading'
        : typeof value === 'number'
          ? Number(value.toFixed(5))
          : typeof value === 'boolean'
            ? value
              ? 'granted'
              : 'denied'
            : value?.nearestContact == null
              ? 'unseen'
              : value.nearestContact.toFixed(2) + ' pc';
    const translated=first.status==='unknown'?'Aucun relevé actuel':
      typeof value==='number'?decimal(Number(value.toFixed(5))):
      typeof value==='boolean'?(value?'accordé':'refusé'):
      value?.nearestContact==null?'hors de vue':decimal(value.nearestContact.toFixed(2))+' pc';
    denied(pair(
     safetyChecks.describeCheck(first.check, 'en') + ' · ' + detail,
     safetyChecks.describeCheck(first.check, 'fr') + ' · ' + translated
    ));
  }
}
