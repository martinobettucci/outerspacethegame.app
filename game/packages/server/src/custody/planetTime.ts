/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
import type { PoolClient } from 'pg';
import { shiftDeadlines } from './hungerAlarm.js';
import { discardScheduled, freezeScheduled, restartScheduled } from './suspendedEvents.js';
import { advanceReceipt, type Receipt } from './receiptWrites.js';
import { shiftFarmRefits } from '../services/farmLines.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { custodyClock } from '@atg/shared';

/** Queue identity is the order, building, host or unit id, never just the
 * event kind. A mobile factory may be in orbit without belonging to the
 * colony. A gate, the flight of an incoming ship and an impound decision
 * all continue on the universe clock. */
const DOMESTIC = `
 SELECT e.id::text, e.kind FROM events e
 WHERE e.processed_at IS NULL AND (
   (e.payload ? 'workId' AND EXISTS (SELECT FROM works w WHERE w.id::text=e.payload->>'workId'
        AND w.body_id=$1 AND w.closed_at IS NULL))
   OR (e.kind IN ('pop_clock','pop_daily','structure_mended','orbital_step','terraform_complete')
    AND lower(e.payload->>'bodyId')=$1::uuid::text)
   -- itemFabricated routes to the planet whenever a body is present.
   OR (e.kind='item_fabricated' AND lower(e.payload->>'bodyId')=$1::uuid::text)
   OR (e.kind='ship_built' AND lower(e.payload->>'planetId')=$1::uuid::text
       AND coalesce(e.payload->>'crusaderShipId','')='')
   OR (e.kind IN ('construction_complete','demolition_complete','retool_complete')
       AND EXISTS(SELECT 1 FROM buildings b WHERE b.body_id=$1
           AND lower(e.payload->>'buildingId')=b.id::text))
   OR (e.kind='combat_ground' AND (
       (e.payload->>'phase'='build' AND EXISTS(
         SELECT 1 FROM unit_queue q JOIN buildings d ON d.id=q.district_id
          WHERE d.body_id=$1 AND e.payload->>'queue'=q.id::text))
       OR (e.payload->>'phase' IN ('service','deploy') AND EXISTS(
         SELECT 1 FROM ground_units u WHERE u.body_id=$1 AND u.ship_id IS NULL
           AND u.owner_id=(SELECT owner_id FROM bodies WHERE id=$1)
           AND u.status NOT IN ('escrow','impounded')
           AND lower(e.payload->>'unitId')=u.id::text))
    ))
 ) ORDER BY e.id FOR UPDATE OF e`;

/** Caller holds planet, receipt and ordered queue for the entire transaction. */
export async function parkWorld(c: PoolClient, r: Receipt, sealId: string) {
  if (r.kind !== 'world' || r.phase !== 'packing' || r.subjectId !== r.hostId)
    throw new Error('Expected a pending world order');
  const planet = await c.query(
    `SELECT 1 FROM bodies WHERE id=$1 AND owner_id=$2 AND body_type='planet'
     AND NOT is_starter AND NOT awaiting_founders AND population>0
     AND (config->>'annihilated') IS DISTINCT FROM 'true' FOR UPDATE`,
    [r.hostId, r.ownerId],
  );
  if (!planet.rowCount) throw new Error('The planetary title could not be confirmed');
  const jobs = await c.query<{ id: string }>(DOMESTIC, [r.hostId]);
  await freezeScheduled(
    c,
    r.id,
    r.dueMs,
    jobs.rows.map((row) => row.id),
    sealId,
  );
  const sealed = await advanceReceipt(c, r, {
    phase: 'sealed',
    atMs: r.dueMs,
    unlockMs: custodyClock.transferUnlock(r.dueMs),
  });
  // This first rebase integrates pre-seal production and switches off
  // all service at the same instant, even during extended catch-up.
  const stopped = await recomputePlanetRates(c, r.hostId, r.dueMs);
  if (stopped?.sealedMs !== r.dueMs) throw new Error('The domestic clock was not stopped');
  return sealed;
}

