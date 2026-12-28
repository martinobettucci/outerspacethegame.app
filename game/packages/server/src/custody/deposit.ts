/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O6-54 | docs/OPTIONAL_SERVICES.md §3 | docs/DESIGN_GUIDE.md §1 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { currentClock, gameNow, reachedAt, wallAt } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { admitWorld, inspectWorld, worldTimetable } from './worldAccess.js';
import { parkWorld, wakeWorld } from './planetTime.js';
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { inspectMobile, admitMobile, restoreMobile } from './mobile.js';
import { mobileKind } from './mobileGuard.js';
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import type { PoolClient, Pool } from 'pg';
import {
  GAME_DAY_SECONDS,
  custodyClock,
  GEAR,
  magazine,
  custodyGoods,
  titleTerm,
  type makerShare,
} from '@atg/shared';
import { assertOffSiege } from '../services/combatRules.js';
import {
  exchangeTransaction,
  forbidden,
  missing,
  unavailable,
  ownWorld,
  grantExchangeClaim,
} from '../services/exchangeBase.js';
import { groundItemSpace } from '../services/itemStorage.js';
import { enqueue, processDueEvents, type GameEvent } from '../sim/events.js';
import { advanceReceipt, newReceipt, lockReceipt, type Receipt, ReceiptError } from './receiptWrites.js';
import { readReceipts, type ReceiptEntry, type ReceiptListOptions } from './receiptList.js';
import { claimsNaming, originOf, originsOf, termsFor } from './makers.js';
import type { OrderSubjectBody, ReleaseSubjectBody } from './receiptInput.js';
import { config } from '../config.js';

// Real days, at every clock speed: a holding can leave the account.
const minimum = custodyClock.MIN_ACCOUNT_AGE_DAYS * GAME_DAY_SECONDS * 1000;
// The receipt stores its transfer interval relative to the official seal
// (082). On a moving calendar only the packing interval is game time.
function unlockAt(seal: number, stored: number) {
  return reachedAt(seal) + (stored - seal);
}
type Conn = PoolClient;
type Clock = { at?: number; scale?: number };
type Stored = {
  id: string;
  item_key: string;
  created_at: Date;
  warehouse_id: string | null;
  tile_index: number | null;
  public: boolean;
};
const articleType = (key: string) => (GEAR[key]?.design ? ('card' as const) : ('article' as const));
async function issuer(c: Conn, actor: string) {
  const {
    rows: [owner],
  } = await c.query<{ universe: string; created_at: Date }>(
    `
 SELECT o.universe,p.created_at FROM players p CROSS JOIN observation_origin o
 WHERE p.id=$1 AND o.singleton`,
    [actor],
  );
  if (!owner) missing(notices.noLocalArchive);
  return { universe: owner.universe, eligibleMs: +owner.created_at + minimum };
}
async function physical(c: Conn, host: string, id?: string) {
  const { rows } = await c.query<Stored>(
    `SELECT p.*,b.tile_index,COALESCE(b.status='active' AND b.config->>'visibility'='public',false) AS public
    FROM planet_items p LEFT JOIN buildings b ON b.id=p.warehouse_id
    WHERE p.body_id=$1 AND ($2::uuid IS NULL OR p.id=$2) ORDER BY p.created_at,p.id
    ${id ? 'FOR UPDATE OF p' : ''}`,
    [host, id ?? null],
  );
  return rows;
}
async function listed(c: Conn, id: string) {
  return !!(
    await c.query(
      "SELECT 1 FROM exchange_listings WHERE status='open' AND asset_kind='planet' AND asset_id=$1",
      [id],
    )
  ).rowCount;
}
/** The register keeps its exact relative lock (082). Once sealed, display
 * the holder's chronology on one real calendar, including a late release. */
