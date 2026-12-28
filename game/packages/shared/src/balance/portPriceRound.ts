/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** A barter between two nearby ports. All rates enter through the caller.
 * A captain delivers five parts water for four parts preserved food.
 * These are the terms of a trade, never an exchange rate in the game. */
import { GAME_DAY_SECONDS } from '../constants.js';
import { starterStores, watchOf } from '../crewSupplies.js';
import { flightDrive, fuelAndStores, type FlightFit } from '../flight.js';
import { starterProvisions } from '../founding.js';
import { isStarFuel, STAR_FUELS, type FuelRates } from '../fuelPayment.js';
import { keptForPeople } from '../pacedWorks.js';
import { STABLE_PYRAMID, STARTER_POP } from '../popv2.js';
import { PORT_MATERIALS, portPreview, type PortBoard, type PortService, type PortTill } from '../portServices.js';
import { residentNeeds, starterResidents } from '../residents.js';
import { ALL_RESOURCE_IDS, type ResourceBundle } from '../resources.js';
import { containersUsed, ENGINE_TYPES, HULLS, MIN_CREW, type EngineType } from '../ships.js';
import { PEOPLES, type HullSize } from '../types.js';
import { REPAIR_STEEL_H_T_PER_HP, REPAIR_STEEL_T_PER_HP } from '../wear.js';

type Opening = { stock: ResourceBundle; fuel: number; near: number; far: number };
type Quote = { fair: FuelRates; prices: PortBoard['prices'] };
const fills = [1, 0.5, 0] as const;
const day = GAME_DAY_SECONDS * 1000;
const route = HULLS.cargo_s.speedPcPerDay;

function voyage(size: HullSize, engineType: EngineType, cargo: Record<string, number>, first = false) {
  const hull = HULLS[`cargo_${size}`];
  const fit: FlightFit = { hullCategory: 'cargo', hullSize: size, engineType, containers: hull.containers,
    used: containersUsed(cargo), accessories: first ? ['metamorphic_hull'] : [], upgrades: {}, conversions: {} };
  return { fit, drive: flightDrive(fit, 0, false, day)! };
}

/** A minimum grant, at the middle of the opening range of peoples. */
function home({ stock, fuel }: Opening) {
  const children = Math.round(STARTER_POP * STABLE_PYRAMID.children);
  const seniors = Math.round(STARTER_POP * STABLE_PYRAMID.seniors);
  const people = starterResidents({ children, seniors, actives: STARTER_POP - children - seniors }, (a, b) => (a + b) / 2);
  const { water, oxygen, food_1, ...materials } = stock;
  const grant = { ...materials, ...starterProvisions(people, { food: food_1!, water: water!, oxygen: oxygen! }), fuel_hot: fuel };
  return { grant, floor: keptForPeople(residentNeeds(people, true, 0)) };
}

/** Test flight and payment separately. No allowance for an offer at an
 * unreached world, a free refill, or using the fuel being bought to pay. */
function newcomers(opening: Opening, { fair, prices }: Quote) {
  return PEOPLES.flatMap(pilot => ENGINE_TYPES.flatMap(engine => fills.flatMap(fill => {
    const load = HULLS.cargo_s.containers * fill;
    const { fit, drive } = voyage('s', engine, { water: load }, true);
    const crewPeople = watchOf([pilot]);
    const tank = Math.min(drive.tank, opening.fuel);
    const range = fuelAndStores(fit, drive, { crewPeople, survival: starterStores(crewPeople),
      engineType: engine, fuel: { [engine]: tank } });
    return [opening.near, opening.far].map(pc => {
      const reaches = Math.min(range.crewRange!, range.fuelRange!) >= pc;
      const left = tank - pc * drive.burnPerPc;
      const service = `fuel_${engine}` as const;
      const price = prices[service];
      const refill = price.unitT * (tank - left);
      const payer: PortTill = { cargo: {}, tank: price.resource === 'fuel_hot' ? 'fuel_hot' : 'fuel_cold',
        tankT: HULLS.cargo_s.tankU };
      const buy = (quantity: number) => portPreview({ service, price, quantity }, fair[price.resource], payer, payer.tank);
      const short = Math.max(0, pc * voyage('s', engine, {}, true).drive.burnPerPc - left);
      return { pilot, engine, pc, fill, reaches, left, refill, fromHome: opening.fuel - tank,
        helped: reaches && buy(tank - left).ready, passage: short * price.unitT,
        homeEmpty: reaches && (!short || buy(short).ready), crewDays: range.crewDays };
    });
  })));
}

