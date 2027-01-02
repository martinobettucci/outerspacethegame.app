/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import {
  SPECIALISTS, LANDING_SEATS, afterDeparture, allocateSettlerDeaths, apportionPeoples, combineParties,
  crossWithParty, embarkParty, emptyResidents, headcount, joinColony, landingCapacity, otherPeoples, partySize,
  residentTotals, residentsOf, rollSize, settlerLosses, settlerTripRisk, splitTrades,
  type GroundColony, type GroundManifest, type HullSize, type LandingTransport, type PartyDraft, type Trades,
} from '@atg/shared';
import type pg from 'pg';
import { guards } from '../messages/catalogue.js';
import { CommandError } from './planets.js';

type Row = pg.QueryResultRow;

export function passengerFit(ship: Row): LandingTransport {
  return { hull: `civil_${ship.hull_size as HullSize}`, cargo: ship.cargo, items: ship.item_cargo,
    accessories: ship.accessories, passengers: ship.settlers, vehicleContainers: Number(ship.vehicle_containers ?? 0) };
}

export function loadGroup(colony: GroundColony, draft: Extract<PartyDraft, {kind: 'load'}>, ship: Row) {
  const fit = passengerFit(ship);
  const n = rollSize(draft.trades);
  if (!draft.operationId && n < LANDING_SEATS.s)
    throw new CommandError('not_available', guards.groundFirst(LANDING_SEATS.s));
  if (n > landingCapacity(fit)) throw new CommandError('not_available', guards.groundCapacity);
  try {
    return embarkParty(colony, draft.trades, fit, draft.operationId ? 'relief' : 'first');
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new CommandError('not_available', guards.groundReserve);
  }
}

/** Undo exactly the named addition, without reapportioning an unrelated traveller. */
export function otherPassengers(ship: Row): GroundColony {
  const residents = residentsOf({children: ship.settlers_children ?? 0, actives: ship.settlers_actives ?? ship.settlers ?? 0,
    seniors: ship.settlers_seniors ?? 0}, ship.settlers_peoples);
  const trades: Trades = ship.settlers_trades ?? {};
  const party = (ship.ground_party as GroundManifest | null)?.aboard;
  if (!party) return { residents, trades };
  const group = joinColony({ residents: emptyResidents(), trades: {} }, party);
  const active = { ...trades.active };
  for (const k of SPECIALISTS) {
    const n = (active[k] ?? 0) - party.trades[k];
    if (n < 0) throw new RangeError('Party exceeds the passenger roll');
    if (n) active[k] = n;
    else delete active[k];
  }
  return { residents: afterDeparture(residents, group.residents), trades: { ...trades, active } };
}

export function withPassengers(other: GroundColony, party: GroundManifest | null) {
  const all = party ? joinColony(other, party.aboard) : other;
  const counts = residentTotals(all.residents);
  return { settlers: headcount(counts), settlers_children: counts.children, settlers_actives: counts.actives,
    settlers_seniors: counts.seniors, settlers_peoples: otherPeoples(all.residents), settlers_trades: all.trades,
    ground_party: party };
}

export async function savePassengers(c: pg.PoolClient, id: string, origin: string, row: ReturnType<typeof withPassengers>) {
  const { rows } = await c.query(
    `UPDATE ships SET settlers=$2,settlers_children=$3,settlers_actives=$4,settlers_seniors=$5,
       settlers_peoples=$6,settlers_trades=$7,ground_party=$8,
       settlers_origin_body_id=CASE WHEN $2::integer>0 THEN $9::uuid END WHERE id=$1 RETURNING *`,
    [id,row.settlers,row.settlers_children,row.settlers_actives,row.settlers_seniors,row.settlers_peoples,
      row.settlers_trades,row.ground_party,origin]);
  return rows[0]!;
}

/** One route carry. The ground group is charged first. A loss in the remaining
 * seats never draws a trade, an age or a people from the party a second time. */
export function crossPassengers(ship: Row, pilots: number[], carry: number, localRisk: number) {
  let manifest: GroundManifest | null = ship.ground_party ?? null;
  let partyDeaths = 0;
  if (manifest) {
    const trip = crossWithParty(manifest.aboard, pilots, carry, localRisk);
    partyDeaths = partySize(trip.dead);
    carry = trip.carry;
    manifest = partySize(trip.alive) ? { ...manifest, aboard: trip.alive, lost: combineParties(manifest.lost, trip.dead) } : null;
  }
  const other = otherPassengers(ship);
  const seats = residentTotals(other.residents);
  const charge = settlerLosses(headcount(seats), settlerTripRisk(pilots) * localRisk, carry);
  const lost = allocateSettlerDeaths(seats, charge.deaths);
  const rest = charge.deaths ? {
    residents: afterDeparture(other.residents, apportionPeoples(other.residents, lost)),
    trades: splitTrades(other.trades, seats, lost).left,
  } : other;
  return { carry: charge.carryOut, lost: { ...lost, actives: lost.actives + partyDeaths },
    passengers: withPassengers(rest, manifest) };
}
