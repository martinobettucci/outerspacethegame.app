/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { guards } from '../messages/guards.js';
import {pair} from '../messages/facts.js';
import type { PoolClient, Pool } from 'pg';
import { CommandError } from '../services/planets.js';
import { type SuspensionMode, type Access, deniedDuring, serviceNotice } from './holdPolicy.js';
import { worldObstacle, type WorldObstacles, worldAdvice } from './worldObstacles.js';
import { summarizeWork } from './sleepSummary.js';

type Reader = PoolClient | Pool;

/** Read after the body lock, in a new statement. A lock wait can cross
 * either boundary, even when there was no receipt at the start. */
export async function worldMode(c: Reader, id: string): Promise<SuspensionMode> {
  const {
    rows: [current],
  } = await c.query<{ phase: 'packing' | 'sealed' }>(
    "SELECT phase FROM custody_receipts WHERE subject_id=$1 AND kind='world' AND phase IN ('packing','sealed')",
    [id],
  );
  return current?.phase ?? 'active';
}
export async function requireWorldService(c: PoolClient, id: string, service: Access, locked = false) {
  if (!locked) await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [id]);
  const mode = await worldMode(c, id);
  if (deniedDuring(mode, service))
    throw new CommandError(
      'not_available',
      pair(
        serviceNotice(mode, service, 'en') ?? guards.suspendedService.en,
        serviceNotice(mode, service, 'fr') ?? guards.suspendedService.fr,
      ),
    );
}

/** No reopening a public supply, even on a previously admitted programme. */
export async function stoppedHere(c: PoolClient, id: string) {
  await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [id]);
  return (await worldMode(c, id)) === 'sealed';
}

/** Call with the world locked for an order, without a lock for a preview.
 * A named receipt may ignore only its own active row. */
export async function inspectWorld(c: Reader, world: string, player: string, at: number, except?: string) {
  const {
    rows: [b],
  } = await c.query<WorldObstacles & { name: string }>(
    `
 SELECT name,is_starter AS home,
  coalesce(config->>'annihilated'='true',false) OR (population<=0 AND NOT awaiting_founders) AS dead,
  awaiting_founders AS pending, owner_id IS DISTINCT FROM $2::uuid AS "titleLost",
  ($3::uuid IS NULL AND EXISTS (SELECT FROM combat_engagements WHERE body_id=$1)) AS "underAttack",
  EXISTS (SELECT FROM exchange_listings WHERE status='open' AND asset_kind='planet' AND asset_id=$1) AS "inTransfer",
  EXISTS (SELECT FROM custody_receipts WHERE host_id=$1 AND kind<>'world' AND phase IN ('packing','sealed')) AS "inCustody",
  EXISTS (SELECT FROM exchange_liquidity l JOIN buildings m ON m.id=l.market_id
          WHERE m.body_id=$1 AND l.units>0) AS pledges,
  (EXISTS (SELECT FROM exchange_listings WHERE status='open' AND body_id=$1)
    OR EXISTS (SELECT FROM bourse_orders WHERE body_id=$1 OR depot_body_id=$1)
    OR EXISTS (SELECT FROM bourse_options WHERE holder_id IS NULL AND (body_id=$1 OR depot_body_id=$1))
    OR EXISTS (SELECT FROM manual_offers WHERE status='open' AND body_id=$1 AND expires_at>$4)) AS "openMarket",
  (EXISTS (SELECT FROM exchange_claims WHERE body_id=$1 AND collected_at IS NULL)
    OR EXISTS (SELECT FROM bourse_titles WHERE body_id=$1)
    OR EXISTS (SELECT FROM bourse_forward_liens WHERE body_id=$1 OR depot_body_id=$1)
    OR EXISTS (SELECT FROM bourse_options WHERE holder_id IS NOT NULL AND
                (body_id=$1 OR depot_body_id=$1 OR exercise_depot_body_id=$1))
    OR EXISTS (SELECT FROM bourse_trips WHERE from_body_id=$1 OR to_body_id=$1 OR reward_body_id=$1)
    OR EXISTS (SELECT FROM scan_reports WHERE port_id=$1 AND status='offered')) AS "outstandingContract",
  EXISTS (SELECT FROM custody_receipts WHERE subject_id=$1 AND kind='world'
       AND phase IN ('packing','sealed') AND id IS DISTINCT FROM $3::uuid) AS "alreadyHeld"
 FROM bodies WHERE id=$1 AND body_type='planet'`,
    [world, player, except ?? null,new Date(at)],
  );
  if (!b) return { name: '', problem: 'dead' as const };
  return { name: b.name, problem: worldObstacle(b) };
}
export async function admitWorld(c: PoolClient, world: string, player: string, at:number) {
  const { name, problem } = await inspectWorld(c, world, player, at);
  if (problem) throw new CommandError('not_available', pair(worldAdvice(problem, 'en'),worldAdvice(problem,'fr')));
  return name;
}

/** Expose counts and next relative deadlines only to the holder. */
export async function worldTimetable(c: Reader, receiptId: string | null) {
  if (!receiptId) return summarizeWork([]);
  const { rows } = await c.query<{ kind: string; remainingMs: number }>(
    `
 SELECT kind, GREATEST(0,ceil(extract(epoch FROM due_at)*1000)-frozen_ms)::float8 AS "remainingMs"
    FROM custody_paused WHERE receipt_id=$1 ORDER BY event_id`,
    [receiptId],
  );
  return summarizeWork(rows);
}
