/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14.31 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1/§3–§5 | docs/DESIGN_GUIDE.md §2.2/§4.1/§6/§10/§18 | docs/MANUAL_PLAN.md §6 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { guards } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { notices, type Notice } from '../messages/catalogue.js';
import {
  COMBAT,
  combatDistance,
  earnsSanctuary,
  isInColonyGrace,
  protectedAt,
  shieldDeadlineMs,
  type TradeAllowance, type Vec2,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue, type GameEvent } from '../sim/events.js';
import { CommandError } from './planets.js';

export type CombatReader = pg.Pool | pg.PoolClient;
/** Read again after waiting for locks: a volley that closed meanwhile refuses the order.
 * The deadline and both readings come from one clock, real or simulated. */
export type CombatClock = () => number;
export const combatMs = (date: Date | string) => new Date(date).getTime();

export function gameHoursMs(hours: number): number {
  return Math.max(1, Math.round(hours * 3_600_000 / config.TIME_SCALE));
}

/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
export function combatTransaction<T>(
  pool: pg.Pool, action: (c: pg.PoolClient) => Promise<T>, refusal?: Notice,
): Promise<T> {
  return orderTransaction(pool, action, refusal);
}

/** With the body locked, a forfeited starter still remembers its founder.
 * Only their original binding is relevant, even when the owner is null. */
export async function canSettleStarter(
  c: CombatReader, bodyId: string, playerId: string, nowMs: number,
): Promise<boolean> {
  const { rows } = await c.query(
    `SELECT is_starter, starter_owner_id, account_bound_until FROM bodies
      WHERE id = $1 AND body_type = 'planet'`,
    [bodyId],
  );
  const b = rows[0];
  return !!b && (!b.is_starter || b.starter_owner_id === playerId ||
    (!!b.account_bound_until && combatMs(b.account_bound_until) <= wallAt(nowMs)));
}

export async function isSanctuary(c: CombatReader, bodyId: string): Promise<boolean> {
  const { rows } = await c.query(
    `SELECT b.size,
            ARRAY(SELECT n.role FROM npcs n WHERE n.bound_host_type = 'planet'
                    AND n.bound_host_id = b.id) AS roles,
            (SELECT max(d.level) FROM buildings d WHERE d.body_id = b.id
              AND d.key = 'diplomatic_district' AND d.status = 'active') AS level
       FROM bodies b WHERE b.id = $1 AND b.owner_id IS NOT NULL AND b.body_type = 'planet'`,
    [bodyId],
  );
  const world = rows[0];
  return !!world && earnsSanctuary(world.size, world.roles, Number(world.level ?? 0));
}

export async function isUnderSiege(c: CombatReader, bodyId: string): Promise<boolean> {
  const { rows } = await c.query(
    `SELECT 1 FROM combat_engagements WHERE body_id = $1 LIMIT 1`, [bodyId],
  );
  return !!rows[0];
}

export async function assertOffSiege(c: CombatReader, bodyId: string): Promise<void> {
  if (await isUnderSiege(c, bodyId)) {
    throw new CommandError('not_available', notices.activeSiegeDeploymentReserveTransfers);
  }
}

/** Idempotent delayed transitions are kept alive during a siege. Recheck
 * at the battle edge, even if all combatants were lost since this event. */
export async function deferSiegeEvent(
  c: pg.PoolClient, event: GameEvent, bodyId: string | null,
): Promise<boolean> {
  if (!bodyId) return false;
  const { rows } = await c.query(
    'SELECT max(next_at) AS resume FROM combat_engagements WHERE body_id = $1', [bodyId],
  );
  if (!rows[0]?.resume) return false;
  const next = Math.max(combatMs(rows[0].resume) + 1,
    event.dueAt.getTime() + gameHoursMs(COMBAT.roundSeconds / 3600));
  await enqueue(c, event.kind, new Date(next), event.payload);
  return true;
}

export async function shipBusy(c: CombatReader, shipId: string): Promise<boolean> {
  const { rows } = await c.query(
    `SELECT 1 FROM combat_participants WHERE ship_id = $1
     UNION ALL SELECT 1 FROM combat_operations WHERE actor_id = $1 AND NOT interrupted
     UNION ALL SELECT 1 FROM ground_landings WHERE ship_id=$1 AND phase='descent' LIMIT 1`,
    [shipId],
  );
  return !!rows[0];
}

