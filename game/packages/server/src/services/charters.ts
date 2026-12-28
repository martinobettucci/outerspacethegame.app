/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { currentClock, worldAtWall } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import type pg from 'pg';
import {
  CHARTER_QUOTE_MINUTES,
  CHARTER_PAGE,
  receiptAudit as audit,
  shareOf,
  worldCharter as charter,
  type NewCharter,
  type CharterOffice,
  type CharterDocket,
  type DeedEntry,
  type ReviewedDocket,
  type RegisteredWorld,
} from '@atg/shared';
import { exchangeTransaction, unavailable, missing } from './exchangeBase.js';
import { readRegulator } from '../observatory/worldRegulator.js';
import { localOffers, price, grantWorlds } from './charterGrant.js';

type Conn = pg.PoolClient;
type Key = { owner: string; realm: string };
interface Filed {
  id: string;
  owner_id: string;
  universe: string;
  worlds: 1 | 5;
  minimum_grade: charter.MinimumGrade | null;
  total_cents: number;
  currency: 'EUR';
  terms: charter.CharterQuote;
  created_ms: string;
  expires_ms: string;
  ended_ms: string | null;
  event_id: string | null;
  phase: CharterDocket['phase'];
  centroid: charter.Point | null;
  results: DeedEntry[];
}
const scope = 'owner_id=$1 AND universe=$2';
const refused = () => unavailable(notices.termsChangedRetrieveDocketReview);

async function bind(c: Conn, owner: string, write: boolean): Promise<Key> {
  const {
    rows: [account],
  } = await c.query<{ universe: string }>(
    `SELECT o.universe FROM players p
   CROSS JOIN observation_origin o WHERE p.id=$1 AND o.singleton ${write ? 'FOR UPDATE OF p' : ''}`,
    [owner],
  );
  if (!account) missing(notices.noLocalArchive);
  return { owner, realm: account.universe };
}
async function expire(c: Conn, k: Key, now: number) {
  await c.query(
    `UPDATE world_charters SET phase='expired',ended_ms=expires_ms WHERE ${scope}
    AND phase='pending' AND expires_ms <= $3`,
    [k.owner, k.realm, now],
  );
}
function terms(row: Filed): audit.CharterQuote {
  return {
    id: row.id,
    owner: row.owner_id,
    realm: row.universe,
    createdAt: Number(row.created_ms),
    expiresAt: Number(row.expires_ms),
    worlds: row.worlds,
    minimumGrade: row.minimum_grade,
    totalCents: row.total_cents,
    currency: row.currency,
  };
}
async function project(c: Conn, owner: string, rows: Filed[], now: number): Promise<CharterDocket[]> {
  const ids = rows.flatMap((r) => r.results.map((w) => w.id));
  const held = new Map<string, RegisteredWorld['control']>();
  if (ids.length) {
    // A historic name remains on the slip. Never look up or report the
    // location, new title or current condition of another player's world.
    const active = await c.query(
      `SELECT id,climate,awaiting_founders FROM bodies
      WHERE owner_id=$1 AND id=ANY($2::uuid[]) AND NOT config @> '{"annihilated":true}'`,
      [owner, ids],
    );
    for (const w of active.rows)
      held.set(
        w.id,
        w.climate === 'poison' ? 'orbital' : w.awaiting_founders ? 'unoccupied' : 'inhabited',
      );
  }
  return rows.map((r) => {
    const due = r.phase === 'pending' && now >= Number(r.expires_ms);
    return {
      id: r.id,
      quote: { ...r.terms, depositPercent: shareOf(r.terms) },
      phase: due ? 'expired' : r.phase,
      createdMs: Number(r.created_ms),
      expiresMs: Number(r.expires_ms),
      endedMs: due ? Number(r.expires_ms) : r.ended_ms === null ? null : Number(r.ended_ms),
      origin: r.centroid,
      worlds: r.results.map((w) => ({ ...w, control: held.get(w.id) ?? 'former' })),
    };
  });
}
async function docket(c: Conn, k: Key, r: Filed, now: number) {
  const [item] = await project(c, k.owner, [r], now);
  return { viewer: k.owner, simulated: true as const, clockMs: now, docket: item! };
}

export async function listCharters(pool: pg.Pool, owner: string, before?: string): Promise<CharterOffice> {
  return exchangeTransaction(
    pool,
    async (c) => {
      const k = await bind(c, owner, false),
        now = currentClock()?.wallMs ?? Date.now();
      const page = await c.query<Filed>(
        `SELECT * FROM world_charters WHERE ${scope}
     AND (phase<>'pending' OR expires_ms <= $3)
     AND ($4::uuid IS NULL OR (created_ms,id)<(SELECT created_ms,id FROM world_charters WHERE ${scope} AND id=$4::uuid))
     ORDER BY created_ms DESC,id DESC LIMIT $5`,
        [owner, k.realm, now, before ?? null, CHARTER_PAGE + 1],
      );
      const live = await c.query<Filed>(
        `SELECT * FROM world_charters WHERE ${scope} AND phase='pending' AND expires_ms>$3`,
        [owner, k.realm, now],
      );
      const history = await project(c, owner, page.rows.slice(0, CHARTER_PAGE), now);
      const [pending] = await project(c, owner, live.rows, now);
      return {
        viewer: owner,
        simulated: true,
        clockMs: now,
        offers: localOffers((await readRegulator(c, worldAtWall(now))).percent),
        pending: pending ?? null,
        history,
        more: page.rows.length > CHARTER_PAGE ? history.at(-1)!.id : null,
      };
    },
    true,
  );
}