export function sealedHistory(entry: ReceiptEntry): ReceiptEntry {
  if (!currentClock() || entry.kind === 'world' || entry.sealedMs == null) return entry;
  const seal = entry.sealedMs;
  const physical = reachedAt(seal);
  const closed = (phase: ReceiptEntry['phase'], at: number) =>
    phase === 'released' ? physical + (at - seal) : reachedAt(at);
  return {
    ...entry,
    orderedMs: reachedAt(entry.orderedMs),
    dueMs: physical,
    sealedMs: physical,
    unlockMs: entry.unlockMs == null ? null : unlockAt(seal, entry.unlockMs),
    endedMs: entry.endedMs == null ? null : closed(entry.phase, entry.endedMs),
    events: entry.events.map(e => ({ ...e, atMs: closed(e.phase, e.atMs) })),
  };
}

async function privateJournal(c: Conn, actor: string, universe: string, options: ReceiptListOptions) {
  const history = await readReceipts(c, actor, universe, options);
  return {
    ...history,
    namedIn: await claimsNaming(c, actor, universe),
    entries: history.entries.map(entry => {
      const { recipientId, ...ticket } = sealedHistory(entry);
      return { ...ticket, transferred: !!recipientId && recipientId !== actor };
    }),
  };
}
export function archiveCustody(pool: Pool, actor: string, query: ReceiptListOptions) {
  return exchangeTransaction(
    pool,
    async (c) => privateJournal(c, actor, (await issuer(c, actor)).universe, query),
    true,
  );
}
export function custodyInventory(pool: Pool, actor: string, id: string, at?: number) {
  return exchangeTransaction(
    pool,
    async (c) => {
      const access = await issuer(c, actor);
      const {
        rows: [b],
      } = await c.query(
        "SELECT name,population,awaiting_founders,size,quality,climate,x,y,is_starter,config->>'artificial' AS artificial FROM bodies WHERE id=$1 AND owner_id=$2 AND body_type='planet'",
        [id, actor],
      );
      if (!b) missing(notices.selectOwnedWorld);
      const now = at ?? gameNow();
      const stock = await physical(c, id);
      const reserves = await inspectMobile(c, actor, id, now);
      const { rows: held } = await c.query<{
        id: string;
        revision: number;
        phase: 'packing' | 'sealed';
        subject_id: string;
        kind: string;
        ordered_ms: string;
        due_ms: string;
        sealed_ms: string | null;
        unlock_ms: string | null;
        maker_state: makerShare.MakerState;
        maker_id: string | null;
        maker_name: string | null;
        share_bp: number;
      }>(
        `SELECT id,revision,phase,subject_id,kind,ordered_ms,due_ms,sealed_ms,unlock_ms,maker_state,maker_id,share_bp,
      (SELECT display_name FROM players m WHERE m.id=maker_id) AS maker_name
    FROM custody_receipts WHERE ((host_id=$1 AND kind IN ('article','card','unit','ship','world')) OR (host_id=$2 AND kind='npc')) AND owner_id=$2 AND universe=$3
     AND phase IN ('packing','sealed')`,
        [id, actor, access.universe],
      );
      const available = await groundItemSpace(c, id);
      const bins = new Map<string | null, magazine.MagazineItem[]>();
      for (const row of stock) {
        const bin = bins.get(row.warehouse_id) ?? [];
        bin.push({
          id: row.id,
          key: row.item_key,
          createdMs: +row.created_at,
          warehouseId: row.warehouse_id,
        });
        bins.set(row.warehouse_id, bin);
      }
      const locks = held
        .filter((h) => h.kind === 'article' || h.kind === 'card')
        .map((h) => ({ subjectId: h.subject_id, phase: h.phase }));
      const summary = {
        used: Math.max(0, available.reserved - stock.length),
        held: { packing: 0, sealed: 0 },
      };
      for (const bin of bins.values()) {
        const lane = magazine.projectMagazine(bin, locks, available.capacity, 0);
        summary.used += lane.used;
        summary.held.packing += lane.held.packing;
        summary.held.sealed += lane.held.sealed;
      }
      const map = new Map(
        held.map((x) => [
          x.kind + ':' + x.subject_id,
          {
            id: x.id,
            revision: x.revision,
            phase: x.phase,
            orderedMs: Number(x.ordered_ms),
            dueMs: Number(x.due_ms),
            sealedMs: x.sealed_ms === null ? null : Number(x.sealed_ms),
            unlockMs: x.unlock_ms === null ? null : unlockAt(Number(x.due_ms), Number(x.unlock_ms)),
          },
        ]),
      );
      const worldReceipt = map.get('world:' + id) ?? null;
      const origins = await originsOf(c, [
        ...stock,
        ...reserves.map((v) => ({ id: v.id, natural: v.kind === 'npc' })),
        { id, natural: b.artificial !== 'true' },
      ]);
      // A holding under seal keeps the terms written on its receipt.
      for (const h of held)
        origins.set(h.subject_id, { state: h.maker_state, makerId: h.maker_id, name: h.maker_name, shareBp: h.share_bp });
      const maker = (subject: string) => termsFor(origins.get(subject)!, actor);
      const { problem } = await inspectWorld(c, id, actor, now, worldReceipt?.id);
      const calendar = await worldTimetable(c, worldReceipt?.id ?? null);
      const blocked = worldReceipt
        ? 'hibernation'
        : Number(b.population) <= 0 || b.awaiting_founders
          ? 'empty'
          : (await listed(c, id))
            ? 'listed'
            : wallAt(now) < access.eligibleMs
              ? 'age'
              : null;
      const goods = stock.flatMap((row) => {
        if (!GEAR[row.item_key]) return [];
        const r = map.get(articleType(row.item_key) + ':' + row.id);
        return [
          {
            id: row.id,
            warehouseTile: row.tile_index === null ? null : row.tile_index + 1,
            key: row.item_key,
            kind: articleType(row.item_key),
            label: titleTerm('en', row.item_key),
            blocked: r ? null : (blocked ?? (row.public ? 'displayed' : null)),
            receipt: r ?? null,
            maker: maker(row.id),
          },
        ];
      });
      const recipients = held.some(
        (h) =>
          h.kind !== 'world' && h.phase === 'sealed' && h.unlock_ms !== null && unlockAt(Number(h.due_ms), Number(h.unlock_ms)) <= wallAt(now),
      )
        ? (
            await c.query<{ id: string; name: string }>(
              `SELECT p.id,p.display_name AS name FROM players p
     WHERE p.id<>$2 AND EXISTS(SELECT 1 FROM ships s WHERE s.owner_id=p.id AND s.status='docked' AND s.docked_body_id=$1)
     ORDER BY p.display_name,p.id`,
              [id, actor],
            )
          ).rows
        : [];
      return {
        id,
        name: String(b.name),
        now,
        eligibleMs: access.eligibleMs,
        planet: {
          appearance:{climate:b.climate,size:b.size,quality:b.quality,x:b.x,y:b.y,artificial:b.artificial==='true',starter:b.is_starter},
          receipt: worldReceipt,
          maker: maker(id),
          population: Math.floor(Number(b.population)),
          calendar,
          blocked: worldReceipt ? null : wallAt(now) < access.eligibleMs ? 'age' : problem,
        },
        capacity: available.capacity,
        used: summary.used,
        held: summary.held,
        goods,
        reserves: reserves.map((v) => {
          const receipt = map.get(v.kind + ':' + v.id) ?? null;
          const refusal = v.kind === 'npc' ? (wallAt(now) < access.eligibleMs ? 'age' : null) : blocked;
          return { ...v, receipt, maker: maker(v.id), blocked: receipt ? null : (refusal ?? v.blocked) };
        }),
        recipients,
      };
    },
    true,
  );
}
const acknowledgment = (r: Receipt) => ({
  id: r.id,
  revision: r.revision,
  phase: r.phase,
  dueMs: r.dueMs,
});
async function guard<T>(pool: Pool, clock: Clock, body: (c: Conn, at: number) => Promise<T>) {
  // The worker commits between batches. Drain earlier events before a command,
  // then make sure no older event appeared while waiting for the timeline lock.
  // Historical commands run against the same cursor as the rest of the career.
  const at = clock.at ?? gameNow();
  const horizon = new Date(at);
  const due = 'SELECT 1 FROM events WHERE processed_at IS NULL AND due_at <= $1 LIMIT 1';
  if ((await pool.query(due, [horizon])).rowCount) {
    const { baseHandlers, censusRun } = await import('../sim/handlers.js');
    const scale = clock.scale ?? config.TIME_SCALE;
    const handlers = {
      ...baseHandlers(scale),
      census_run: censusRun(
        (GAME_DAY_SECONDS * 1000) / config.CENSUS_PER_DAY / scale,
        clock.at === undefined ? undefined : (event) => +event.dueAt,
      ),
    };
    const { failed } = await processDueEvents(pool, handlers, { nowMs: at });
    if (failed) unavailable(notices.localTimelineCatchingUpReview);
  }
  try {
    return await exchangeTransaction(pool, async (c) => {
      // Same order as the event runner. Never give a ship or planet
      // operation a receipt lock while waiting for the clock.
      await c.query('SELECT pg_advisory_xact_lock(727002)');
      if ((await c.query(due, [horizon])).rowCount)
        unavailable(notices.anotherEventPendingReviewReceipt);
      return body(c, at);
    }, false, notices.receiptChangedCheckPhysicalStorage);
  } catch (e) {
    if (e instanceof ReceiptError)
      unavailable(notices.receiptChangedCheckPhysicalStorage);
    throw e;
  }
}
export function packSubject(pool: Pool, actor: string, input: OrderSubjectBody, clock: Clock = {}) {
  return guard(pool, clock, async (c, time) => {
    const account = await issuer(c, actor);
    const {
      rows: [prev],
    } = await c.query('SELECT id FROM custody_receipts WHERE owner_id=$1 AND request_id=$2', [
      actor,
      input.requestId,
    ]);
    if (prev) {
      const r = await lockReceipt(c, prev.id);
      if (
        !r ||
        r.universe !== account.universe ||
        r.subjectId !== input.subjectId ||
        r.hostId !== input.hostId ||
        r.kind !== input.kind
      )
        unavailable(notices.requestAlreadyDifferentTerms);
      return acknowledgment(r);
    }
    if (input.kind === 'world' && input.subjectId !== input.hostId) unavailable(notices.selectSinglePlanet);
    if (input.kind === 'npc') {
      if (input.hostId !== actor) forbidden(notices.useOwnPersonalReserve);
    } else {
      const world = await ownWorld(c, input.hostId, actor, 'newCustody');
      await assertOffSiege(c, input.hostId);
      if (
        world.awaiting_founders ||
        !(Number(world.population) > 0) ||
        world.config?.annihilated ||
        (await listed(c, input.hostId))
      )
        unavailable(notices.useSettledControlledWorldOutside);
    }
    let label: string;
    let natural = input.kind === 'npc';
    if (input.kind === 'world') {
      label = await admitWorld(c, input.hostId, actor, time);
      natural = !(await artificial(c, input.hostId));
    } else if (mobileKind(input.kind)) {
      label = await admitMobile(c, actor, input.hostId, time, { kind: input.kind, id: input.subjectId });
    } else {
      const [p] = await physical(c, input.hostId, input.subjectId);
      if (!p || !GEAR[p.item_key] || p.public || articleType(p.item_key) !== input.kind)
        unavailable(notices.usePrivateArticleWorld);
      label = titleTerm('en', p.item_key);
    }
    if (wallAt(time) < account.eligibleMs) forbidden(notices.accountStillTooYoungStore);
    const { receipt: r, created } = await newReceipt(c, {
      ...input,
      ownerId: actor,
      universe: account.universe,
      label,
      orderedMs: time,
      dueMs: custodyClock.packingDue(time, clock.scale ?? config.TIME_SCALE),
      maker: await originOf(c, input.subjectId, natural),
    });
    if (created) await enqueue(c, 'custody_due', new Date(r.dueMs), { receiptId: r.id });
    return acknowledgment(r);
  });
}
const artificial = async (c: Conn, world: string) =>
  !!(await c.query("SELECT 1 FROM bodies WHERE id=$1 AND config->>'artificial'='true'", [world])).rowCount;
