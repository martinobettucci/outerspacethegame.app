/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14/25 | docs/DAT.md §14.84, §14.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 | docs/GAME_BOOK.md §6, §12 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/FLIGHT.md §5 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import { currentClock, gameNow, wallAt } from '../sim/devClock.js';
import { randomUUID } from 'node:crypto';
import { stopDelayMs } from '../sim/lineCourse.js';
import { chartStops, lineHoverFuel, lineMeetings, lineReserves, LINE_STOP_DAYS } from '@atg/shared';
import { visibleBodies } from './world.js';
import type pg from 'pg';
import { foundingWorld, loadFoundingSupplies, lowAtHome, passengersOf } from './foundingSupplies.js';
import {
  combatDistance,
  samePosition,
  slowestPaces,
  type TripPace,
  withinFlightReview,
  FLEET_REVIEW_MS,
  crewOutlook,
  emptyWatch,
  totalFuelUnits,
  takenLines,
  type Vec2,
  type DeparturePlan,
  type DepartureCheck,
  type FlightDestination,
  type ExpeditionDraft,
  type CompanyHull,
  type CommandFleet,
  type Residents,
} from '@atg/shared';
import { config } from '../config.js';
import { stoppedHere } from '../custody/worldAccess.js';
import { flights, notices } from '../messages/catalogue.js';
import { crossingTime, evalLazy, gameDaysToRealMs } from '../sim/lazy.js';
import {
  evaluatedSlots,
  evalShipFuel,
  evalShipSurvival,
  readCrews,
  shipRation,
  survivalDeadline,
  type ShipRow,
} from '../sim/shipDrain.js';
import { formation } from '../sim/convoy.js';
import { fighters, hullPoint, hullRows, readyForOrder } from './combatHulls.js';
import { roundMs } from './combatOrders.js';
import { combatMs, combatTransaction } from './combatRules.js';
import { formationMembers, lockGroup } from './formations.js';
import { CommandError } from './planets.js';
import { dispatchFlight, effectiveDrive, knownStars, scheduleTrip, type WingDeparture } from './ships.js';
import { companyHulls, carriesCompany, describeCompany } from './orbitCompany.js';
import { lockGround } from './hullLocks.js';
import { lockDiplomaticGround } from './diplomaticGround.js';
import { battleHulls, pursuitHulls, type LockedStrike } from './strikeGround.js';
import { fleetObjective, type RallyPoint } from './fleetObjective.js';

type Berth = { resource: string; floor: number };
interface PoolShare {
  available: number;
  committed: number;
}
type Run = {
  personal: boolean;
  hover: number;
  id: string;
  speed: number;
  paces: TripPace[];
  fuelType: string;
  consumed: number;
  tank: number;
  available: number;
  need: number;
  crew: number;
  days: number | null;
  name: string;
  shared?: PoolShare;
  hold?: Berth;
};
type LockedRally = RallyPoint & { strike?: LockedStrike };

export interface FlightReview {
  draft: ExpeditionDraft;
  fleet: CommandFleet;
  plan: DeparturePlan;
  rally: LockedRally;
  destination: FlightDestination;
  runs: Run[];
  reserve: number;
  scale: number;
  when: number;
  armed: string[];
  /** The world that stocks the voyage and the hulls that leave it. */
  pantry: { world: string; ships: pg.QueryResultRow[] } | null;
}

export async function lockedWing(
  c: pg.PoolClient,
  player: string,
  draft: ExpeditionDraft,
  now: number,
  approved?: Vec2,
) {
  const fleet = await formationMembers(c, player, draft.wing);
  // An approved flight may open fire at once: the other side is taken with the wing.
  const rally = await lockWing(c, player, fleet.members, draft.goal, now, approved, !!approved);
  const ships = await hullRows(c, 's.id=ANY($1::uuid[]) AND s.owner_id=$2', [fleet.members, player], true);
  if (ships.length !== fleet.members.length) throw new CommandError('not_found', notices.fleetMissing);
  if ('group' in draft.wing) await lockGroup(c, player, draft.wing.group);
  else await formationMembers(c, player, draft.wing);
  return { fleet, rally, ships };
}

/** The hulls of the wing with what leaves beside them, the worlds they leave and
 * reach, and the hulls they may fire on. The aim is read, taken, then read again. */