async function shiftWork(c: PoolClient, r: Receipt, elapsed: number, atMs: number) {
  const params = [r.hostId, elapsed];
  const {
    rows: [b],
  } = await c.query('SELECT clock_deadlines FROM bodies WHERE id=$1 FOR UPDATE', [r.hostId]);
  if (!b) throw new Error('Missing world on restart');
  const deadlines = shiftDeadlines(b.clock_deadlines ?? {}, elapsed);
  await c.query("UPDATE buildings SET staffed_at=staffed_at+$2::bigint*interval '1 millisecond' WHERE body_id=$1 AND staffed_at IS NOT NULL", params);
  // Keep age and illness within their original daily phase. Colonization
  // grace and physical damage timelines are absolute, even during a pause.
  await c.query(
    `UPDATE bodies SET clock_deadlines=$3, pop_as_of=pop_as_of+$2::bigint*interval '1 millisecond'
  WHERE id=$1`,
    [...params, deadlines],
  );
  await c.query(
    `UPDATE buildings SET completes_at=completes_at+$2::bigint*interval '1 millisecond',
   repair_due_at=repair_due_at+$2::bigint*interval '1 millisecond'
   WHERE body_id=$1 AND (completes_at IS NOT NULL OR repair_due_at IS NOT NULL)`,
    params,
  );
  await c.query(`UPDATE works SET due_at=due_at+$2::bigint*interval '1 millisecond'
    WHERE body_id=$1 AND closed_at IS NULL AND due_at IS NOT NULL`, params);
  await shiftFarmRefits(c, r.hostId, elapsed);
  for (const table of ['terraform_cycles', 'orbital_courses', 'orbital_projects'] as const) {
    const due = table === 'orbital_projects' ? 'ready_at' : 'due_at';
    await c.query(
      `UPDATE ${table} SET started_at=started_at+$2::bigint*interval '1 millisecond',
   ${due}=${due}+$2::bigint*interval '1 millisecond' WHERE body_id=$1 AND started_at IS NOT NULL`,
      params,
    );
  }
  // A postponed district build may already have reached its ready_at.
  // Move ready (the version check) independently of the retry due_at.
  await c.query(
    `UPDATE unit_queue q SET ready_at=q.ready_at+$2::bigint*interval '1 millisecond'
   FROM buildings d WHERE q.district_id=d.id AND d.body_id=$1 AND q.ready_at IS NOT NULL`,
    params,
  );
  await c.query(
    `UPDATE ground_units SET
   service_at=service_at+$2::bigint*interval '1 millisecond',
   transition_at=transition_at+$2::bigint*interval '1 millisecond'
   WHERE body_id=$1 AND ship_id IS NULL
    AND owner_id=(SELECT owner_id FROM bodies WHERE id=$1) AND status NOT IN ('escrow','impounded')
    AND (service_at IS NOT NULL OR transition_at IS NOT NULL)`,
    params,
  );
  await c.query(
    `UPDATE custody_paused SET payload=jsonb_set(payload,'{ready}',
       to_jsonb((payload->>'ready')::numeric+$2::bigint))
     WHERE receipt_id=$1 AND kind='combat_ground' AND jsonb_typeof(payload->'ready')='number'`,
    [r.id, elapsed],
  );
  return restartScheduled(c, r.id, atMs);
}

export async function wakeWorld(c: PoolClient, r: Receipt, atMs: number, captured = false) {
  if (r.kind !== 'world' || r.phase !== 'sealed' || r.sealedMs == null || atMs < r.sealedMs)
    throw new Error('Expected a sealed world at the time of return');
  const valid = await c.query(
    `SELECT 1 FROM bodies b JOIN sleeping_worlds r ON b.id=r.body_id
    WHERE b.id=$1 AND r.receipt_id=$2 AND b.owner_id=r.owner_id AND b.owner_id=$3
    AND (b.config->>'annihilated') IS DISTINCT FROM 'true' FOR UPDATE OF b`,
    [r.hostId, r.id, r.ownerId],
  );
  if (!valid.rowCount) throw new Error('This world is no longer in storage');
  await shiftWork(c, r, atMs - r.sealedMs, atMs);
  const done = await advanceReceipt(
    c,
    r,
    captured
      ? { phase: 'conquered', atMs, reason: 'capture' }
      : { phase: 'released', recipientId: r.ownerId, atMs },
  );
  // The conquest transaction recalculates rates after plundering, changing
  // title and rebasing displaced craft. Do not revive the old garrison here.
  if (!captured) await recomputePlanetRates(c, r.hostId, atMs);
  return done;
}

export async function lostWorld(c: PoolClient, r: Receipt, atMs: number, reason: string) {
  if (r.kind !== 'world') throw new Error('Expected a planetary loss');
  await discardScheduled(c, r.id);
  return advanceReceipt(c, r, { phase: 'lost', atMs, reason });
}