/** One owner, one subject: a later order voids this claim for ever. Orders of
 * another account stay unknown to a former holder (OPTIONAL_SERVICES §7.7). */
async function exportedAgain(c: Conn, r: Receipt) {
  return r.endedMs !== null && !!(await c.query(
    `SELECT 1 FROM custody_receipts WHERE owner_id=$1 AND universe=$2 AND subject_id=$3 AND id<>$4
       AND ordered_ms>=$5 LIMIT 1`, [r.ownerId, r.universe, r.subjectId, r.id, r.endedMs],
  )).rowCount;
}
async function target(c: Conn, id: string, actor?: string) {
  const {
    rows: [link],
  } = await c.query(
    'SELECT host_id,kind FROM custody_receipts WHERE id=$1 AND ($2::uuid IS NULL OR owner_id=$2)',
    [id, actor ?? null],
  );
  if (!link) return null;
  const {
    rows: [world],
  } = await c.query(
    link.kind === 'npc'
      ? 'SELECT id AS owner_id FROM players WHERE id=$1 FOR UPDATE'
      : 'SELECT owner_id,config FROM bodies WHERE id=$1 FOR UPDATE',
    [link.host_id],
  );
  const r = await lockReceipt(c, id);
  if (!r || (actor && r.ownerId !== actor)) return null;
  return { world, r };
}
export async function finishPacking(c: Conn, event: GameEvent) {
  const id = event.payload.receiptId;
  if (typeof id !== 'string') return;
  const t = await target(c, id);
  if (!t || t.r.phase !== 'packing' || t.r.dueMs !== +event.dueAt) return;
  const { r, world } = t;
  if (r.kind === 'world') {
    if (!world || world.config?.annihilated)
      await advanceReceipt(c, r, { phase: 'lost', atMs: r.dueMs, reason: 'missing' });
    else if (world.owner_id !== r.ownerId)
      await advanceReceipt(c, r, { phase: 'conquered', atMs: r.dueMs, reason: 'capture' });
    else {
      const { problem } = await inspectWorld(c, r.hostId, r.ownerId, r.dueMs, r.id);
      if (problem) {
        await advanceReceipt(c, r, { phase: 'interrupted', atMs: r.dueMs, reason: problem });
      } else await parkWorld(c, r, event.id);
    }
    return;
  }
  if (mobileKind(r.kind)) {
    const [v] = await inspectMobile(c, r.ownerId, r.hostId, r.dueMs, { kind: r.kind, id: r.subjectId });
    if (!world || world.config?.annihilated || !v || v.blocked)
      await advanceReceipt(c, r, { phase: 'lost', atMs: r.dueMs, reason: 'missing' });
    else if (world.owner_id !== r.ownerId)
      await advanceReceipt(c, r, { phase: 'conquered', atMs: r.dueMs, reason: 'capture' });
    else
      await advanceReceipt(c, r, {
        phase: 'sealed',
        atMs: r.dueMs,
        unlockMs: custodyClock.transferUnlock(r.dueMs),
      });
    return;
  }
  const [item] = await physical(c, r.hostId, r.subjectId);
  if (!item || !world || world.config?.annihilated || articleType(item.item_key) !== r.kind)
    await advanceReceipt(c, r, { phase: 'lost', atMs: r.dueMs, reason: 'missing' });
  else if (world.owner_id !== r.ownerId)
    await advanceReceipt(c, r, { phase: 'conquered', atMs: r.dueMs, reason: 'capture' });
  else
    await advanceReceipt(c, r, {
      phase: 'sealed',
      atMs: r.dueMs,
      unlockMs: custodyClock.transferUnlock(r.dueMs),
    });
}
export function releaseSubject(pool: Pool, actor: string, input: ReleaseSubjectBody, clock: Clock = {}) {
  return guard(pool, clock, async (c, now) => {
    const t = await target(c, input.receiptId, actor);
    if (!t) missing(notices.receiptNotAvailable);
    const { r, world } = t;
    if (await exportedAgain(c, r)) unavailable(notices.claimVoidExportedAgain);
    const recipient = input.recipientId ?? actor;
    if (r.phase === 'released' && input.revision === r.revision - 1 && r.recipientId === recipient)
      return acknowledgment(r);
    if (
      !world ||
      world.owner_id !== actor ||
      world.config?.annihilated ||
      r.phase !== 'sealed' ||
      r.revision !== input.revision ||
      r.unlockMs === null
    )
      unavailable(notices.reviewCurrentReceipt);
    if (r.kind === 'world') {
      if (recipient !== actor) forbidden(notices.worldMayBeRestartedBy);
      await assertOffSiege(c, r.hostId);
      return acknowledgment(await wakeWorld(c, r, now));
    }
    if (r.kind !== 'npc') await assertOffSiege(c, r.hostId);
    // After sealing, a non-world receipt records elapsed real time from
    // its seal. The inventory, physical handover and balances keep game time.
    const receiptNow = r.dueMs + (wallAt(now) - reachedAt(r.dueMs));
    if (recipient !== actor) {
      if (receiptNow < r.unlockMs) forbidden(notices.originalOwnerMayReleaseReserve);
      const docked = await c.query(
        r.kind === 'npc'
          ? `SELECT 1 FROM ships s JOIN bodies w ON w.id=s.docked_body_id WHERE w.owner_id=$1 AND s.owner_id=$2
      AND s.status='docked' AND w.body_type='planet' AND w.population>0 AND NOT w.awaiting_founders
      AND NOT EXISTS (SELECT FROM sleeping_worlds a WHERE a.body_id=w.id)
      ORDER BY w.id,s.id LIMIT 1 FOR UPDATE OF w,s SKIP LOCKED`
          : "SELECT 1 FROM ships WHERE docked_body_id=$1 AND owner_id=$2 AND status='docked' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED",
        [r.hostId, recipient],
      );
      if (!docked.rowCount) unavailable(notices.selectedRecipientNeedsAvailableShip);
    }
    if (mobileKind(r.kind)) {
      await restoreMobile(c, actor, r.hostId, now, { kind: r.kind, id: r.subjectId }, recipient);
      return acknowledgment(
        await advanceReceipt(c, r, { phase: 'released', recipientId: recipient, atMs: receiptNow }),
      );
    }
    const [p] = await physical(c, r.hostId, r.subjectId);
    if (!p) unavailable(notices.physicalArticleNoLongerHere);
    const decision = custodyGoods.decideGroundReturn({
      actor,
      recipient,
      nowMs: receiptNow,
      expectedVersion: input.revision,
      shipment: {
        id: r.subjectId,
        owner: r.ownerId,
        kind: r.kind,
        host: r.hostId,
        version: r.revision,
        phase: r.phase,
        unlockMs: r.unlockMs,
      },
      row: {
        id: p.id,
        owner: world.owner_id,
        kind: articleType(p.item_key),
        host: r.hostId,
        exists: true,
        moved: false,
        listed: false,
      },
      roster: [...new Set([actor, recipient])].map((id) => ({ id, exists: true, disabled: false })),
    });
    if (decision.outcome === 'refused') unavailable(notices.articleCannotBeReleasedUnder);
    if (decision.outcome === 'transferred') {
      const removed = await c.query('DELETE FROM planet_items WHERE id=$1 AND body_id=$2', [
        p.id,
        r.hostId,
      ]);
      if (removed.rowCount !== 1) unavailable(notices.articleMissing);
      await grantExchangeClaim(
        c,
        r.hostId,
        recipient,
        { itemKey: p.item_key, itemId: p.id },
        'custody',
        now,
      );
    }
    return acknowledgment(
      await advanceReceipt(c, r, { phase: 'released', recipientId: recipient, atMs: receiptNow }),
    );
  });
}
