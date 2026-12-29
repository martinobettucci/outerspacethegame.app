/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** Give up a named order once, under the same locks as its delivery. */
import { gameNow } from '../sim/devClock.js';
import { COLONIZER_ITEM_KEY, effectiveTankU, HULLS, workDone, type FarmLine, type StarFuel } from '@atg/shared';
import type pg from 'pg';
import { notices } from '../messages/catalogue.js';
import { display } from '../observatory/clocks.js';
import { transition } from '../observatory/journal.js';
import { evalShipFuel, rebaseShipDrain, setTankBalance } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { assertOffSiege, assertShipFree } from './combatRules.js';
import { assertShipUnlisted } from './exchange.js';
import { addStoredItem } from './exchangeManifest.js';
import { lockGround } from './hullLocks.js';
import { groundItemDestination, storeItem } from './itemStorage.js';
import { requireLiveCrew } from './lifeSupport.js';
import { clearAlarm } from './orderClock.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError, creditBundle, type AbandonReceipt } from './planets.js';
import { settleShipWorks } from './shipWorks.js';
import { workReturn, workRow, type SiteWork } from './works.js';

type Client = pg.PoolClient;
type Row = pg.QueryResultRow;
const missing = () => new CommandError('not_found', notices.worksNotFound);
const finished = () => new CommandError('not_available', notices.worksAlreadyFinished);

export function awaitingPart(w: SiteWork) {
  const p = w.order?.payload;
  return w.kind === 'habitat' && p && p.mounted.length < p.cores;
}

/** Find both ports before taking either lock. Recheck ownership and work
 * under those locks. A receipt is never looked up by work id alone. */
export async function lockWithdrawal(c: Client, bodyId: string, workId: string) {
  const { rows } = await c.query(
    `SELECT p.body_id,p.target_ship_id FROM works w JOIN works p
       ON p.id=w.id OR (p.gate_id=w.gate_id AND p.closed_at IS NULL)
       WHERE w.body_id=$1 AND w.id=$2 AND w.closed_at IS NULL`, [bodyId, workId]);
  if (rows.some(r => r.target_ship_id || r.body_id !== bodyId))
    await lockGround(c, { ports: [bodyId, ...rows.map(r => r.body_id)], hulls: rows.map(r => r.target_ship_id) });
}

async function close(c: Client, w: SiteWork, now: number): Promise<AbandonReceipt> {
  const receipt: AbandonReceipt = { buildingId: w.order?.hostId ?? w.id, kind: w.kind,
    returned: workReturn(w), clearedAt: null };
  const changed = await c.query(
    `UPDATE works SET closed_at=$2,receipt=$3,turn_at=NULL,due_at=NULL,workers=0,requested_workers=0
      WHERE id=$1 AND closed_at IS NULL`, [w.id, new Date(now), receipt]);
  if (!changed.rowCount) throw finished();
  await clearAlarm(c, w.id);
  return receipt;
}