export async function lockWing(
  c: pg.PoolClient, player: string, ids: string[], goal: ExpeditionDraft['goal'], now: number, approved?: Vec2, fire = false,
): Promise<LockedRally> {
  const rally = await fleetObjective(c, player, goal, now, approved);
  const targetId = rally.target;
  let screen: string[] = [];
  const ground = {
    worlds: [rally.orbit], port: true, fleet: fire && (!!rally.fight || !!targetId),
    hulls: async () => {
      const company = await companyHulls(c, player, ids);
      if (targetId) company.push(targetId);
      if (fire && rally.fight) company.push(...await battleHulls(c, rally.fight.id));
      if (fire && targetId) {
        const pursuit = await pursuitHulls(c, player, ids, targetId, now);
        screen = pursuit.screen;
        company.push(...pursuit.hulls);
      }
      return company;
    },
  };
  if (fire && targetId) {
    const held = await lockDiplomaticGround(c, { actor: player, targetId }, ground);
    const latest = await fleetObjective(c, player, goal, now, approved, true);
    if (latest.target !== targetId) throw new CommandError('not_available', notices.fleetCheck);
    return { ...latest, strike: { screen, ground: held } };
  }
  await lockGround(c, ground);
  return targetId ? fleetObjective(c, player, goal, now, approved, true) : rally;
}

async function support(
  c: pg.PoolClient,
  owner: string,
  body: string,
  fuel: string,
  when: number,
): Promise<PoolShare> {
  if (await stoppedHere(c, body)) return { available: 0, committed: 0 };
  const {
    rows: [stock],
  } = await c.query(
    `SELECT s.amount_t,s.rate_t_per_day,s.as_of FROM planet_stock s
  JOIN bodies b ON s.body_id=b.id WHERE b.id=$1 AND b.owner_id=$2 AND s.resource=$3 FOR UPDATE OF s`,
    [body, owner, 'fuel_' + fuel],
  );
  const available = stock
    ? evalLazy(
        {
          amount: Number(stock.amount_t),
          ratePerDay: Number(stock.rate_t_per_day),
          asOfMs: combatMs(stock.as_of),
        },
        when,
        config.TIME_SCALE,
        { min: 0 },
      )
    : 0;
  return { available, committed: 0 };
}

