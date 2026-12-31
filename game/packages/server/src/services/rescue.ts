/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type pg from 'pg';
import {
  addResidents, otherPeoples, populationLimit, RESCUE, rescueParty, rescueStores, rescueWarnings,
  residentTotals, residentsOf, type Residents, type RescueBill, type RescueLine, type RescueOrder,
  type RescueReading, type RescueReply, type ResourceBundle,
} from '@atg/shared';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import { notices } from '../messages/catalogue.js';
import { gameNow, wallAt } from '../sim/devClock.js';
import { chartInstant, lockTimeline } from '../sim/events.js';
import { schoolReading, supplyCalendar, worldOutlook } from '../sim/population.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { privilegesAt } from './diplomacyCore.js';
import { forbidden, postStock, readStock, unavailable } from './exchangeBase.js';
import { proposedRates } from './fuelRates.js';
import { lockGround } from './hullLocks.js';
import { orderTransaction } from './orderTransaction.js';
import { availableOffer, minimumRescue, rescueBill, rescueStock } from './rescuePrice.js';
import { newDanger, nextRescue, rescueState } from './rescueState.js';
import { dayMs, followWorks } from './works.js';

interface Visit {
  id: string;
  until: number;
  quote?: RescueReading & { lines: RescueLine[]; asOfMs: number };
}
type Client = pg.PoolClient;

function census(b: pg.QueryResultRow) {
  const children = Number(b.pop_children), seniors = Number(b.pop_seniors);
  return residentsOf({ children, seniors, actives: Math.max(0, b.population - children - seniors) }, b.peoples);
}

/** Run exactly the same arrival for a preview and the signed order.
 * The former lives entirely inside a savepoint. */
async function land(c: Client, body: string, owner: string, before: Residents, now: number,
  bill: RescueBill): Promise<RescueReading> {
  const reading: RescueReading = { ...bill, ticket: null, warnings: {}, homeless: false, crowded: false };
  if (!bill.count) return reading;
  const delta: ResourceBundle = rescueStores(bill.count);
  for (const { key, tons } of bill.paid) delta[key] = (delta[key] ?? 0) - tons;
  await postStock(c, body, delta, now);
  const people = addResidents(before, rescueParty(bill.count));
  const { children, seniors } = residentTotals(people);
  await c.query(`UPDATE bodies SET population=population+$2, pop_children=$3, pop_seniors=$4,
      peoples=$5, rescue_loss=false, rescue_visit=NULL WHERE id=$1`,
    [body, bill.count, children, seniors, otherPeoples(people)]);
  const snap = await recomputePlanetRates(c, body, now);
  if (!snap || snap.ownerId !== owner) unavailable(notices.rescueUnavailable);
  const { illnessDecay } = await privilegesAt(c, body, owner);
  const calendar = supplyCalendar(snap, now, config.TIME_SCALE, illnessDecay);
  const outlook = worldOutlook(snap, schoolReading(snap, now), calendar);
  return { ...reading, warnings: rescueWarnings(outlook),
    homeless: !snap.buildings.some(b => b.key === 'residential' && b.status === 'active'),
    crowded: snap.population > populationLimit(snap.size, snap.quality, snap.artificial) };
}

export function rescueOrder(pool: pg.Pool, actor: string, body: string, order: RescueOrder): Promise<RescueReply> {
  return orderTransaction<RescueReply>(pool, async c => {
    await lockTimeline(c, 'order');
    const { rows: [captain] } = await c.query('SELECT rescue_at FROM players WHERE id=$1 FOR UPDATE', [actor]);
    await lockGround(c, { ports: [body], moved: notices.rescueChanged });
    const { rows: [world] } = await c.query(
      `SELECT id, owner_id, population, pop_children, pop_seniors, peoples, awaiting_founders,
       config, climate, rescue_loss, rescue_visit FROM bodies WHERE id=$1 AND body_type='planet'`, [body]);
    if (!captain || !world || world.owner_id !== actor) forbidden(notices.planetNotYours);
    const now = gameNow(), wall = wallAt(now);
    const visit: Visit | null = world.rescue_visit;
    if (order.kind === 'leave') {
      if (visit?.id === order.visit) await c.query('UPDATE bodies SET rescue_visit=NULL WHERE id=$1', [body]);
      return { kind: 'left' };
    }
    const before = census(world);
    const state = await rescueState(c, world, before, captain.rescue_at, wall, await worldMode(c, body) !== 'active');
    if (state?.nextAt) unavailable(notices.rescueWaiting);
    if (!state?.lost || state.blocked) unavailable(notices.rescueUnavailable);
    const current: Visit | null = order.kind === 'call'
      ? { id: randomUUID(), until: wall + RESCUE.visitMinutes * 60_000 }
      : visit?.id === order.visit && visit.until > wall ? visit : null;
    if (!current) unavailable(notices.rescueGone);
    const saved = current.quote;
    if (order.kind === 'agree' && (!order.confirmed || !saved?.ticket || saved.ticket !== order.ticket))
      unavailable(notices.rescueChanged);

    await chartInstant(c, now);
    if (order.kind !== 'agree') await c.query('SAVEPOINT rescue_preview');
    await followWorks(c, body, now);
    const stock = rescueStock(await readStock(c, body, now, true));
    const rates = await proposedRates(c);
    const offered = order.kind === 'offer' ? order.lines : saved?.lines ?? [];
    const lines = availableOffer(offered, stock);
    const bill = rescueBill(rates, lines);
    if (order.kind === 'agree') {
      if (!saved || !bill.count || bill.count !== saved.count || !isDeepStrictEqual(bill.paid, saved.paid))
        unavailable(notices.rescueChanged);
      const landed = await land(c, body, actor, before, now, bill);
      if (newDanger(saved, landed, now - saved.asOfMs, dayMs())) unavailable(notices.rescueChanged);
      await c.query('UPDATE players SET rescue_at=$2, rescue_body_id=$3 WHERE id=$1', [actor, new Date(wall), body]);
      return { kind: 'landed', nextAt: new Date(nextRescue(wall)).toISOString() };
    }
    const quote = order.kind === 'offer' ? await land(c, body, actor, before, now, bill) : null;
    await c.query('ROLLBACK TO SAVEPOINT rescue_preview');
    await c.query('RELEASE SAVEPOINT rescue_preview');
    delete current.quote;
    if (quote?.count) {
      quote.ticket = randomUUID();
      current.quote = { ...quote, lines, asOfMs: now };
    }
    await c.query('UPDATE bodies SET rescue_visit=$2 WHERE id=$1', [body, current]);
    return { kind: 'table', table: { visit: current.id, until: new Date(current.until).toISOString(),
      remainingMs: current.until - wall, stock, offered: lines, minimum: minimumRescue(rates, stock), quote } };
  }, notices.rescueChanged);
}
