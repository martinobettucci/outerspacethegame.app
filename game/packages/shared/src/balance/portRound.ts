/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-10 | docs/BALANCE_LOG.md Round 61 */
/** A working month with no extraction. The caller supplies the real server
 * quotes. The balance runner never needs to know how a quote is made. */
import { crewNeeds } from '../crewSupplies.js';
import { flightDrive, fuelAndStores, type FlightFit } from '../flight.js';
import type { FuelRates } from '../fuelPayment.js';
import {
  daysBegun, PORT_READING_DAYS, PORT_REDUCTION, portPreview, type PortBoard, type PortTill,
} from '../portServices.js';
import { residentNeeds, residentsOf } from '../residents.js';
import { HULLS } from '../ships.js';
import { REPAIR_STEEL_T_PER_HP, repairHpPerDay } from '../wear.js';

type Prices = PortBoard['prices'];

function home(fair: FuelRates, prices: Prices, day: number, tank: number, escort = false) {
  const pilot = { human: 0, forged: 1, vess: 0 };
  const need = crewNeeds(pilot, 7);
  const initial = escort ? HULLS.cargo_s.tankU : tank;
  let till: PortTill = { tank: escort ? 'fuel_cold' : 'fuel_hot', tankT: initial, cargo: {} };
  // An escort buys hot fuel for an empty ship, never with hot fuel itself.
  const loading = escort ? [['fuel_hot', 20] as const] : [];
  for (const [service, quantity] of [...loading, ['water', need.water], ['fuel_cells', need.cells]] as const) {
    const price = prices[service];
    const quote = portPreview({ service, price, quantity }, fair[price.resource], till, till.tank);
    if (!quote.ready) return { paid: 0, range: 0, days: 0 };
    till = quote.left;
  }
  const fit: FlightFit = { hullCategory: 'cargo', hullSize: 's', engineType: 'hot',
    containers: HULLS.cargo_s.containers, used: 0, upgrades: {}, accessories: [], conversions: {} };
  const drive = flightDrive(fit, 0, false, day)!;
  const reach = fuelAndStores(fit, drive, { engineType: 'hot', fuel: { hot: escort ? 20 : till.tankT },
    crewPeople: pilot, survival: { water: need.water, cells: need.cells } });
  return { paid: initial - till.tankT, range: Math.min(reach.fuelRange!, reach.crewRange!), days: reach.crewDays };
}

export function portRound(fair: FuelRates, prices: Prices, speed: number) {
  const day = 86_400_000 / speed, days = PORT_READING_DAYS;
  const hull = HULLS.cargo_s, hp = 20;
  const work = hp / repairHpPerDay(hull.armorHp, 1);
  const steel = hp * REPAIR_STEEL_T_PER_HP;
  const needs = residentNeeds(residentsOf({ actives: 700, children: 0, seniors: 0 }, null), false, 0);
  const subsistence = days * (needs.food * fair.food_2.fuel_cold + needs.water * fair.water.fuel_cold);
  const pilot = crewNeeds({ human: 1, forged: 0, vess: 0 }, hull.survivalCrewDays);
  const supplies = [['food_2', pilot.food], ['water', pilot.water], ['oxygen', pilot.oxygen], ['fuel_hot', 10]] as const;
  const cost = steel * fair.steel_l.fuel_cold + supplies.reduce((a, [good, t]) => a + t * fair[good].fuel_cold, 0);
  // Only the steel actually worked is earned. Return the unearned ceiling.
  const earned = hp * prices.repair.unitT + supplies.reduce((a, [good, t]) => a + t * prices[good].unitT, 0);
  function month(bookings: number, freight = 0, berth = 0, part = 1) {
    let calls = 0, charges = 0;
    for (let i = 0; i < bookings; i++) {
      const arrival = i * days * day / bookings;
      const departure = arrival + work * day;
      if (departure > days * day) continue;
      calls++;
      charges += daysBegun(departure - arrival, day, 1) * berth;
    }
    const income = calls * earned * part + charges;
    const replaced = (calls * cost + subsistence) * (1 + freight);
    return { calls, income, replaced, net: income - replaced, workshopDays: calls * work,
      steelT: calls * steel, waterT: calls * pilot.water + days * needs.water };
  }
  return { cost, earned, markup: earned / cost - 1, subsistence,
    breakEven: earned > cost ? Math.ceil(subsistence / (earned - cost)) : null,
    quiet: month(0), busy: month(days * 4), full: month(Math.floor(days / work)),
    freight: month(days * 4, 0.05), expensive: month(days * 4, 0.15),
    half: month(days * 4, 0, 0, PORT_REDUCTION), berth: month(days * 4, 0.15, 0.6),
    pilot: home(fair, prices, day, 20), empty: home(fair, prices, day, 0), helped: home(fair, prices, day, 0, true) };
}