/** The share of the deposits is read here, once. The terms keep it for the life of the docket.
 * `at` is the instant of the request: only a prepared history gives another one. */
export async function requestCharter(pool: pg.Pool, owner: string, input: NewCharter, at?: number) {
  return exchangeTransaction(pool, async (c) => {
    const k = await bind(c, owner, true),
      now = at ?? currentClock()?.wallMs ?? Date.now();
    await expire(c, k, now);
    const {
      rows: [stored],
    } = await c.query<Filed>(
      `SELECT * FROM world_charters WHERE ${scope}
     AND request_id=$3`,
      [owner, k.realm, input.requestId],
    );
    if (stored) {
      if (stored.worlds !== input.worlds || stored.minimum_grade !== input.minimumGrade) refused();
      return docket(c, k, stored, now);
    }
    if (
      (await c.query(`SELECT 1 FROM world_charters WHERE ${scope} AND phase='pending'`, [owner, k.realm]))
        .rowCount
    )
      unavailable(notices.openSurveyAwaitsDecisionRefresh);
    const { percent } = await readRegulator(c, worldAtWall(now));
    const q = price({ worlds: input.worlds, minimumGrade: input.minimumGrade }, percent);
    const {
      rows: [r],
    } = await c.query<Filed>(
      `INSERT INTO world_charters
    (owner_id,universe,request_id,worlds,minimum_grade,total_cents,currency,created_ms,expires_ms,terms)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        owner,
        k.realm,
        input.requestId,
        input.worlds,
        input.minimumGrade,
        q.totalCents,
        q.currency,
        now,
        now + CHARTER_QUOTE_MINUTES * 60000,
        q,
      ],
    );
    return docket(c, k, r!, now);
  }, false, notices.termsChangedRetrieveDocketReview);
}

/** Only the local, authenticated adapter can acknowledge a charge.
 * A docket's server UUID is also its single simulated event ID. */
export async function resolveCharter(
  pool: pg.Pool,
  owner: string,
  input: ReviewedDocket,
  action: 'confirm' | 'cancel',
  at?: number,
) {
  if (action !== 'confirm' && action !== 'cancel') refused();
  return exchangeTransaction(pool, async (c) => {
    const k = await bind(c, owner, true);
    const {
      rows: [r],
    } = await c.query<Filed>(`SELECT * FROM world_charters WHERE ${scope} AND id=$3 FOR UPDATE`, [
      owner,
      k.realm,
      input.id,
    ]);
    if (!r) missing(notices.noLocalDocket);
    const now = at ?? currentClock()?.wallMs ?? Date.now(),
      q = terms(r),
      depositPercent = shareOf(r.terms);
    if (
      input.worlds !== q.worlds ||
      input.minimumGrade !== q.minimumGrade ||
      input.currency !== q.currency ||
      input.totalCents !== q.totalCents ||
      input.depositPercent !== depositPercent
    )
      refused();
    if (r.phase === 'expired' || (r.phase === 'pending' && now >= q.expiresAt)) {
      await expire(c, k, now);
      return docket(c, k, r, now);
    }
    const paid = action === 'confirm';
    if (r.phase !== 'pending') {
      if ((r.phase === 'awarded') !== paid || r.event_id !== q.id)
        unavailable(notices.docketAlreadyClosed);
      return docket(c, k, r, now);
    }
    const order = { worlds: q.worlds, minimumGrade: q.minimumGrade };
    // Prices and odds are compared with the board. The share is not: it was promised.
    const current = price(order, depositPercent);
    if (
      paid &&
      (current.totalCents !== q.totalCents ||
        current.currency !== q.currency ||
        charter.GRADES.some(
          (g) =>
            current.offeredWeights[g] !== r.terms.offeredWeights[g] ||
            current.originalWeights[g] !== r.terms.originalWeights[g],
        ))
    )
      refused();
    const state: audit.PendingState = { phase: 'pending', quote: q };
    const event: audit.ReceiptEvent = {
      id: q.id,
      quoteId: q.id,
      owner,
      realm: k.realm,
      currency: input.currency,
      totalCents: input.totalCents,
      at: now,
      status: paid ? 'paid' : 'cancelled',
    };
    const decision = audit.inspect(state, event, now);
    if (decision.kind !== 'settle' || decision.outcome !== (paid ? 'awarded' : 'cancelled'))
      unavailable(notices.cannotAuthoriseOrder);
    const grant = paid
      ? await grantWorlds(c, owner, r.id, k.realm, order, depositPercent, worldAtWall(now))
      : { origin: null, worlds: [] };
    const applied = audit.commit(
      state,
      decision,
      grant.worlds.map((w) => w.id),
    );
    if (!applied.ok || !applied.changed || applied.state.phase !== decision.outcome)
      throw Error('Could not commit the reviewed grant.');
    const {
      rows: [closed],
    } = await c.query<Filed>(
      `UPDATE world_charters SET phase=$4,event_id=id,ended_ms=$5,centroid=$6,
      results=$7::jsonb WHERE ${scope} AND id=$3 AND phase='pending' RETURNING *`,
      [owner, k.realm, q.id, decision.outcome, now, grant.origin, JSON.stringify(grant.worlds)],
    );
    if (!closed) throw Error('Missing docket at delivery.');
    return docket(c, k, closed, now);
  }, false, notices.termsChangedRetrieveDocketReview);
}
