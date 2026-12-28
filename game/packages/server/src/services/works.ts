/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_GUIDE.md §6.0 | docs/SCHEMA.md §139 | docs/DAT.md §14.143 */
/**
 * The works of a world on their rows: read, brought to an instant, served from
 * what the world leaves, written back. The rule itself is `@atg/shared`
 * (`pacedWorks.ts`). Only the computation of the rates of a world calls the
 * second half, on a world that it holds.
 */
import {
  armourAt, GENERIC_MINE, abandonReturns, advanceWorks, begunGram, GAME_DAY_SECONDS, outlook, resolveCost, serveWorks, term, toGrams,
  toTonnes, usedGrams, workClock, workDone, workPerDay, changePace, constructionPace, constructionTerms,
  PREFABRICATION, type ConstructionTerms, type WorkLevel,
  type Climate, type CostBundle, type PacedWork, type ResourceBundle, type ResourceFlow, type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from '../sim/events.js';
import { evalLazy, type LazyQuantity } from '../sim/lazy.js';
import { addBundles, paidSoFar, readInvestedPaid } from './demolitionAccount.js';
import { reportCombat } from './combatReports.js';

type Goods = Partial<Record<ResourceId, number>>;
export interface SignedPace extends Pick<ConstructionTerms, 'industry' | 'engineer' | 'agreed'> {
  level: WorkLevel;
  dayMs: number;
}

export interface SiteWork extends PacedWork {
  /** Absent on a mine conversion. */
  signed?: SignedPace;
  learned?: string[];
  terms?: ConstructionTerms;
  workers?: number;
  requestedWorkers?: number;
  buildingId: string;
  kind: 'build' | 'level' | 'generic';
  /** Calculated from the actual turns when a late reading crosses delivery. */
  paidAtMs?: number;
  asOfMs: number;
  /** Next change foreseen when the row was written. */
  turnAtMs: number | null;
  /** State on the row, before this reading. */
  wasRunning: boolean;
  startedAtMs: number;
  toldAtMs: number | null;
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
       FROM works w JOIN buildings b ON b.id=w.building_id
      WHERE w.body_id=$1 AND w.closed_at IS NULL ORDER BY w.started_at, w.seq${forUpdate ? ' FOR UPDATE OF w' : ''}`,
    [bodyId, PREFABRICATION]);
  return rows.map((r): SiteWork => ({
    ...(r.kind !== 'generic' && {
      workers: r.workers ?? 0, requestedWorkers: r.requested_workers ?? 0, learned: r.learned ?? [],
      signed: r.terms ?? priorTerms(r.target ?? 1, Number(r.total_ms)),
    }),
    ...(r.progress_step && { step: r.progress_step }),
    id: r.id, buildingId: r.building_id, kind: r.kind, price: r.price, prepaid: r.prepaid,
    totalMs: Number(r.total_ms), doneMs: Number(r.done_ms), state: r.state, waitingFor: r.waiting_for,
    asOfMs: ms(r.as_of)!, turnAtMs: ms(r.turn_at), wasRunning: r.state === 'running',
    startedAtMs: ms(r.started_at)!, toldAtMs: ms(r.told_at), endsAtMs: ms(r.completes_at),
  }));
}

/** Older sites know their original quote but not its separate terms. */
function priorTerms(level: WorkLevel, totalMs: number): SignedPace {
  const day = dayMs();
  const standard = constructionPace(level, { industry: 1, engineer: 0, trade: 0, rank: 0 }, 0, day);
  return { level, dayMs: day, industry: totalMs / standard.totalMs, engineer: 0, agreed: true };
}

/** Called *after* settling the old lines. Buildings have first claim. Waiting
 * sites keep their workers. If there are fewer adults now, the oldest crews
 * keep their places first. Only the player's order can increase a crew. */
export function paceSites(
  works: readonly SiteWork[], local: { available: number; engineers: number; adults: number },
): SiteWork[] {
  let left = local.available;
  return works.map((w): SiteWork => {
    const signed = w.signed;
    if (!signed || w.kind === 'generic') return w;
    const released = workDone(w) || w.state === 'suspended';
    const workers = released ? 0 : Math.min(w.workers ?? 0, left);
    left -= workers;
    const { level, industry, engineer, agreed } = signed;
    const terms = constructionTerms(industry, engineer, local.engineers, local.adults, w.learned ?? []);
    if (agreed) terms.agreed = true;
    const current = { ...w, workers, terms };
    if (released) return { ...current, requestedWorkers: 0 };
    return changePace(current, constructionPace(level, terms, workers, signed.dayMs).totalMs);
  });
}

/** Brings the works to an instant. `stocks` holds the store at that instant as
 * its lines read it; the goods of the works are corrected in place. */
export function bringWorks(
  works: readonly SiteWork[], lines: Partial<Record<ResourceId, LazyQuantity>>, stocks: Goods, kept: Goods, nowMs: number,
): SiteWork[] {
  if (!works.length) return [];
  const day = dayMs();
  const goods = new Set(works.flatMap((w) => Object.keys(w.price) as ResourceId[]));
  const turn = Math.min(...works.map((w) => w.turnAtMs ?? Infinity));
  const until = Math.min(nowMs, turn);
  const begun = (list: readonly SiteWork[], r: ResourceId) => list.reduce((sum, w) => sum + begunGram(w, r), 0);
  // Until the next change foreseen the lines already hold the takes: only the
  // fraction of a gram that is begun has to be moved.
  const linear = works.map((w): SiteWork => w.state !== 'running' ? w
    : { ...w, doneMs: Math.min(w.totalMs, w.doneMs + Math.max(0, Math.round(until - w.asOfMs))),
      ...(w.kind === 'generic' && w.asOfMs + w.totalMs - w.doneMs <= until &&
        { paidAtMs: w.asOfMs + w.totalMs - w.doneMs }) });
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
  for (const r of goods) base[r] = lines[r]?.ratePerDay ?? 0;
  // A fully paid work can still await its event. Its flow already ended.
  for (const w of works) if (w.state === 'running' && !w.prepaid && !workDone(w))
    for (const [r, t] of Object.entries(workPerDay(w, day)) as [ResourceId, number][]) base[r]! += t;
  const next = advanceWorks(linear, { stock, base, kept }, Math.round(nowMs - until), day);
  for (const r of goods) stocks[r] = next.stock[r] ?? 0;
  return next.works.map((w, i) => {
    const prior = linear[i]!;
    const end = prior.kind === 'generic' && next.turns.find(t => t.id === w.id && t.turn === 'finished');
    return { ...prior, ...w, asOfMs: nowMs, ...(end && { paidAtMs: until + end.atMs }) };
  });
}

export interface ServedWorks { works: SiteWork[]; kept: Goods; base: Goods; nextMs: number | null }

/** Serves the works with what the world leaves, and adds their takes to its
 * rates and to its ledger. `open` is false while nobody runs the world. */
export function serveSites(
  works: readonly SiteWork[], stocks: Goods, kept: Goods,
  rates: { stockRates: Goods; flows: ResourceFlow[] }, open: boolean,
): ServedWorks {
  const base = { ...rates.stockRates };
  if (!open) return {
    works: works.map((w) => w.state === 'suspended' ? w : { ...w, state: 'held', waitingFor: [] }),
    kept, base, nextMs: null,
  };
  const day = dayMs();
  const awake = works.map((w): SiteWork => (w.state === 'held' ? { ...w, state: 'waiting' } : w));
  const served = serveWorks(awake, { stock: stocks, base, kept }, day);
  Object.assign(rates.stockRates, served.rates);
  const next = served.works.map((w, i) => ({ ...awake[i]!, ...w }));
  for (const w of next) {
    if (w.state !== 'running' || w.prepaid || workDone(w)) continue;
    for (const [resource, tPerDay] of Object.entries(workPerDay(w, day)) as [ResourceId, number][])
      rates.flows.push({ resource, made: false, tPerDay, source: { kind: 'works', id: w.buildingId } });
  }
  return { works: next, kept, base, nextMs: served.nextMs };
}

/** Writes the works back. Moves the end of each building whose end changed. */
export async function writeWorks(
  client: pg.PoolClient, world: { bodyId: string; ownerId: string | null; sealed: boolean }, served: ServedWorks, nowMs: number,
) {
  const turnAt = served.nextMs === null ? null : new Date(nowMs + served.nextMs);
  const stopped: SiteWork[] = [];
  for (const w of served.works) {
    // One alert a game day for the same work: a store that is fed slowly stops
    // it again at each empty hour.
    const tell = w.wasRunning && w.state === 'waiting' && (w.toldAtMs === null || nowMs - w.toldAtMs >= dayMs());
    if (tell) stopped.push(w);
    await client.query(
      `UPDATE works SET done_ms=$2, as_of=$3, state=$4, waiting_for=$5, turn_at=$6, told_at=coalesce($7,told_at),
         total_ms=$8, progress_step=$9, terms=$10, workers=$11, requested_workers=$12 WHERE id=$1`,
      [w.id, w.doneMs, new Date(w.asOfMs), w.state, w.waitingFor, w.state === 'suspended' ? null : turnAt,
        tell ? new Date(nowMs) : null, w.totalMs, w.step ? JSON.stringify(w.step) : null, w.signed ?? null,
        w.workers ?? 0, w.requestedWorkers ?? 0]);
    // A paid conversion is delivered by this same rebase. No new end
    // should be scheduled for a building that is already producing.
    if (world.sealed || w.paidAtMs !== undefined) continue;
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
  client: pg.PoolClient, world: { bodyId: string; ownerId: string | null }, stopped: readonly SiteWork[], nowMs: number,
) {
  const { rows } = await client.query(
    `SELECT b.id, b.key, w.name FROM buildings b JOIN bodies w ON w.id=b.body_id WHERE b.id=ANY($1::uuid[])`,
    [stopped.map((w) => w.buildingId)]);
  for (const work of stopped) {
    const site = rows.find((r) => r.id === work.buildingId);
    if (!site) continue;
    await reportCombat(client, [world.ownerId], {
      incident: work.id, when: nowMs, kind: 'world', title: `${site.name} · works stopped`,
      detail: `${capital(term('en', site.key))} waits for ${work.waitingFor.map((r) => term('en', r)).join(', ')}.`,
    });
  }
}

/** Opens a work. The rates of the world must be computed next: they decide
 * whether it can start, and when it ends. */
export async function startWork(client: pg.PoolClient, work: {
  bodyId: string; buildingId: string; kind: SiteWork['kind']; climate: Climate; cost: CostBundle; totalMs: number; nowMs: number;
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
       config=(coalesce(config,'{}'::jsonb)-'upgradeTo'-'worksMs'-'genericMine')||jsonb_build_object(
         'investedPaid',$4::jsonb, 'completedWorks',coalesce(config->'completedWorks','[]'::jsonb)||to_jsonb($8::text)),
       staffed_at=CASE WHEN $5 THEN $6 ELSE staffed_at END,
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
    `SELECT 1 FROM works WHERE body_id=$1 AND closed_at IS NULL AND (turn_at<$2 OR (kind='generic' AND turn_at=$2)) LIMIT 1`, [bodyId, new Date(nowMs)]);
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
  state: SiteWork['state'];
  prepaid: boolean;
  workers?: number;
  requestedWorkers?: number;
  terms?: ConstructionTerms;
  level?: WorkLevel;
  totalMs: number;
  doneMs: number;
  /** Instant at which `doneMs` is true. While the work runs it grows with the clock. */
  asOf: string;
  price: ResourceBundle;
  taken: ResourceBundle;
  /** Taken in a game day while the work runs. */
  perDay: ResourceBundle;
  waitingFor: ResourceId[];
  /** Next stop at the present flows, with the goods that will be missing. */
  stop: { at: string; goods: ResourceId[] } | null;
  /** End at the present flows, stops included. Null when a good never comes. */
  endsAt: string | null;
  /** Credited if the work is given up now. */
  returns: ResourceBundle;
}
const hundredths = (b: ResourceBundle): ResourceBundle =>
  Object.fromEntries(Object.entries(b).map(([r, t]) => [r, Math.round(t! * 100) / 100]));

/** The end that the countdown shows, or null while the work stands still. It
 * comes from the reading itself, so a late worker never leaves a clock running
 * beside a stopped work. */
export const countdownEnd = (w: WorkReading): string | null =>
  w.state === 'running' ? new Date(Date.parse(w.asOf) + Math.round(w.totalMs - w.doneMs)).toISOString() : null;

export function worksReadings(served: ServedWorks, stocks: Goods, nowMs: number): Map<string, WorkReading> {
  if (!served.works.length) return new Map();
  const day = dayMs();
  const ahead = outlook(served.works, { stock: stocks, base: served.base, kept: served.kept }, day);
  return new Map(served.works.map((w): [string, WorkReading] => {
    const { endMs, stop } = ahead.get(w.id)!;
    return [w.buildingId, {
      id: w.id, kind: w.kind, state: w.state, prepaid: !!w.prepaid, ...workClock(w),
      ...(w.signed && { workers: w.workers, requestedWorkers: w.requestedWorkers, terms: w.terms, level: w.signed.level }),
      asOf: new Date(nowMs).toISOString(), price: hundredths(toTonnes(w.price)),
      taken: hundredths(toTonnes(w.prepaid ? w.price : usedGrams(w))),
      perDay: w.prepaid ? {} : workPerDay(w, day), waitingFor: w.waitingFor,
      stop: stop && { at: new Date(nowMs + stop.atMs).toISOString(), goods: stop.goods },
      endsAt: endMs === null ? null : new Date(nowMs + endMs).toISOString(),
      returns: abandonReturns(w),
    }];
  }));
}