export async function assertShipFree(c: CombatReader, shipId: string): Promise<void> {
  if (await shipBusy(c, shipId)) {
    throw new CommandError('not_available', notices.retreatOrCancelOperation);
  }
}

interface Title {
  owner_id: string | null;
  is_starter: boolean;
  account_bound_until: Date | null;
  colonized_at: Date | null;
  worlds: number;
}

export async function worldTitle(c: CombatReader, bodyId: string): Promise<Title | undefined> {
  const { rows } = await c.query<Title>(
    `SELECT b.owner_id, b.is_starter, b.account_bound_until, b.colonized_at,
            (SELECT count(*)::int FROM bodies x WHERE x.owner_id = b.owner_id
              AND x.body_type = 'planet') AS worlds
       FROM bodies b WHERE b.id = $1 AND b.body_type = 'planet'`,
    [bodyId],
  );
  return rows[0];
}

export function titleGuard(t: Title | undefined, nowMs: number): Notice | null {
  if (!t?.owner_id) return guards.missingRuler;
  if (t.is_starter && (!t.account_bound_until || combatMs(t.account_bound_until) > wallAt(nowMs))) {
    return guards.initialBond;
  }
  if (t.is_starter && t.worlds <= 1) return guards.lastHome;
  return null;
}

export async function assertWorldTransferable(
  c: pg.PoolClient, bodyId: string, nowMs = gameNow(),
): Promise<void> {
  // Lock the seller too. Two simultaneous sales cannot both see two worlds.
  await c.query(
    `SELECT p.id FROM bodies b JOIN players p ON p.id = b.owner_id
      WHERE b.id = $1 FOR UPDATE OF b, p`, [bodyId],
  );
  const reason = titleGuard(await worldTitle(c, bodyId), nowMs);
  if (reason) throw new CommandError('not_available', reason);
  await assertOffSiege(c, bodyId);
  const { rows } = await c.query(
    `SELECT 1 FROM combat_operations WHERE body_id = $1 AND NOT interrupted
     UNION ALL SELECT 1 FROM ground_operations WHERE body_id=$1 AND ended_at IS NULL`, [bodyId],
  );
  if (rows[0]) throw new CommandError('not_available', notices.occupationAlreadyProgress);
}

export async function groundGuard(
  c: CombatReader, bodyId: string, nowMs: number, conquest: boolean,
): Promise<Notice | null> {
  const world = await worldTitle(c, bodyId);
  if (!world?.owner_id) return guards.emptyTerritory;
  if (await isSanctuary(c, bodyId)) return guards.protectedGround;
  if (world.colonized_at && isInColonyGrace(combatMs(world.colonized_at), nowMs, config.TIME_SCALE)) {
    return guards.settlementGrace;
  }
  return conquest ? titleGuard(world, nowMs) : null;
}

export interface ShieldState {
  createdMs: number;
  voided: boolean;
  primary: Vec2 | null;
}

export async function shieldsFor(
  c: CombatReader, players: readonly string[],
): Promise<Map<string, ShieldState>> {
  if (players.length === 0) return new Map();
  const { rows } = await c.query(
    `SELECT p.id, p.created_at, p.shield_voided_at, b.x, b.y
       FROM players p LEFT JOIN bodies b ON b.starter_owner_id = p.id AND b.starter_primary
      WHERE p.id = ANY($1::uuid[])`, [[...new Set(players)]],
  );
  return new Map(rows.map((p) => [p.id, {
    createdMs: combatMs(p.created_at),
    voided: p.shield_voided_at !== null,
    primary: p.x === null ? null : { x: Number(p.x), y: Number(p.y) },
  }]));
}

export function shieldCovers(shield: ShieldState | undefined, point: Vec2, nowMs: number): boolean {
  return !!shield?.primary &&
    protectedAt(shield.createdMs, shield.voided, combatDistance(shield.primary, point), wallAt(nowMs));
}

export async function voidShield(c: pg.PoolClient, playerId: string, nowMs: number): Promise<void> {
  await c.query(
    `UPDATE players SET shield_voided_at = $2
      WHERE id = $1 AND shield_voided_at IS NULL`,
    [playerId, new Date(wallAt(nowMs))],
  );
}

/** One snapshot of the caller's own position, on the real UTC day.
 * Never expose the other party's protection or remaining quota. */
