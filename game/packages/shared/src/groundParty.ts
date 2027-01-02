/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29.1 | docs/DESIGN_GUIDE.md §§3.2, 4.4 | docs/DAT.md §14.141 */
import { settlerLosses, settlerTripRisk } from './colonization.js';
import { crewNeeds, crewSize, emptyWatch, type Watch } from './crewSupplies.js';
import { HABITAT } from './orbitals.js';
import { fittedContainers, paxMult } from './passives.js';
import { boardingCapacity } from './popv2.js';
import {
  addResidents, afterDeparture, apportionPeoples, emptyResidents, headcount, peopleCounts, residentTotals,
  type Residents,
} from './residents.js';
import { containersUsedTotal, HULLS } from './ships.js';
import {
  joinTrades, SPECIALISTS, splitTrades, tradeCounts, tradeTotal, TRADES, type Trades, type TradeTargets,
} from './trades.js';
import { PEOPLES, type HullSize, type VehicleSize } from './types.js';
import { VEHICLE_CARGO_CONTAINERS } from './units.js';

/** [TUNE] People per free container. The hold and berths still come from the fitted hull. */
export const LANDING_SEATS: Record<HullSize, number> = { s: 25, m: 60, l: 150 };
export interface LandingTransport {
  hull: keyof typeof HULLS;
  passengers?: number;
  cargo?: Record<string, number>;
  items?: readonly string[];
  vehicles?: readonly VehicleSize[];
  /** A served hold already weighs vehicle freight and sealed parcels. */
  vehicleContainers?: number;
  accessories?: readonly string[];
}
export interface GroundColony { residents: Residents; trades: Trades }
/** As in the census, the two rolls are independent. Every seat here is an adult.
 * TradeTargets supplies the five keys. Values are headcounts, never percentages. */
export interface GroundParty { people: Watch; trades: TradeTargets }

function whole(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Invalid headcount');
  return n;
}

export function landingCapacity(fit: LandingTransport): number {
  const hull = HULLS[fit.hull];
  if (hull.category !== 'civil') return 0;
  const gear = fit.accessories ?? [];
  const vehicles = (fit.vehicles ?? []).reduce((n, size) => n + VEHICLE_CARGO_CONTAINERS[size],
    whole(fit.vehicleContainers ?? 0));
  const used = containersUsedTotal(fit.cargo ?? {}, fit.items, vehicles);
  const space = fittedContainers(hull, gear, undefined) - whole(used);
  const berths = Math.floor((hull.pax ?? 0) * paxMult(gear)) - whole(fit.passengers ?? 0);
  return Math.max(0, Math.min(space * LANDING_SEATS[hull.size], berths));
}

export function rollSize(roll: TradeTargets): number {
  if (Object.keys(roll).length !== TRADES.length) throw new RangeError('Unexpected trade');
  return whole(TRADES.reduce((sum, k) => sum + whole(roll[k]), 0));
}

export function partySize(party: GroundParty) {
  const n = rollSize(party.trades);
  if (Object.keys(party.people).length !== PEOPLES.length) throw new RangeError('Unexpected people');
  for (const p of PEOPLES) whole(party.people[p]);
  if (crewSize(party.people) !== n) throw new RangeError('The two rolls disagree');
  return n;
}

export const emptyParty = (): GroundParty => ({ people: emptyWatch(), trades: tradeCounts({}, 0) });

function specialists({ civilian: _, ...active }: TradeTargets) {
  return active;
}

/** Reuse the census tie-break, including civilian seats, for postings and casualties. */
export function shareRoll(roll: TradeTargets, count: number): TradeTargets {
  const actives = tradeTotal(roll) + roll.civilian;
  if (count === actives) return { ...roll };
  if (!count) return tradeCounts({}, 0);
  if (whole(count) > actives) throw new RangeError('Short roll');
  const { moved } = splitTrades({ active: specialists(roll) }, { actives, seniors: 0 }, { actives: count, seniors: 0 });
  return tradeCounts(moved.active, count);
}

function asResidents(watch: Watch) {
  const r = emptyResidents();
  for (const p of PEOPLES) r[p].actives = watch[p];
  return r;
}

/** A transfer cannot combine fractions of different peoples. The home
 * minimum, in contrast, applies to the whole census after departure. */
