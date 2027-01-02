/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/SCHEMA.md §171 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/SCHEMA.md §170 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/SCHEMA.md §164 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_GUIDE.md §6.0 | docs/SCHEMA.md §139 | docs/DAT.md §14.143 */
/**
 * The works of a world on their rows: read, brought to an instant, served from
 * what the world leaves, written back. The rule itself is `@atg/shared`
 * (`pacedWorks.ts`). Only the computation of the rates of a world calls the
 * second half, on a world that it holds.
 */
import {
  armourAt, burnTotalMs, GENERIC_MINE, abandonReturns, advanceWorks, begunGram, GAME_DAY_SECONDS, outlook, resolveCost, serveWorks, term, toGrams,
  type BuildingKey, steelChoices, studyChange, toTonnes, usedGrams, workClock, workDone, workPerDay, changePace, constructionPace, constructionTerms,
  PREFABRICATION, workGoods, type ConstructionTerms, type FixedWork, type WorkLevel, type SchoolStore,
  type WorkOutlook, type OrderKind, type WorkSubject, type Climate, type CostBundle, type PacedWork, type ResourceBundle, type ResourceFlow, type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { orderSubject, writeOrderAlarm, type Delivery } from './orderClock.js';
import { config } from '../config.js';
import { enqueue } from '../sim/events.js';
import { evalLazy, type LazyQuantity } from '../sim/lazy.js';
import { addBundles, paidSoFar, readInvestedPaid } from './demolitionAccount.js';
import { reportCombat } from './combatReports.js';
import { schoolStop } from '../messages/combatMail.js';

type Goods = Partial<Record<ResourceId, number>>;
export interface SignedPace extends Pick<ConstructionTerms, 'industry' | 'engineer' | 'agreed'> {
  /** The building of a construction or level, or a work of fixed length.
   * Absent on a site signed before a design could have its own hours. */
  key?: BuildingKey | FixedWork;
  level: WorkLevel;
  dayMs: number;
  /** Ranks of study already learned when these terms were written for a work
   * already running. They do not shorten it by themselves (DAT §14.194). */
  studied?: number;
}

/** A work quoted with the crew of the order, ready to be signed. */
export interface CrewQuote { totalMs: number; signed: SignedPace; workers: number }

interface TimedWork extends PacedWork {
  asOfMs: number;
  /** Next change foreseen when the row was written. */
  turnAtMs: number | null;
  /** State on the row, before this reading. */
  wasRunning: boolean;
  startedAtMs: number;
  toldAtMs: number | null;
}
export interface SchoolClock extends TimedWork {
  kind: 'school';
  /** Changes in the output of the shifts while pupils are away. A late
   * reading must apply them only to the time actually spent in class. */
  study?: Goods;
  studyDeposits?: Goods;
}
export type WorldWork = SiteWork | SchoolClock;

export interface SiteWork extends TimedWork {
  /** Present on a work that takes a crew. */
  signed?: SignedPace;
  learned?: string[];
  terms?: ConstructionTerms;
  workers?: number;
  requestedWorkers?: number;
  /** A burning: the level of its smelter, when that smelter is at work. */
  burnLevel?: 1 | 2 | 3;
  buildingId: string;
  kind: 'build' | 'level' | 'generic' | OrderKind;
  /** A non-site delivery uses its own id as the reading key, since many
   * works can have the same producing building. */
  order?: Delivery;
  /** Calculated from the actual turns when a late reading crosses delivery. */
  paidAtMs?: number;
  /** End announced on the building. */
  endsAtMs: number | null;
}

/** Real milliseconds of a game day on this deployment. */
export const dayMs = () => (GAME_DAY_SECONDS * 1000) / Math.max(config.TIME_SCALE, 1e-9);
const ms = (at: Date | null) => (at === null ? null : new Date(at).getTime());

export async function openWorks(client: pg.PoolClient, bodyId: string, forUpdate = false): Promise<SiteWork[]> {
  const { rows } = await client.query(
    `SELECT w.*, b.completes_at, coalesce((b.config->>'upgradeTo')::int,b.level) AS target,
       ARRAY(SELECT node_key FROM tech_unlocks WHERE body_id=$1 AND node_key=ANY($2::text[])) AS learned
       ,CASE WHEN w.kind='unit' THEN EXISTS (
           SELECT FROM unit_queue q WHERE q.district_id=w.host_id AND q.ready_at IS NOT NULL
             AND q.id::text<>w.payload->>'queue')
         WHEN w.kind='item' AND w.payload->>'foundry'='true' THEN EXISTS (
           SELECT FROM events e WHERE e.kind='item_fabricated' AND e.processed_at IS NULL
             AND NOT (e.payload ? 'workId') AND NOT (e.payload ? 'finishedAtMs')
             AND e.payload->>'hostId'=w.host_id::text)
         ELSE false END AS blocked
       FROM works w LEFT JOIN buildings b ON b.id=w.building_id
      WHERE w.body_id=$1 AND w.closed_at IS NULL ORDER BY w.started_at, w.seq${forUpdate ? ' FOR UPDATE OF w' : ''}`,
    [bodyId, PREFABRICATION]);
  // The host survives losing its auxiliary line. A new factory is seen
  // on the next change of rates, in age order under the world lock.
  for (const r of rows) if (r.payload?.factory && !r.line_id) {
    r.blocked = true;
    if (forUpdate && r.state !== 'suspended') {
      const { pickL3Factory } = await import('./workOrders.js');
      const line = await pickL3Factory(client, bodyId);
      if (line) {
        await client.query('UPDATE works SET line_id=$2 WHERE id=$1', [r.id, line]);
        r.line_id = line;
        r.blocked = false;
      }
    }
  }
  return rows.map(workRow);
}

export function workRow(r: pg.QueryResultRow): SiteWork {
  const signed: SignedPace | undefined = r.kind === 'build' || r.kind === 'level'
    ? r.terms ?? priorTerms(r.target ?? 1, Number(r.total_ms))
    : r.kind === 'retool' || r.kind === 'generic' ? r.terms ?? undefined : undefined;
  return {
    ...(signed && {
      workers: r.workers ?? 0, requestedWorkers: r.requested_workers ?? 0, learned: r.learned ?? [],
      signed, noCrewMs: noCrewMs(signed, r.learned ?? []),
    }),
    ...(r.progress_step && { step: r.progress_step }),
    // A ship can leave or be lost. Its lazy hull repair and the steel
    // clock both stop at the very next turn until they are read together.
    ...(r.kind === 'port' && {
      ...steelChoices(r.payload.points, r.payload.floor), bill: r.payload.bill,
      limitMs: r.state === 'running' ? Math.min(Number(r.total_ms),
        Number(r.done_ms) + Math.max(0, ms(r.turn_at)! - ms(r.as_of)!)) : Number(r.done_ms),
    }),
    ...(!r.building_id && {
      order: { kind: r.kind, bodyId: r.body_id ?? undefined, shipId: r.ship_id ?? undefined,
        hostId: r.host_id ?? undefined, targetId: r.target_ship_id ?? undefined, gateId: r.gate_id ?? undefined,
        cargo: !!r.cargo, payload: r.payload },
      line: r.line_id ?? undefined, blocked: !!r.blocked, ...(r.limit_ms != null && { limitMs: Number(r.limit_ms) }),
    }),
    ...(r.kind === 'burn' && { yields: true }),
    id: r.id, buildingId: r.building_id ?? r.id, kind: r.kind, price: r.price, prepaid: r.prepaid,
    totalMs: Number(r.total_ms), doneMs: Number(r.done_ms), state: r.state, waitingFor: r.waiting_for,
    asOfMs: ms(r.as_of)!, turnAtMs: ms(r.turn_at), wasRunning: r.state === 'running',
    startedAtMs: ms(r.started_at)!, toldAtMs: ms(r.told_at), endsAtMs: ms(r.building_id ? r.completes_at : r.due_at),
  };
}

/** What the whole site would take with no workers, the pace at which a start
 * is measured. The trade saving needs workers, so no census enters here. */
const noCrewMs = ({ key, level, industry, engineer, studied, dayMs: day }: SignedPace, learned: readonly string[]) =>
  constructionPace(level, constructionTerms(industry, engineer, 0, 0, learned, studied), 0, day, key).totalMs;

/** Older sites know their original quote but not its separate terms. */
function priorTerms(level: WorkLevel, totalMs: number): SignedPace {
  const day = dayMs();
  const standard = constructionPace(level, { industry: 1, engineer: 0, trade: 0, rank: 0 }, 0, day);
  return { level, dayMs: day, industry: totalMs / standard.totalMs, engineer: 0, agreed: true };
}

/** Called *after* settling the old lines. Buildings have first claim. Waiting
 * sites keep their workers. If there are fewer adults now, the oldest crews
 * keep their places first. Only the player's order can increase a crew. A
 * suspended site holds nobody and remembers the crew that was ordered. */
export function paceSites(
  works: readonly WorldWork[], local: { available: number; engineers: number; adults: number },
): WorldWork[] {
  let left = local.available;
  return works.map((w): WorldWork => {
    if (w.kind === 'school') return w;
    const signed = w.signed;
    if (!signed) return w;
    const done = workDone(w), released = done || w.state === 'suspended';
    const workers = released ? 0 : Math.min(w.workers ?? 0, left);
    left -= workers;
    const { key, level, industry, engineer, agreed, studied } = signed;
    const terms = constructionTerms(industry, engineer, local.engineers, local.adults, w.learned ?? [], studied);
    if (agreed) terms.agreed = true;
    const current = { ...w, workers, terms, noCrewMs: noCrewMs(signed, w.learned ?? []) };
    if (released) return done ? { ...current, requestedWorkers: 0 } : current;
    return changePace(current, constructionPace(level, terms, workers, signed.dayMs, key).totalMs);
  });
}

/** The clock and the pupils of a new class are written at the same count.
 * No clock on an existing class means it is already paid. */
export function schoolClock(work: PacedWork, nowMs: number, previous?: SchoolClock): SchoolClock {
  return { ...work, kind: 'school', asOfMs: nowMs, startedAtMs: previous?.startedAtMs ?? nowMs,
    turnAtMs: null, toldAtMs: previous?.toldAtMs ?? null, wasRunning: work.state === 'running' };
}

/** The sites already come in order of start, then sequence. The daily
 * count comes after sites opened at exactly the same instant. */
export function workQueue(sites: SiteWork[], school?: SchoolClock): WorldWork[] {
  return school ? [...sites, school].sort((a, b) => a.startedAtMs - b.startedAtMs) : sites;
}

/** Brings the works to an instant. `stocks` holds the store at that instant as
 * its lines read it; the goods of the works are corrected in place. */
export function bringWorks<T extends WorldWork>(
  works: readonly T[], lines: Partial<Record<ResourceId, LazyQuantity>>, stocks: Goods, kept: Goods, nowMs: number,
  deposits?: { lines: Partial<Record<ResourceId, LazyQuantity>>; amounts: Goods },
): T[] {
  if (!works.length) return [];
  const day = dayMs();
  const goods = new Set(works.flatMap(workGoods).filter(r => lines[r] || stocks[r] !== undefined));
  const turn = Math.min(...works.map((w) => w.turnAtMs ?? Infinity));
  const until = Math.min(nowMs, turn);
  const school = works.find(w => w.kind === 'school');
  const study = school?.kind === 'school' ? school.study : undefined;
  const inClass = school?.state === 'running' && !workDone(school);
  if (nowMs > until && study) for (const r of Object.keys(study) as ResourceId[]) goods.add(r);
  const begun = (list: readonly T[], r: ResourceId) => list.reduce((sum, w) => sum + begunGram(w, r), 0);
  // Until the next change foreseen the lines already hold the takes: only the
  // fraction of a gram that is begun has to be moved.
  const linear = works.map((w): T => w.state !== 'running' ? w
    : { ...w, doneMs: Math.min(w.limitMs ?? w.totalMs, w.doneMs + Math.max(0, Math.round(until - w.asOfMs))),
      ...((w.kind === 'generic' || (w.kind !== 'school' && w.order)) &&
        w.doneMs < (w.limitMs ?? w.totalMs) &&
        w.asOfMs + (w.limitMs ?? w.totalMs) - w.doneMs <= until &&
        { paidAtMs: w.asOfMs + (w.limitMs ?? w.totalMs) - w.doneMs }) });
  const late = nowMs > until;
  const at = (r: ResourceId) => {
    const line = lines[r];
    return line ? evalLazy(line, until, config.TIME_SCALE, { min: 0 }) : 0;
  };
  const stock: Goods = {};
  for (const r of goods) stock[r] = Math.max(0, (late ? at(r) : stocks[r] ?? 0) + begun(linear, r) - begun(works, r));
  if (!late) {
    Object.assign(stocks, stock);
    return linear.map((w) => ({ ...w, asOfMs: nowMs }));
  }
  // The change was due and nobody has seen it: the worker is behind.
  const base: Goods = {};
  for (const r of goods) base[r] = (lines[r]?.ratePerDay ?? 0) - (inClass ? study?.[r] ?? 0 : 0);
  // A fully paid work can still await its event. Its flow already ended.
  for (const w of works) if (w.state === 'running' && !w.prepaid && !workDone(w))
    for (const [r, t] of Object.entries(workPerDay(w, day)) as [ResourceId, number][]) base[r] = (base[r] ?? 0) + t;
  const span = Math.round(nowMs - until);
  const next = advanceWorks(linear, { stock, base, kept, study }, span, day);
  for (const r of goods) stocks[r] = next.stock[r] ?? 0;
  if (deposits && school?.kind === 'school' && school.studyDeposits) {
    for (const [r, change] of Object.entries(school.studyDeposits) as [ResourceId, number][]) {
      const line = deposits.lines[r];
      if (!line) continue;
      const left = evalLazy(line, until, config.TIME_SCALE, { min: 0 });
      const normal = line.ratePerDay - (inClass ? change : 0);
      deposits.amounts[r] = Math.max(0, left + (normal * span + change * next.studyMs) / day);
    }
  }
  return next.works.map((w, i) => {
    const prior = linear[i]!;
    const end = prior.kind !== 'school' && (prior.kind === 'generic' || prior.order) &&
      next.turns.find(t => t.id === w.id && (t.turn === 'finished' || (t.turn === 'stopped' && !t.goods.length && w.limitMs === w.doneMs)));
    return { ...prior, ...w, asOfMs: nowMs, ...(end && { paidAtMs: until + end.atMs }) };
  });
}

export interface ServedWorks {
  works: SiteWork[]; school?: SchoolClock; kept: Goods; base: Goods; nextMs: number | null;
}

/** The same unrounded store and queue for every review. */
export function worksStore(served: ServedWorks, stock: Goods): SchoolStore {
  return { stock, base: served.base, kept: served.kept, study: served.school?.study, dayMs: dayMs(),
    queue: workQueue(served.works, served.school).map(({ id, price, totalMs, noCrewMs, doneMs, step, state, waitingFor, prepaid, menus, bill, portFloor, line, blocked, limitMs, yields }) =>
      ({ id, price, totalMs, noCrewMs, doneMs, step, state, waitingFor, prepaid, menus, bill, portFloor, line, blocked, limitMs, ...(yields && { yields }) })) };
}

type ShiftRates = {
  stockRates: Goods; flows: ResourceFlow[]; depositRates?: Goods;
  /** What each smelter that burns does on this shift. */
  industries?: readonly { buildingId: string; burnPace?: number }[];
};

/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192
 * The crew of the smelter on duty sets the length of a burning. With nobody,
 * or no smelter at work, it waits and takes nothing. */
function paceBurns(works: readonly WorldWork[], shift: ShiftRates, day: number): WorldWork[] {
  return works.map((w): WorldWork => {
    if (w.kind !== 'burn' || workDone(w)) return w;
    const pace = shift.industries!.find((i) => i.buildingId === w.order!.hostId)?.burnPace ?? 0;
    const totalMs = w.burnLevel ? burnTotalMs(w.order!.payload.tonnes, w.burnLevel, pace, day) : null;
    return totalMs === null ? { ...w, blocked: true } : { ...changePace(w, totalMs), blocked: false };
  });
}

/** Serves the queue with what the world leaves, and adds each take to the
 * rates and ledger of the shift actually on duty. An unowned, uninhabited
 * or sealed world is held. */
export function serveSites(
  works: readonly WorldWork[], stocks: Goods, kept: Goods,
  normal: ShiftRates, open: boolean, lesson?: ShiftRates,
): ServedWorks {
  const base = { ...normal.stockRates };
  const study = lesson && studyChange(base, lesson.stockRates);
  const studyDeposits = lesson && studyChange(normal.depositRates, lesson.depositRates);
  const day = dayMs();
  const awake = works.map((w): WorldWork => {
    if (w.kind === 'port') w = { ...w, limitMs: undefined };
    if (w.state === 'suspended') return w;
    if (!open) return { ...w, state: 'held', waitingFor: [] };
    return w.state === 'held' ? { ...w, state: 'waiting' } : w;
  });
  // The burnings come after the class: it is decided without them, and the
  // shift then on duty sets their pace.
  let queue = awake;
  if (normal.industries && awake.some((w) => w.kind === 'burn')) {
    const others = awake.filter((w) => w.kind !== 'burn');
    const studying = !!lesson && serveWorks(others, { stock: stocks, base, kept, study }, day).studying;
    queue = paceBurns(awake, studying ? lesson! : normal, day);
  }
  const served = serveWorks(queue, { stock: stocks, base, kept, study }, day);
  const rates = served.studying && lesson ? lesson : normal;
  Object.assign(rates.stockRates, served.rates);
  const next = served.works.map((w, i): WorldWork => {
    const row = { ...queue[i]!, ...w };
    return row.kind === 'school' ? { ...row, study, studyDeposits } : row;
  });
  for (const w of next) {
    if (w.state !== 'running' || w.prepaid || workDone(w)) continue;
    const source = w.kind === 'school' ? { kind: 'training' as const } : { kind: 'works' as const, id: w.buildingId };
    for (const [resource, tPerDay] of Object.entries(workPerDay(w, day)) as [ResourceId, number][])
      rates.flows.push({ resource, made: false, tPerDay, source });
  }
  return { works: next.filter((w): w is SiteWork => w.kind !== 'school'), kept, base, nextMs: served.nextMs,
    school: next.find((w): w is SchoolClock => w.kind === 'school') };
}

/** Writes the works back. Moves the end of each building whose end changed. */
export async function writeWorks(
  client: pg.PoolClient, world: { bodyId: string; ownerId: string | null; sealed: boolean; shipName?: string; hadSchool?: boolean }, served: ServedWorks, nowMs: number,
) {
  const turnAt = served.nextMs === null ? null : new Date(nowMs + served.nextMs);
  const school = served.school;
  if (school) {
    const tell = school.wasRunning && school.state === 'waiting' &&
      (school.toldAtMs === null || nowMs - school.toldAtMs >= dayMs());
    school.turnAtMs = turnAt?.getTime() ?? null;
    if (tell) {
      school.toldAtMs = nowMs;
      const { rows: [body] } = await client.query('SELECT name FROM bodies WHERE id=$1', [world.bodyId]);
      await reportCombat(client, [world.ownerId], { incident: world.bodyId, when: nowMs, kind: 'world',
        ...schoolStop(body.name, school.waitingFor) });
    }
    await client.query(`UPDATE bodies SET config=jsonb_set(coalesce(config,'{}'),'{school}',$2::jsonb) WHERE id=$1`,
      [world.bodyId, school]);
  } else if (world.hadSchool) {
    await client.query("UPDATE bodies SET config=config-'school' WHERE id=$1", [world.bodyId]);
  }
  const stopped: SiteWork[] = [];
  for (const w of served.works) {
    // One alert a game day for the same work: a store that is fed slowly stops
    // it again at each empty hour.
    const tell = w.wasRunning && w.state === 'waiting' && w.waitingFor.length > 0 && (w.toldAtMs === null || nowMs - w.toldAtMs >= dayMs());
    if (tell) stopped.push(w);
    await client.query(
      `UPDATE works SET done_ms=$2, as_of=$3, state=$4, waiting_for=$5, turn_at=$6, told_at=coalesce($7,told_at),
         total_ms=$8, progress_step=$9, terms=$10, workers=$11, requested_workers=$12 WHERE id=$1`,
      [w.id, w.doneMs, new Date(w.asOfMs), w.state, w.waitingFor, w.state === 'suspended' ? null : turnAt,
        tell ? new Date(nowMs) : null, w.totalMs, w.step ? JSON.stringify(w.step) : null, w.signed ?? null,
        w.workers ?? 0, w.requestedWorkers ?? 0]);
    // A paid conversion is delivered by this same rebase. No new end
    // should be scheduled for a building that is already producing.
    if (world.sealed) continue;
    if (w.kind === 'port') {
      // The hull_repaired alarm already follows this turn. No second
      // completion effect, and no stock ever leaves through the receipt.
      await client.query("UPDATE works SET price=$2, payload=$3 WHERE id=$1",
        [w.id, w.price, { ...w.order!.payload, bill: w.bill }]);
      continue;
    }
    if (w.order) {
      await writeOrderAlarm(client, w, nowMs);
      continue;
    }
    if (w.paidAtMs !== undefined) continue;
    const end = workDone(w) ? w.endsAtMs ?? nowMs : w.state === 'running' ? nowMs + w.totalMs - w.doneMs : null;
    if (end === w.endsAtMs) continue;
    await client.query('UPDATE buildings SET completes_at=$2 WHERE id=$1', [w.buildingId, end === null ? null : new Date(end)]);
    await client.query(
      `DELETE FROM events WHERE processed_at IS NULL AND kind='construction_complete' AND payload->>'buildingId'=$1`,
      [w.buildingId]);
    if (end !== null) await enqueue(client, 'construction_complete', new Date(end), { buildingId: w.buildingId });
  }
  if (stopped.length) await tellStops(client, world, stopped, nowMs);
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.33. The mailbox keeps one
 * English wording; `messages/combatMail.ts` reads it in French. */
async function tellStops(
  client: pg.PoolClient, world: { bodyId: string; ownerId: string | null; shipName?: string }, stopped: readonly SiteWork[], nowMs: number,
) {
  const { rows } = world.shipName ? { rows: [{ id: null, key: null, name: world.shipName }] } : await client.query(
    `SELECT b.id,b.key,w.name FROM bodies w LEFT JOIN buildings b ON b.body_id=w.id AND b.id=ANY($1::uuid[])
       WHERE w.id=$2`, [stopped.map(w => w.order?.hostId ?? w.buildingId), world.bodyId]);
  for (const work of stopped) {
    const site = rows.find(r => r.id === (work.order?.hostId ?? work.buildingId)) ?? rows[0];
    if (!site) continue;
    const name = work.kind === 'generic' ? GENERIC_MINE.recipe : site.key ?? orderSubject(work)?.name ?? work.kind;
    await reportCombat(client, [world.ownerId], {
      incident: work.id, when: nowMs, kind: 'world', title: `${site.name} · works stopped`,
      detail: `${capital(term('en', name))} waits for ${work.waitingFor.map((r) => term('en', r)).join(', ')}.`,
    });
  }
}

/** Opens a work. The rates of the world must be computed next: they decide
 * whether it can start, and when it ends. */
export async function startWork(client: pg.PoolClient, work: {
  bodyId: string; buildingId: string; kind: 'build' | 'level' | 'generic'; climate: Climate; cost: CostBundle; totalMs: number; nowMs: number;
  signed?: SignedPace; workers?: number;
}): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO works(body_id,building_id,kind,price,total_ms,as_of,started_at,terms,workers,requested_workers)
       VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$8) RETURNING id`,
    [work.bodyId, work.buildingId, work.kind, JSON.stringify(toGrams(resolveCost(work.cost, work.climate))),
      work.totalMs, new Date(work.nowMs), work.signed ?? null, work.workers ?? 0]);
  return rows[0]!.id;
}

/**
 * Settle a paid site once. Both a completion event and the rate calculation
 * crossing a conversion use the same receipt and investment rules.
 */
export async function finishSite(client: pg.PoolClient, buildingId: string, at: Date): Promise<string | null> {
  const { rows: [work] } = await client.query(
    'DELETE FROM works WHERE building_id=$1 AND closed_at IS NULL AND done_ms>=total_ms RETURNING id,price,kind', [buildingId]);
  if (!work) return null;
  const { rows: [b] } = await client.query(
    `SELECT key,level,config FROM buildings WHERE id=$1 AND status='constructing' FOR UPDATE`, [buildingId]);
  if (!b) return null;
  const current = Number(b.level);
  const target = work.kind === 'level' && Number(b.config?.upgradeTo) === current + 1 ? current + 1 : current;
  const before = work.kind === 'build' ? readInvestedPaid(b.config) : paidSoFar(b.key, current, b.config);
  // Keep every HP lost in construction. NULL still means full armour.
  await client.query(
    `UPDATE buildings SET status='active',completes_at=NULL,level=$2,combat_hp=combat_hp+$3,
       recipe=coalesce($7::text, recipe),
       workforce=CASE WHEN $7::text IS NOT NULL THEN 0 ELSE workforce END,
       config=(coalesce(config,'{}'::jsonb)-'upgradeTo'-'worksMs'-'genericMine')||jsonb_build_object(
         'investedPaid',$4::jsonb, 'completedWorks',coalesce(config->'completedWorks','[]'::jsonb)||to_jsonb($8::text)),
       staffed_at=CASE WHEN $7::text IS NOT NULL THEN NULL WHEN $5 THEN $6 ELSE staffed_at END,
       condition_revision=condition_revision+CASE WHEN level=$2 AND $7::text IS NULL THEN 0 ELSE 1 END
     WHERE id=$1`,
    [buildingId, target, armourAt(target) - armourAt(current),
      JSON.stringify(addBundles(before, toTonnes(work.price))), work.kind === 'build', at,
      work.kind === 'generic' ? GENERIC_MINE.recipe : null, work.id]);
  return b.key;
}

/** An order is about to read or move the store. When the worker is behind a
 * change of the works, they are brought up to date first. */
export async function followWorks(client: pg.PoolClient, bodyId: string, nowMs: number) {
  const { rowCount } = await client.query(
    `SELECT 1 FROM works WHERE body_id=$1 AND closed_at IS NULL AND (turn_at<$2 OR (kind='generic' AND turn_at=$2))
     UNION ALL SELECT 1 FROM bodies WHERE id=$1 AND (config->'school'->>'turnAtMs')::bigint < $3
     LIMIT 1`, [bodyId, new Date(nowMs), nowMs]);
  if (rowCount) await (await import('../sim/rebase.js')).recomputePlanetRates(client, bodyId, nowMs);
}

/** @spec docs/BACKLOG.md#O5-28. What a work under way adds to the account of its building. */
export async function workOf(client: pg.PoolClient, buildingId: string): Promise<PacedWork & { kind: SiteWork['kind'] } | null> {
  const { rows: [r] } = await client.query('SELECT * FROM works WHERE building_id=$1 AND closed_at IS NULL FOR UPDATE', [buildingId]);
  return r ? { id: r.id, kind: r.kind, price: r.price, prepaid: r.prepaid, totalMs: Number(r.total_ms),
    doneMs: Number(r.done_ms), step: r.progress_step ?? undefined, state: r.state, waitingFor: r.waiting_for } : null;
}

/** What the owner reads of a work. Amounts are tonnes. */
export interface WorkReading {
  id: string;
  kind: SiteWork['kind'];
  subject?: WorkSubject;
  steel?: Pick<PacedWork, 'price' | 'bill'>;
  state: SiteWork['state'];
  prepaid: boolean;
  workers?: number;
  requestedWorkers?: number;
  terms?: ConstructionTerms;
  level?: WorkLevel;
  totalMs: number;
  doneMs: number;
  limitMs?: number;
  /** Instant at which `doneMs` is true. While the work runs it grows with the clock. */
  asOf: string;
  price: ResourceBundle;
  taken: ResourceBundle;
  /** Taken in a game day while the work runs. */
  perDay: ResourceBundle;
  waitingFor: ResourceId[];
  /** While it waits: what the store needs of each lacking good to start. */
  toStart?: ResourceBundle;
  /** When the store reaches it at the present flows. Null when it never does. */
  startsAt?: string | null;
  /** Next stop at the present flows, with the goods that will be missing. */
  stop: { at: string; goods: ResourceId[] } | null;
  /** End at the present flows, stops included. Null when a good never comes. */
  endsAt: string | null;
  /** Credited if the work is given up now. */
  returns: ResourceBundle;
}
/** The end that the countdown shows, or null while the work stands still. It
 * comes from the reading itself, so a late worker never leaves a clock running
 * beside a stopped work. */
export const countdownEnd = (w: WorkReading): string | null =>
  w.state === 'running' ? new Date(Date.parse(w.asOf) + Math.round(w.totalMs - w.doneMs)).toISOString() : null;

// A partly furnished old habitat includes its prior, whole-tonne
// contributions in the receipt, never in the daily rate.
export function workReturn(w: SiteWork): ResourceBundle {
  // @spec docs/BACKLOG.md#O5-45. What is burned is lost; nothing was set aside.
  if (w.kind === 'burn') return {};
  const prior: ResourceBundle | undefined = w.order?.payload.prior;
  if (!prior) return abandonReturns(w);
  const taken = addBundles(toTonnes(usedGrams(w)), prior);
  return abandonReturns({ ...w, price: toGrams(taken), doneMs: w.totalMs });
}

export function worksReadings(served: ServedWorks, stocks: Goods, nowMs: number): Map<string, WorkReading> {
  if (!served.works.length) return new Map();
  const day = dayMs();
  const ahead = outlook(workQueue(served.works, served.school), {
    stock: stocks, base: served.base, kept: served.kept, study: served.school?.study,
  }, day);
  return new Map(served.works.map(w => [w.buildingId, workReading(w, nowMs, ahead.get(w.id)!)]));
}

export function workReading(w: SiteWork, nowMs: number, { endMs, startMs, stop }: WorkOutlook): WorkReading {
  const sharePaid = w.kind === 'gate' && w.order?.payload.shared && workDone(w);
  const awaiting = sharePaid || (w.kind === 'habitat' && w.state === 'waiting' && workDone(w));
  return {
    id: w.id, kind: w.kind, subject: orderSubject(w), state: sharePaid ? 'waiting' : w.state, prepaid: !!w.prepaid,
    ...(w.kind === 'port' && { steel: { price: w.price, bill: w.bill } }),
    ...workClock(w), ...(w.limitMs !== undefined && { limitMs: w.limitMs }),
    ...(w.signed && { workers: w.workers, requestedWorkers: w.requestedWorkers, terms: w.terms, level: w.signed.level }),
    asOf: new Date(nowMs).toISOString(), price: w.kind === 'port' ? toTonnes(usedGrams(w, w.totalMs))
      : addBundles(toTonnes(w.price), w.order?.payload.prior ?? {}),
    taken: addBundles(toTonnes(w.prepaid ? w.price : usedGrams(w)), w.order?.payload.prior ?? {}),
    perDay: w.prepaid ? {} : workPerDay(w, dayMs()), waitingFor: w.waitingFor,
    ...(w.state === 'waiting' && w.toStart && { toStart: w.toStart,
      startsAt: startMs == null ? null : new Date(nowMs + startMs).toISOString() }),
    stop: stop && { at: new Date(nowMs + stop.atMs).toISOString(), goods: stop.goods },
    endsAt: awaiting || endMs === null ? null : new Date(nowMs + endMs).toISOString(),
    returns: workReturn(w),
  };
}
