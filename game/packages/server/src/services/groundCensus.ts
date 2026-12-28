/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import {
  crewNeeds, emptyParty, headcount, joinColony, landingCapacity, normalizeDemographicCounters, otherPeoples,
  partySize, residentTotals, tradeCounts, tradeTotal, type GroundColony, type GroundManifest, type PartyDraft,
  type PartyReview,
} from '@atg/shared';
import type pg from 'pg';
import { requireWorldService } from '../custody/worldAccess.js';
import { guards } from '../messages/catalogue.js';
import { recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { evalShipFuel } from '../sim/shipDrain.js';
import { thinShifts } from '../sim/shifts.js';
import { hasMilitaryAuthority } from './combatIndustry.js';
import { requireClearLines, requireCrewForFlight, requirePortMovement } from './diplomacyPorts.js';
import { loadGroup, otherPassengers, passengerFit, savePassengers, withPassengers } from './groundTravel.js';
import { CommandError } from './planets.js';
import { requireOpenQuay } from './quay.js';

type Client = pg.PoolClient;
export const staleGround = () => new CommandError('not_available', guards.groundStale);

/** The live world is the reserve. Never save a second, ageing copy in the battle. */
export function localReserve(snap: ProductionSnapshot): GroundColony {
  return { residents: snap.residents, trades: snap.trades };
}

/** Pay the former shifts up to this instant before calling this function. One
 * apportionment includes the waiting construction crews (O5.35). The next
 * rebase uses settleShift with the actual pupils remaining (O2.54). */
export async function writeReserve(c: Client, before: ProductionSnapshot, colony: GroundColony,
  movement: { leaving?: number; deaths?: number } = {}) {
  // A quiet hour keeps the very same reserve. Only a population day advances pop_as_of.
  if (colony.residents === before.residents && colony.trades === before.trades && !movement.leaving && !movement.deaths) return;
  const { bodyId, pyramid } = before;
  const counts = residentTotals(colony.residents);
  const counters = normalizeDemographicCounters(before.demoCounters);
  counters.exodus.actives += movement.leaving ?? 0;
  counters.deaths.actives += movement.deaths ?? 0;
  if (counts.actives < pyramid.actives) {
    await thinShifts(c, bodyId, pyramid.actives, counts.actives);
  }
  await c.query(`UPDATE bodies SET population=$2,peoples=$3,trades=$4,demo_counters=$5 WHERE id=$1`,
    [bodyId, headcount(counts), otherPeoples(colony.residents), colony.trades, counters]);
}

async function shifts(c: Client, body: string) {
  const { rows } = await c.query<{id: string; kind: string; n: number}>(
    `SELECT id,'building' AS kind,workforce AS n,
            jsonb_build_array(key,level,status,run_pct,recipe,lines,staffed_at,condition_revision) AS basis
       FROM buildings WHERE body_id=$1
     UNION ALL SELECT id,'work',workers,jsonb_build_array(kind,requested_workers,state)
       FROM works WHERE body_id=$1 AND closed_at IS NULL AND done_ms<total_ms ORDER BY kind,id`, [body]);
  return rows;
}

export async function reviewedDraft(c: Client, player: string, shipId: string, id: string): Promise<PartyDraft> {
  const { rows: [r] } = await c.query(
    'SELECT draft FROM ground_reviews WHERE id=$1 AND owner_id=$2 AND ship_id=$3', [id,player,shipId]);
  if (!r) throw staleGround();
  return r.draft;
}

/** All worlds, hulls and (for relief) the operation are already locked.
 * Run the actual apportionment and rate solver inside a savepoint. Releasing
 * a review retains only its single-use receipt, never a movement or event. */
export async function transferParty(c: Client, player: string, draft: PartyDraft, at: number, reviewId?: string)
  : Promise<PartyReview | {accepted: true; partyId?: string}> {
  const { bodyId, shipId } = draft;
  const { rows: [ship] } = await c.query(
    `SELECT s.*,b.workforce_remainder FROM ships s JOIN bodies b ON b.id=s.docked_body_id AND b.owner_id=s.owner_id
     WHERE s.id=$1 AND s.owner_id=$2 AND b.id=$3 AND s.status='docked' AND s.hull_category='civil'
       AND s.follow_ship_id IS NULL AND EXISTS (SELECT FROM buildings d WHERE d.body_id=b.id
         AND d.key='spaceport' AND d.status='active')`, [shipId,player,bodyId]);
  if (!ship) throw new CommandError('not_available', guards.groundPort);
  await requireWorldService(c, bodyId, 'staff', true);
  await requirePortMovement(c, ship, at);
  await requireClearLines(c, [ship]);
  const loaded: GroundManifest | null = ship.ground_party;
  if (draft.kind === 'load') {
    if (loaded || ship.settlers && ship.settlers_origin_body_id !== bodyId)
      throw new CommandError('not_available', guards.groundReturn);
    if (!await hasMilitaryAuthority(c, player)) throw new CommandError('not_available', guards.occupyingAuthority);
    await requireCrewForFlight(c, ship, at);
    if (evalShipFuel(ship, at).units <= 0) throw new CommandError('not_available', guards.groundCarrier);
  } else if (loaded?.id !== draft.partyId) throw staleGround();

  await c.query('SAVEPOINT party_review');
  const before = await recomputePlanetRates(c, bodyId, at);
  if (!before || !before.shift || before.awaitingFounders) throw new CommandError('not_available', guards.groundPort);
  await requireOpenQuay(c, ship, at);
  const colony = localReserve(before);
  const jobs = await shifts(c, bodyId);
  const basis = { colony, jobs, carry: ship.workforce_remainder, fit: passengerFit(ship),
    docked: ship.docked_at, loaded, passengers: otherPassengers(ship) };
  // A concurrent replacement invalidates the first receipt even on an identical draft.
  if (reviewId && !(await c.query(
    `DELETE FROM ground_reviews WHERE owner_id=$1 AND ship_id=$2 AND id=$3 AND draft=$4::jsonb AND basis=$5::jsonb`,
    [player, shipId, reviewId, draft, basis])).rowCount) throw staleGround();

  const { party, home, containers } = draft.kind === 'load' ? loadGroup(colony, draft, ship) : {
    party: loaded!.aboard, home: joinColony(colony, loaded!.aboard), containers: loaded!.containers };
  await writeReserve(c, before, home, { leaving: draft.kind === 'load' ? partySize(party) : 0 });
  if (reviewId) {
    const next = draft.kind === 'load' ? { id: reviewId, origin: bodyId, operationId: draft.operationId,
      containers, aboard: party, lost: emptyParty() } : null;
    await savePassengers(c, shipId, ship.settlers_origin_body_id ?? bodyId, withPassengers(basis.passengers, next));
    await recomputePlanetRates(c, bodyId, at);
    await c.query('RELEASE SAVEPOINT party_review');
    return { accepted: true, ...(next && {partyId: next.id}) };
  }
  const after = await recomputePlanetRates(c, bodyId, at);
  if (!after) throw staleGround();
  const kept = new Map((await shifts(c, bodyId)).map(s => [s.kind + s.id, s.n]));
  const vacancies = jobs.flatMap(({ kind, id, n }) => {
    const count = n - (kept.get(kind + id) ?? 0);
    return count > 0 ? [{ count, ...(kind === 'work' ? { workId: id } : { buildingId: id }) }] : [];
  });
  await c.query('ROLLBACK TO SAVEPOINT party_review');
  await c.query('RELEASE SAVEPOINT party_review');
  const { rows: [receipt] } = await c.query(
    `INSERT INTO ground_reviews(ship_id,owner_id,draft,basis) VALUES($1,$2,$3,$4)
       ON CONFLICT(ship_id) DO UPDATE SET id=excluded.id,owner_id=excluded.owner_id,draft=excluded.draft,basis=excluded.basis
       RETURNING id`, [shipId,player,draft,basis]);
  return { reviewId: receipt.id, draft, party, capacity: landingCapacity(basis.fit), containers, needs: crewNeeds(party.people),
    remaining: tradeCounts(after.trades.active, after.pyramid.actives),
    pupilsLost: tradeTotal(before.trades.training) - tradeTotal(after.trades.training),
    vacancies, before: before.rates.stockRates, after: after.rates.stockRates };
}