export function groundDepartureLimit(residents: Residents) {
  const total = residentTotals(residents);
  const seats = PEOPLES.reduce((n, p) => n + boardingCapacity(residents[p]).actives, 0);
  const reserve = Math.floor(headcount(total) + 1e-9 - HABITAT.leaveAtHome);
  return Math.max(0, Math.min(seats, boardingCapacity(total).actives - 1, reserve));
}

function withdraw(source: GroundColony, request: TradeTargets, exact: boolean) {
  const census = residentTotals(source.residents);
  const available = tradeCounts(source.trades.active, census.actives);
  const seats = emptyResidents();
  for (const p of PEOPLES) seats[p].actives = boardingCapacity(source.residents[p]).actives;
  const wanted = rollSize(request);
  // A stale standing instruction can call only the people who still live here.
  const trades = { ...request };
  for (const k of TRADES) trades[k] = Math.min(trades[k], whole(available[k]));
  const count = Math.min(rollSize(trades), residentTotals(seats).actives);
  if (exact && (count !== wanted || !count)) throw new RangeError('Unavailable party');
  const moved = shareRoll(trades, count);
  const people = apportionPeoples(seats, { children: 0, actives: count, seniors: 0 });
  const active: Trades['active'] = {};
  for (const k of SPECIALISTS) {
    const n = available[k] - moved[k];
    if (n) active[k] = n;
  }
  const left: Trades = { ...source.trades, active };
  if (tradeTotal(left.training) > available.civilian - moved.civilian) {
    left.training = splitTrades({ training: left.training },
      { actives: available.civilian, seniors: 0 }, { actives: moved.civilian, seniors: 0 }).left.training;
  }
  return {
    home: { residents: afterDeparture(source.residents, people), trades: left },
    party: { trades: moved, people: peopleCounts(people) },
  };
}

export function embarkParty(source: GroundColony, request: TradeTargets, fit: LandingTransport,
  duty: 'first' | 'relief' = 'first') {
  const count = rollSize(request);
  if (duty !== 'relief' && count < LANDING_SEATS.s) throw new RangeError('Insufficient first contingent');
  if (count > landingCapacity(fit)) throw new RangeError('Insufficient transport space');
  const { party, home } = withdraw(source, request, true);
  const left = residentTotals(home.residents);
  if (headcount(left) + 1e-9 < HABITAT.leaveAtHome || !boardingCapacity(left).actives) {
    throw new RangeError('Insufficient home reserve');
  }
  const containers = Math.ceil(partySize(party) / LANDING_SEATS[HULLS[fit.hull].size]);
  return { party, home, containers, needs: crewNeeds(party.people) };
}

export function musterDefence(source: GroundColony, request: TradeTargets) {
  return withdraw(source, request, false);
}

export function joinColony(colony: GroundColony, party: GroundParty): GroundColony {
  partySize(party);
  return {
    residents: addResidents(colony.residents, asResidents(party.people)),
    trades: joinTrades(colony.trades, { active: specialists(party.trades) }),
  };
}

export function combineParties(first: GroundParty, second: GroundParty): GroundParty {
  const count = partySize(first) + partySize(second);
  const people = emptyWatch();
  for (const p of PEOPLES) people[p] = first.people[p] + second.people[p];
  const combined = joinTrades({ active: specialists(first.trades) }, { active: specialists(second.trades) });
  return { people, trades: tradeCounts(combined.active, count) };
}

/** Losses come from the trades actually exposed. No second draw of their trades. */
export function partyLosses(party: GroundParty, losses: TradeTargets) {
  partySize(party);
  const count = rollSize(losses);
  const trades = { ...party.trades };
  for (const k of TRADES) trades[k] = whole(trades[k] - losses[k]);
  const fallen = apportionPeoples(asResidents(party.people), { children: 0, actives: count, seniors: 0 });
  const dead = { people: peopleCounts(fallen), trades: losses };
  const people = { ...party.people };
  for (const p of PEOPLES) people[p] -= dead.people[p];
  return { alive: { people, trades }, dead };
}

/** The caller owns the route remainder, shared with ordinary passengers. */
export function crossWithParty(party: GroundParty, pilotDraws: number[], carry: number, localRisk = 1) {
  if (!Number.isFinite(carry) || carry < 0 || carry >= 1) throw new RangeError('Invalid trip remainder');
  const { deaths, carryOut } = settlerLosses(partySize(party), settlerTripRisk(pilotDraws) * localRisk, carry);
  return { ...partyLosses(party, shareRoll(party.trades, deaths)), carry: carryOut };
}