export async function tradeAllowance(
  c:CombatReader,playerId:string,nowMs=gameNow(),
):Promise<TradeAllowance>{
  const utcDay=new Date(wallAt(nowMs)).toISOString().slice(0,10);
  const {rows:[account]}=await c.query(
    `SELECT p.created_at,p.shield_voided_at,r.tons FROM players p
     LEFT JOIN combat_receipts r ON r.player_id=p.id AND r.utc_day=$2::date WHERE p.id=$1`,
    [playerId,utcDay]);
  if(!account)throw new CommandError('not_found',notices.noActiveSovereign);
  const limited=wallAt(nowMs)<shieldDeadlineMs(combatMs(account.created_at));
  return {
    protected:limited&&account.shield_voided_at===null,
    remainingT:limited?Math.max(0,COMBAT.receiptLimitT-Number(account.tons??0)):null,
    utcDay,
  };
}

export async function receivedToday(c: CombatReader, playerId: string, nowMs: number): Promise<number> {
  const { rows } = await c.query(
    `SELECT tons FROM combat_receipts WHERE player_id = $1 AND utc_day = $2::date`,
    [playerId, new Date(wallAt(nowMs)).toISOString().slice(0, 10)],
  );
  return Number(rows[0]?.tons ?? 0);
}

/** Inside the caller's trade transaction. Lock both accounts in one order
 * before checking either side of a barter. Account age never accelerates. */
export async function recordTradeTransfer(
  c: pg.PoolClient,
  fromPlayerId: string,
  toPlayerId: string,
  tons: number,
  nowMs = gameNow(),
): Promise<void> {
  if (fromPlayerId === toPlayerId) return;
  await recordTradeReceipts(c, new Map([[fromPlayerId, 0], [toPlayerId, tons]]), nowMs);
}

/** Lock every participant in the same order, then read the current UTC
 * balances in a fresh statement, including any commit we waited for. */
async function chargeReceipts(
  c: pg.PoolClient, receipts: ReadonlyMap<string, number>, nowMs: number,
) {
  const ids = [...receipts.keys()];
  const { rows } = await c.query(
    'SELECT id, created_at FROM players WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids],
  );
  if (rows.length !== ids.length) throw new CommandError('not_found', notices.transferPartyUnavailable);
  const limited: string[] = [];
  for (const account of rows) {
    const tons = receipts.get(account.id)!;
    if (!Number.isFinite(tons) || tons < 0) throw new CommandError('not_available', notices.invalidTransferQuantity);
    if (tons > 0 && wallAt(nowMs) < shieldDeadlineMs(combatMs(account.created_at))) limited.push(account.id);
  }
  if (limited.length) {
    const day = new Date(wallAt(nowMs)).toISOString().slice(0, 10);
    const { rows: balances } = await c.query(
      'SELECT player_id,tons FROM combat_receipts WHERE player_id=ANY($1::uuid[]) AND utc_day=$2::date',
      [limited, day],
    );
    const today = new Map(balances.map((row) => [row.player_id, Number(row.tons)]));
    const amounts = limited.map((id) => {
      const current = today.get(id) ?? 0;
      const tons = receipts.get(id)!;
      if (current + tons > COMBAT.receiptLimitT + 1e-9) {
        throw new CommandError('not_available',
          notices.dailyReceiptLimit(COMBAT.receiptLimitT, Math.max(0, COMBAT.receiptLimitT - current).toFixed(2)));
      }
      return tons;
    });
    await c.query(
      `INSERT INTO combat_receipts(player_id, utc_day, tons)
       SELECT id,$2::date,amount FROM unnest($1::uuid[], $3::double precision[]) AS r(id,amount)
       ON CONFLICT (player_id, utc_day) DO UPDATE SET tons = combat_receipts.tons + EXCLUDED.tons`,
      [limited, day, amounts],
    );
  }
  return ids;
}

/** The field has no counterparty. Every tonne counts, even after the
 * shield has been voided. Taking it is neither an attack nor a trade. */
export async function recordSalvageReceipt(c: pg.PoolClient, playerId: string, tons: number, nowMs: number) {
  await chargeReceipts(c, new Map([[playerId, tons]]), nowMs);
}

export async function recordTradeReceipts(
  c: pg.PoolClient, receipts: ReadonlyMap<string, number>, nowMs: number,
) {
  const ids = await chargeReceipts(c, receipts, nowMs);
  await c.query(
    `UPDATE players SET shield_voided_at = $2
      WHERE id = ANY($1::uuid[]) AND shield_voided_at IS NULL`, [ids, new Date(wallAt(nowMs))],
  );
}