async function releaseFit(c: Client, w: SiteWork, now: number) {
  const { targetId, bodyId, shipId, payload: p } = w.order!;
  const fitting = w.kind === 'install';
  const { rowCount } = await c.query(
    `UPDATE ships SET installing_item=NULL,install_started_at=NULL,
        accessory_ids=CASE WHEN $3 THEN accessory_ids-$4::text ELSE accessory_ids END
       WHERE id=$1 AND installing_item=$2 AND install_started_at=$5`,
    [targetId, fitting ? p.itemKey : 'uninstall:' + p.itemKey, fitting, p.itemKey, new Date(p.startedAtMs)]);
  if (!rowCount) throw finished();
  if (!fitting) return;
  if (bodyId) {
    // If a warehouse was lost, a displaced item still counts against
    // storage. The ordinary ground buffer preserves its unique identity.
    const { place } = await groundItemDestination(c, bodyId);
    await storeItem(c, bodyId, p.itemKey, place?.id ?? null, p.itemId);
    await display(c, bodyId, now);
  } else {
    const { rows: [host] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
    const items = { ...host.crusader_items };
    items[p.itemKey] = (items[p.itemKey] ?? 0) + 1;
    await c.query('UPDATE ships SET crusader_items=$2,crusader_item_ids=$3 WHERE id=$1',
      [shipId, items, addStoredItem(host, p.itemKey, p.itemId)]);
  }
}

async function releaseWorld(c: Client, w: SiteWork, now: number) {
  const { bodyId, hostId, payload: p } = w.order!;
  switch (w.kind) {
    case 'install': case 'remove': return releaseFit(c, w, now);
    case 'repair':
      await c.query(`UPDATE buildings SET repair_due_at=NULL,condition_revision=condition_revision+1
        WHERE id=$1 AND condition_revision=$2`, [hostId, p.revision]);
      break;
    case 'unit':
      await c.query('DELETE FROM unit_queue WHERE id=$1 AND district_id=$2', [p.queue, hostId]);
      break;
    case 'course':
      await c.query('DELETE FROM orbital_courses WHERE id=$1 AND body_id=$2', [p.courseId, bodyId]);
      break;
    case 'habitat': {
      const { rows: [project] } = await c.query(
        'DELETE FROM orbital_projects WHERE id=$1 AND body_id=$2 RETURNING revision', [p.projectId, bodyId]);
      if (!project) throw finished();
      await c.query(`UPDATE bodies SET config=coalesce(config,'{}')||jsonb_build_object('orbital_revision',$2::int)
        WHERE id=$1`, [bodyId, Number(project.revision) + 1]);
      // Old contributions carried counts, new fittings carry the real copy.
      const count = Math.floor((p.mounted.length + (p.priorCores ?? 0)) / 2);
      for (let i = 0; i < count; i++) {
        const { place } = await groundItemDestination(c, bodyId!);
        await storeItem(c, bodyId!, COLONIZER_ITEM_KEY, place?.id ?? null, p.mounted[i] ?? null);
      }
      await display(c, bodyId!, now);
      await transition(c, 'assembly', p.projectId, now, { active: false, deployed: false, world: bodyId });
      break;
    }
    case 'retool':
      if (p.line) {
        const { rows: [farm] } = await c.query('SELECT lines FROM buildings WHERE id=$1 FOR UPDATE', [hostId]);
        const lines = (farm.lines as FarmLine[]).map(l =>
          l.recipe === p.line ? { recipe: p.previous, on: l.on } : l);
        await c.query('UPDATE buildings SET recipe=$2,lines=$3 WHERE id=$1',
          [hostId, lines[0]!.recipe, JSON.stringify(lines)]);
      } else {
        await c.query(`UPDATE buildings SET status='active',recipe=$2,completes_at=NULL,config=config-'worksMs'
          WHERE id=$1 AND status='retooling'`, [hostId, p.previous]);
      }
      break;
  }
}

export async function abandonOrder(c: Client, bodyId: string, id: string, now: number) {
  const { rows: [first] } = await c.query(
    'SELECT * FROM works WHERE id=$1 AND body_id=$2 AND closed_at IS NULL FOR UPDATE', [id, bodyId]);
  if (!first) throw missing();
  const gate = first.gate_id;
  if (gate) {
    const { rows } = await c.query('SELECT body_id FROM works WHERE gate_id=$1 AND closed_at IS NULL', [gate]);
    for (const other of rows) if (other.body_id !== first.body_id)
      await recomputePlanetRates(c, other.body_id, now);
  }
  const jobs = gate ? (await c.query('SELECT * FROM works WHERE gate_id=$1 AND closed_at IS NULL FOR UPDATE', [gate])).rows : [first];
  const orders = jobs.map(workRow);
  if (orders.every(w => workDone(w) && !awaitingPart(w))) throw finished();
  let local: AbandonReceipt | undefined;
  for (const w of orders) {
    const receipt = await close(c, w, now);
    await creditBundle(c, w.order!.bodyId!, receipt.returned, now);
    if (w.id === first.id) local = receipt;
    await releaseWorld(c, w, now);
  }
  if (gate) await c.query("DELETE FROM stargates WHERE id=$1 AND status='building'", [gate]);
  for (const w of orders) await recomputePlanetRates(c, w.order!.bodyId!, now);
  return local!;
}

/** Also used by a stop sent by an older accessory panel. */
export async function abandonAboardLocked(c: Client, ship: Row, workId: string, now: number) {
  const { rows: [row] } = await c.query(
    'SELECT receipt FROM works WHERE id=$1 AND ship_id=$2 FOR UPDATE', [workId, ship.id]);
  if (!row) throw missing();
  if (row.receipt) return row.receipt as AbandonReceipt;
  const w = (await settleShipWorks(c, ship.id, now, ship)).find(j => j.id === workId.toLowerCase());
  if (!w || workDone(w)) throw finished();
  const receipt = await close(c, w, now);
  const tank = w.order!.payload.tank as StarFuel | undefined;
  const column = w.order!.cargo || tank ? 'cargo' : 'crusader_stock';
  const stock = { ...ship[column] };
  if (tank) {
    const before = evalShipFuel(ship, now).units, refund = receipt.returned[tank] ?? 0;
    const hull = HULLS[(ship.hull_category + '_' + ship.hull_size) as keyof typeof HULLS];
    const capacity = effectiveTankU(hull?.tankU ?? 0, ship.upgrades);
    const fit = Math.min(refund, Math.max(0, capacity - before));
    if (fit < refund) stock[tank] = (stock[tank] ?? 0) + (refund - fit);
    if (fit && ship.status === 'stranded') {
      ship.status = ship.hover_body_id ? 'hovering' : 'idle';
      await c.query('UPDATE ships SET status=$2 WHERE id=$1', [ship.id, ship.status]);
      await rebaseShipDrain(c, ship, now, 'tank', { setUnits: before + fit });
    } else if (fit) await setTankBalance(c, ship, now, before + fit);
  } else {
    for (const [r, t] of Object.entries(receipt.returned)) stock[r] = (stock[r] ?? 0) + t;
  }
  await c.query(`UPDATE ships SET ${column}=$2 WHERE id=$1`, [ship.id, stock]);
  ship[column] = stock;
  if (w.kind === 'batch') {
    const key = w.order!.payload.itemKey;
    await c.query(`UPDATE ships SET conversions=conversions-$2::text WHERE id=$1 AND conversions->$2::text->>'workId'=$3`,
      [ship.id, key, workId.toLowerCase()]);
    delete ship.conversions[key];
  }
  if (w.kind === 'install' || w.kind === 'remove') await releaseFit(c, w, now);
  await settleShipWorks(c, ship.id, now, ship);
  return receipt;
}

/** An idempotent change of state. The caller has settled the previous
 * rate and will recalculate this store at the same instant. The ordered crew
 * stays remembered: a construction resumed gets it back (DAT §14.190). */
export async function switchOrder(c: Client, w: SiteWork, suspend: boolean) {
  if (suspend === (w.state === 'suspended')) return;
  await c.query(
    `UPDATE works SET state=$2, workers=0, waiting_for='{}', turn_at=NULL
      WHERE id=$1 AND closed_at IS NULL`, [w.id, suspend ? 'suspended' : 'waiting']);
}

/** The guest has authority over this signed repair alone. The receipt is
 * shown without the identity of the workshop or its private inventory. */
async function commandVisit(c: Client, ship: Row, workId: string, action: 'suspend' | 'resume' | 'abandon', now: number) {
  const { rows: [job] } = await c.query(
    `SELECT w.id,w.body_id,w.receipt,p.state FROM works w JOIN port_receipts p ON p.work_id=w.id
      WHERE w.kind='port' AND w.target_ship_id=$1 AND w.id=$2 AND p.ship_id=$1 AND p.player_id=$3`,
    [ship.id, workId, ship.owner_id]);
  if (!job) return;
  if (action === 'abandon' && job.receipt) return { returned: job.receipt.returned };
  if (job.state !== 'open' || ship.status !== 'docked' || job.body_id !== ship.docked_body_id) throw missing();
  const read = async () => (await recomputePlanetRates(c, job.body_id, now))?.works.works.find(w => w.id === job.id);
  const w = await read();
  if (!w || workDone(w)) throw finished();
  if (action === 'abandon') return { returned: (await abandonOrder(c, job.body_id, job.id, now)).returned };
  await switchOrder(c, w, action === 'suspend');
  const next = await read();
  if (!next) throw finished();
  return { state: next.state };
}

export async function commandAboard(pool: pg.Pool, owner: string, shipId: string, workId: string,
  action: 'suspend' | 'resume' | 'abandon', clock?: number) {
  return orderTransaction(pool, async c => {
    const targets = async () => [shipId, ...(await c.query(
      'SELECT target_ship_id FROM works WHERE ship_id=$1 AND id=$2 AND closed_at IS NULL', [shipId, workId]
    )).rows.map(r => r.target_ship_id)];
    await lockGround(c, { hulls: targets, owner, port: true });
    const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== owner) throw new CommandError('forbidden', notices.doNotCommandShip);
    const now = clock ?? gameNow();
    requireLiveCrew(ship, now);
    await assertShipFree(c, ship.id);
    await assertShipUnlisted(c, ship.id);
    if (ship.docked_body_id) await assertOffSiege(c, ship.docked_body_id);
    const visit = await commandVisit(c, ship, workId, action, now);
    if (visit) return visit;
    if (action === 'abandon') return abandonAboardLocked(c, ship, workId, now);
    const w = (await settleShipWorks(c, ship.id, now)).find(j => j.id === workId.toLowerCase());
    if (!w) throw missing();
    if (workDone(w)) throw finished();
    await switchOrder(c, w, action === 'suspend');
    const next = await settleShipWorks(c, ship.id, now);
    return { state: next.find(j => j.id === w.id)!.state };
  });
}