export async function assessFlight(
  c: pg.PoolClient,
  player: string,
  draft: ExpeditionDraft,
  when: number,
  { fleet, rally, ships }: Awaited<ReturnType<typeof lockedWing>>,
  continuing = false,
  approved?: DeparturePlan,
): Promise<FlightReview> {
  const scale = config.TIME_SCALE;
  if (!ships.length) throw new CommandError('not_found', notices.fleetMissing);
  const from = hullPoint(ships[0]!, when),
    to = rally.point;
  const aim = draft.goal;
  const reserve = aim.kind === 'vengeance' ? aim.reserve : 0;
  const { rows: busy } = await c.query(
    `SELECT ship_id FROM ship_programmes WHERE ship_id=ANY($1::uuid[])
   UNION ALL SELECT ship_id FROM fleet_passages WHERE ship_id=ANY($1::uuid[]) AND NOT released`,
    [ships.map((s) => s.id)],
  );
  for (const h of ships) {
    if (
      h.owner_id !== player ||
      h.line_course?.held ||
      h.follow_ship_id ||
      h.engagement_id ||
      h.operation_id ||
      h.anchored ||
      h.harvesting_star_id ||
      h.claiming_target_id ||
      h.installing_item ||
      h.morphing_shield ||
      !['docked', 'idle', 'hovering'].includes(h.status) ||
      busy.some((b) => b.ship_id === h.id)
    )
      throw new CommandError('not_available', notices.fleetBusy(h.name));
    if (!samePosition(from, hullPoint(h, when)))
      throw new CommandError('not_available', notices.fleetApart(h.name));
  }
  const combat = aim.kind === 'vengeance' || aim.kind === 'relief';
  const crew = await fighters(c, ships, when);
  const armed = crew.filter((f) => f.row.hull_category === 'combat').map((a) => a.id);
  if (combat && !armed.length) throw new CommandError('not_available', notices.reliefWeapon);
  const separation = combatDistance(from, to);
  const instant =
    combat &&
    crew
      .filter((f) => armed.includes(f.id))
      .every(
        (f) =>
          readyForOrder(f) &&
          (rally.orbit
            ? f.row.status === 'hovering' && f.row.hover_body_id === rally.orbit
            : separation <= f.stats.rangePc + 1e-8),
      );
  const distance = instant ? 0 : separation;
  const destination: FlightDestination = rally.orbit
    ? { bodyId: rally.orbit, from, to }
    : { x: to.x, y: to.y, from };
  /** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.84 */
  const choice = { keepBehind: new Set(draft.keepBehind ?? []), ordered: new Set(ships.map((s) => s.id)) };
  const company: CompanyHull[] = [];
  if (!instant) {
    const planetBound = !!rally.orbit &&
      !!(await c.query("SELECT 1 FROM bodies WHERE id=$1 AND body_type='planet'", [rally.orbit])).rowCount;
    for (const host of ships.filter(carriesCompany))
      for (const hull of await describeCompany(c, host, when, scale, { planetBound, ordered: choice.ordered }))
        if (!company.some((known) => known.id === hull.id)) company.push(hull);
  }
  // A personal vessel in the roster makes the direct passage. The wing
  // must still muster only once, when the other hulls have arrived.
  const subjectToStops = !instant && ships.some(s => s.hull_category !== 'personal');
  const stops = subjectToStops ? chartStops(from, to, await visibleBodies(c, player, { atMs: when })) : [];
  const stopMs = gameDaysToRealMs(stops.length * LINE_STOP_DAYS, scale);
  const stock = new Map<string, PoolShare>();
  const runs: Run[] = [];
  const watches = await readCrews(c, ships.map((h) => h.id));
  for (const h of ships) {
    const { stats } = await effectiveDrive(c, h, from, when, scale);
    const { type } = evalShipFuel(h, when);
    const slots = evaluatedSlots(h, when);
    const available = h.engine_type ? Number(slots[type] ?? 0) : totalFuelUnits(slots);
    const consumed = distance * stats.burnPerPc;
    const hover = lineHoverFuel({ hullCategory: h.hull_category, hullSize: h.hull_size,
      probeLevel: h.probe_level, accessories: h.accessories });
    const need = stats.burnPerPc > 0 ? Math.max(0, consumed + hover * stops.length * LINE_STOP_DAYS + reserve - available) : 0;
    const ration = shipRation({ ...h, status: 'transit' }, watches.get(h.id) ?? emptyWatch(), when);
    const days = ration && crewOutlook(evalShipSurvival(h, when), ration).lossDays;
    const check: Run = {
      personal: h.hull_category === 'personal',
      hover,
      id: h.id,
      name: h.name,
      speed: stats.speed,
      paces: stats.paces,
      crew: h.crew,
      fuelType: type,
      consumed,
      tank: stats.tank,
      available,
      need,
      days,
    };
    if (!instant && !continuing && h.docked_body_id && stats.burnPerPc > 0 && available < stats.tank) {
      const key = h.docked_body_id + '/' + type;
      if (!stock.has(key)) stock.set(key, await support(c, player, h.docked_body_id, type, when));
      check.shared = stock.get(key)!;
      check.shared.committed += need;
    }
    runs.push(check);
  }
  // The expeditions of one wing share the stock of the world they leave.
  /** @spec docs/BACKLOG.md#O6-49 | docs/DAT.md §14.88, §14.98 */
  const world = instant || continuing ? null : await foundingWorld(c, player, ships, destination);
  const stocked = ships.filter((h) => (h.docked_body_id ?? h.hover_body_id) === world);
  // The escorts of a Crusader leave with it: the same debit founds their colonies.
  /** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
  if (world) for (const host of [...stocked].filter(carriesCompany))
    stocked.push(...(await formation(c, host as ShipRow)).filter((e) => !choice.keepBehind.has(e.id)));
  const pantry = world ? { world, ships: stocked } : null;
  const parts = pantry && await loadFoundingSupplies(c, pantry.world, pantry.ships, when, 'check');
  const taken = new Map(stocked.filter((h) => parts?.has(h.id))
    .map((h) => [h.id, takenLines(parts!.get(h.id)!, passengersOf(h))]));
  for (const hull of company) if (taken.has(hull.id)) hull.foundingSupplies = taken.get(hull.id)!;
  const paces = slowestPaces(runs.map((r) => r.paces));
  const speed = paces[0]!.speed;
  const delay = stopDelayMs(distance, lineMeetings(from, to, stops).map(m => m.share), paces, gameDaysToRealMs(1, scale));
  const arrivals = instant
    ? when
    : scheduleTrip(distance, paces, when, scale).arrivesAt.getTime() + delay;
  const caps = approved && new Map(approved.charges.map((r) => [r.id, r.loaded]));
  const charges = [];
  for (const r of runs) {
    // Reserve every later hull's minimum before this one takes surplus.
    const bank = r.shared;
    let loaded = 0;
    if (bank) {
      bank.committed = Math.max(0, bank.committed - r.need);
      r.hold = { resource: 'fuel_' + r.fuelType, floor: bank.committed };
      loaded = Math.min(
        caps?.get(r.id) ?? Infinity,
        r.tank - r.available,
        Math.max(0, bank.available - bank.committed),
      );
      bank.available -= loaded;
    }
    if (loaded + 1e-9 < r.need)
      throw new CommandError('insufficient_resources', notices.fleetFuel(r.name));
    if (!instant && r.days !== null && gameDaysToRealMs(r.days, scale) <= arrivals - when)
      throw new CommandError('insufficient_resources', notices.fleetRations(r.name));
    if (!instant) {
      try {
        await dispatchFlight(c, player, r.id, destination, when, scale, 'console', r.hold, {
          paces,
          shortApproach: combat,
          checkOnly: true,
          reserve,
          company: choice,
        });
      } catch (error) {
        if (!(error instanceof CommandError)) throw error;
        throw new CommandError(error.code, flights.fleetMember(r.name, error.refusal));
      }
    }
    const { id, name, crew, days, fuelType, consumed } = r;
    const lineReserve = lineReserves((arrivals - when - stopMs) / gameDaysToRealMs(1, scale), stops.length, r.hover);
    charges.push({
      ...(!instant && !r.personal && { lineReserve }),
      id,
      name,
      speed: r.speed,
      crew,
      days,
      fuelType,
      consumed,
      loaded,
      remaining: r.available + loaded - consumed - lineReserve.hover,
      ...(taken.has(id) && { foundingSupplies: taken.get(id)! }),
    });
  }
  const home = await homeReading(c, player, world ?? ships[0]?.docked_body_id,
    stocked.filter((h) => taken.has(h.id)).map(passengersOf), charges, when);
  const fight = rally.fight;
  const skip = fight ? Math.max(0, 1 + Math.floor((arrivals - fight.nextAt) / roundMs())) : 0;
  const plan: DeparturePlan = {
    label: rally.title,
    ...(subjectToStops && { stops, stopMs }),
    from,
    to,
    distance,
    speed,
    ...(!instant && paces.length > 1 && { paces }),
    instant,
    charges,
    ...(company.length && { company }),
    ...(home && { home }),
    arrivals,
    delayMs: arrivals - when,
    signature: '',
    ...(currentClock() ? { reviewedAt: when } : {}),
    expiresAt: wallAt(when) + FLEET_REVIEW_MS,
    ...(fight && {
      intervalMs: roundMs(),
      firstRound: fight.round + 1 + skip,
      firstShot: fight.nextAt + skip * roundMs(),
      camp: fight.side,
    }),
  };
  return { draft, fleet, plan, rally, destination, runs, reserve, scale, when, armed, pantry };
}

/** The reserves this wing leaves too low on the captain's world, if any.
 * @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.88 */
async function homeReading(
  c: pg.PoolClient, player: string, world: string | null | undefined, expeditions: readonly Residents[],
  charges: readonly Pick<DepartureCheck, 'fuelType' | 'loaded'>[], when: number,
): Promise<DeparturePlan['home']> {
  const fuel: Record<string, number> = {};
  for (const { fuelType, loaded } of charges) if (loaded > 0) fuel[fuelType] = (fuel[fuelType] ?? 0) + loaded;
  if (!world || (!expeditions.length && !Object.keys(fuel).length)) return undefined;
  const { rows: [body] } = await c.query('SELECT name FROM bodies WHERE id=$1 AND owner_id=$2', [world, player]);
  const low = body ? await lowAtHome(c, world, { expeditions, fuel }, when) : [];
  return low.length ? { id: world, name: body.name, low } : undefined;
}

export async function reviewFlight(
  pool: pg.Pool,
  player: string,
  draft: ExpeditionDraft,
  when = gameNow(),
) {
  return combatTransaction(pool, async (c) => {
    const locked = await lockedWing(c, player, draft, when);
    const { plan } = await assessFlight(c, player, draft, when, locked);
    const {
      rows: [record],
    } = await c.query(
      `INSERT INTO fleet_reviews(owner_id,draft,comparison,approved_at,expires_at)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner_id) DO UPDATE SET token=excluded.token,
      draft=excluded.draft,comparison=excluded.comparison,approved_at=excluded.approved_at,expires_at=excluded.expires_at RETURNING token`,
      [player, JSON.stringify(draft), JSON.stringify(plan), new Date(wallAt(when)), new Date(plan.expiresAt)],
    );
    return { ...plan, signature: String(record.token) };
  });
}

export async function releaseReview(
  c: pg.PoolClient,
  player: string,
  draft: ExpeditionDraft,
  stamp: string,
  when: number,
) {
  const {
    rows: [saved],
  } = await c.query(
    `SELECT comparison FROM fleet_reviews WHERE owner_id=$1 AND token=$2
  AND draft=$3::jsonb AND approved_at<=$4 AND expires_at>$4`,
    [player, stamp, JSON.stringify(draft), new Date(wallAt(when))],
  );
  const refuse = () => new CommandError('not_available', notices.fleetCheck);
  if (!saved) throw refuse();
  const old = saved.comparison as DeparturePlan;
  // Match reviewFlight's lock order. A competing replacement can win
  // before this point, so consume only the exact original token.
  const locked = await lockedWing(c, player, draft, when, old.to);
  const run = await assessFlight(c, player, draft, when, locked, false, old);
  const consumed = await c.query(
    `DELETE FROM fleet_reviews WHERE owner_id=$1 AND token=$2
      AND draft=$3::jsonb AND approved_at<=$4 AND expires_at>$4`,
    [player, stamp, JSON.stringify(draft), new Date(wallAt(when))],
  );
  if (consumed.rowCount !== 1) throw refuse();
  if (!withinFlightReview(run.plan, old)) throw refuse();
  return run;
}

/** Write ordinary ship events in the same transaction. An escort or
 * cargo hull never gets free fuel or an extra pilot from a squadron. */
export async function commitFlights(c: pg.PoolClient, player: string, id: string, run: FlightReview) {
  const { plan, draft, when, destination, reserve, scale } = run;
  const limit = new Map(plan.charges.map((p) => [p.id, p.loaded]));
  /** @spec docs/BACKLOG.md#O1-64 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.80 */
  const stars = await knownStars(c, player);
  // One debit for the whole wing, shared as the check named it. Each departure
  // below then finds the supplies already aboard.
  /** @spec docs/BACKLOG.md#O6-49 | docs/DAT.md §14.88, §14.98 */
  if (run.pantry) await loadFoundingSupplies(c, run.pantry.world, run.pantry.ships, when, 'take');
  const wave = randomUUID();
  const lookout = run.runs.find(r => !r.personal);
  for (const r of run.runs) {
    const wing: WingDeparture = {
      line: { wave, first: r === lookout, known: plan.stops ?? [] },
      paces: plan.paces ?? [{ speed: plan.speed, days: null }],
      shortApproach: draft.goal.kind === 'relief' || draft.goal.kind === 'vengeance',
      reserve,
      checkOnly: false,
      maxLoad: limit.get(r.id) ?? 0,
      stars,
      company: { keepBehind: new Set(draft.keepBehind ?? []), ordered: new Set(run.runs.map((w) => w.id)) },
    };
    const passage = await dispatchFlight(
      c,
      player,
      r.id,
      destination,
      when,
      scale,
      'console',
      r.hold,
      wing,
    );
    if (
      !wing.eventId ||
      passage.arrivesAt.getTime() !== (r.personal ? scheduleTrip(plan.distance, wing.paces, when, scale).arrivesAt.getTime() : plan.arrivals) ||
      Math.abs(passage.fuelBurned - r.consumed) > 1e-8 ||
      (wing.take ?? 0) > (wing.maxLoad ?? 0) + 1e-8
    )
      throw new CommandError('not_available', notices.fleetCheck);
    const {
      rows: [moving],
    } = await c.query('SELECT * FROM ships WHERE id=$1', [r.id]);
    const exhausted = survivalDeadline(moving);
    if (exhausted && exhausted <= passage.arrivesAt)
      throw new CommandError('insufficient_resources', notices.fleetRations(r.name));
    await c.query(
      `INSERT INTO fleet_passages(expedition_id,ship_id,arrival_event) VALUES($1,$2,$3)
    ON CONFLICT(expedition_id,ship_id) DO UPDATE SET arrival_event=excluded.arrival_event,arrived=false,released=false`,
      [id, r.id, wing.eventId],
    );
  }
}