function call({ prices, fair }: Quote, size: HullSize, fill: number, poor: ReturnType<typeof home>) {
  const hull = HULLS[`cargo_${size}`];
  const capacity = hull.containers;
  const sent = capacity * fill, bought = sent * 4 / 5;
  const out = voyage(size, 'hot', { water: sent }), back = voyage(size, 'hot', { food_2: bought });
  const fuel = route * out.drive.burnPerPc, returnFuel = route * back.drive.burnPerPc;
  const watch = watchOf(Array(MIN_CREW[size]).fill('human'));
  const pilot = starterStores(watch, route / out.drive.speed + route / back.drive.speed);
  const stores = { food_2: pilot.food_2, water: pilot.water, oxygen: pilot.oxygen };
  const costs = { landing: prices.landing.unitT, quay: prices.berth.unitT, parking: prices.parking.unitT,
    refill: fuel * prices.fuel_hot.unitT, repair: prices.repair.unitT,
    provisions: Object.entries(stores).reduce((sum, [k, t]) => sum + t * prices[k as keyof typeof stores].unitT, 0) };
  // Actual light work. Parking is an alternative to the quay. Count the
  // inbound burn once, through the pump, and the return at home value.
  const callCost = costs.landing + costs.quay + costs.refill + costs.repair + costs.provisions;
  const value = sent * fair.water.fuel_cold, receipt = bought * fair.food_2.fuel_cold;
  const profit = receipt - value - callCost - returnFuel * fair.fuel_hot.fuel_cold;
  const shares = Object.fromEntries(Object.entries(costs).map(([k, t]) => [k, value ? t / value : null]));
  const taken = { ...stores, fuel_hot: fuel, steel_l: REPAIR_STEEL_T_PER_HP };
  function serve(stock: ResourceBundle) {
    const refused: PortService[] = [];
    let earned = 0, replaced = 0;
    for (const id of Object.keys(taken) as (keyof typeof taken)[]) {
      const service = id === 'steel_l' ? 'repair' : id;
      if ((stock[id] ?? 0) - taken[id] < (poor.floor[id] ?? 0)) { refused.push(service); continue; }
      earned += prices[service].unitT * (service === 'repair' ? 1 : taken[id]);
      replaced += taken[id] * fair[id].fuel_cold;
    }
    return { refused, earned, replaced };
  }
  const rich = { ...poor.grant, food_2: 100, steel_l: 100 };
  // The captain cannot pay the pump from this tank. Check a second
  // payer at this port, then try the return without using the pump.
  const pump = portPreview({ service: 'fuel_hot', price: prices.fuel_hot, quantity: fuel }, fair.fuel_cold,
    { cargo: {}, tank: 'fuel_cold', tankT: hull.tankU }, 'fuel_cold');
  let till: PortTill = { tank: 'fuel_hot', tankT: out.drive.tank - fuel, cargo: {} };
  let paid = true;
  for (const service of ['landing', 'berth', 'food_2', 'water', 'oxygen', 'repair'] as const) {
    const quantity = service === 'landing' || service === 'berth' || service === 'repair' ? 1 : stores[service];
    const price = prices[service];
    const sale = portPreview({ service, quantity, price }, fair[price.resource], till, till.tank);
    paid &&= sale.ready;
    till = sale.left;
  }
  const soloFuel = paid ? till.tankT - returnFuel : null;
  // Include all fuel missing from the tank at home, whether burnt or paid.
  const soloProfit = soloFuel !== null && soloFuel >= 0
    ? receipt - value - (out.drive.tank - soloFuel) * fair.fuel_hot.fuel_cold : null;
  return { size, fill, costs, shares, value, receipt, callCost, profit, poor: serve(poor.grant), rich: serve(rich),
    pumpPaid: pump.ready, soloFuel, soloProfit,
    fixed: profit - 1.5 * fair.ore.fuel_cold };
}

/** Stress the stock account. Paying in another fuel uses two rounded
 * quotes. Value the payment by the amount of the actual material it
 * replaces, then keep the least favourable receipt for each material. */
export function replacementInOtherFuels({ fair, prices }: Quote) {
  const equivalent = { ...prices };
  const markups: number[] = [];
  for (const id of PORT_MATERIALS) {
    const service = id === 'steel_l' || id === 'steel_h' ? 'repair' : id;
    const field = id === 'steel_h' ? 'heavyT' : 'unitT';
    const used = id === 'steel_l' ? REPAIR_STEEL_T_PER_HP : id === 'steel_h' ? REPAIR_STEEL_H_T_PER_HP : 1;
    const price = prices[service];
    const asked = price.resource;
    if (!isStarFuel(asked)) throw new Error('Expected the proposed tariff');
    const due = price[field]!;
    let least = due;
    for (const paid of STAR_FUELS) {
      if (paid === asked || paid === id) continue;
      const replaces = due * fair[asked][paid] / fair[id][paid];
      markups.push(replaces / used - 1);
      least = Math.min(least, replaces * fair[id][asked]);
    }
    equivalent[service] = { ...equivalent[service], [field]: least };
  }
  return { equivalent, markups };
}

export function portPriceRound(opening: Opening, quote: (stock: ResourceBundle) => Quote) {
  const poor = home(opening);
  const old = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 100]));
  // Three worlds at the lower end of the grant, one of each engine.
  const young = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id,
    STAR_FUELS.some(fuel => fuel === id) ? opening.fuel : STAR_FUELS.length * (poor.grant[id] ?? 0)]));
  const worlds = { young, old, empty: { ...old, fuel_cold: 0 }, hoard: { ...old, fuel_cold: 1e9 } };
  const calls = Object.entries(worlds).flatMap(([world, stock]) => {
    const terms = quote(stock);
    return (['s', 'm', 'l'] as const).flatMap(size => fills.map(fill => ({ world, ...call(terms, size, fill, poor) })));
  });
  const changes = ALL_RESOURCE_IDS.map(changed => {
    const low = quote({ ...old, [changed]: 0 }), high = quote({ ...old, [changed]: 1e9 });
    const a = low.fair, b = high.fair;
    let factor = 1;
    for (const good of ALL_RESOURCE_IDS) for (const fuel of STAR_FUELS) {
      factor = Math.max(factor, a[good][fuel] / b[good][fuel], b[good][fuel] / a[good][fuel]);
    }
    const trips = [call(low, 's', 1, poor), call(high, 's', 1, poor)];
    return { changed, factor, trips, profit: Math.min(...trips.map(trip => trip.profit)) };
  });
  return { calls, first: newcomers(opening, quote(young)), changes, peak: Math.max(...changes.map(v => v.factor)) };
}
