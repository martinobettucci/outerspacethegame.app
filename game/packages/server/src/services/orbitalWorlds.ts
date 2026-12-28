/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { gameNow } from '../sim/devClock.js';
import { splitTrades } from '@atg/shared';
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §4/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.104 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { notices, type Notice } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { transition } from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import type pg from 'pg';
import {
  afterDeparture, apportionPeoples, otherPeoples, type Residents,
  HABITAT,
  openingCrews,
  blankHabitat,
  fullyFunded,
  reviewedPayment,
  effectiveMask,
  habitatManifest,
  validDeployment,
  normalizeDemographicCounters,
  freeCorridor,
  discSeen,
  SeededStream,
  type Plot,
  type HabitatLaunch,
  type HabitatProject,
  type OrbitalDesk,
  type OrbitalCourse,
  type OrbitalContribution,
  type Pyramid,
  refusalDetail,
  sameCabin,
} from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { loadProductionSnapshot, recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { CommandError, loadOwnedPlanet, governingArchetypes, payCost } from './planets.js';
import { createWorkOrder, orderMaterials } from './workOrders.js';
import { chronicleColony, chronicleGate } from './chronicle.js';
import { recordMaker } from '../custody/makers.js';
import { assertOffSiege } from './combatRules.js';
import { serviceRateOf } from './serviceRates.js';
import { sightCircles, visibleBodies } from './world.js';

type Client = pg.PoolClient;
const denied = (reason: Notice) => new CommandError('not_available', reason);
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
export function orbitTransaction<T>(
  pool: pg.Pool,
  work: (c: Client) => Promise<T>,
  spatial = false,
) {
  return orderTransaction(pool, async (c) => {
    if (spatial) await lockOrbitalSpace(c);
    return work(c);
  }, worlds.pending);
}

export async function lockOrbitalSpace(c: Client) {
  await c.query('SELECT pg_advisory_xact_lock(7701, 7702)');
}
interface Obstacle {
  id: string;
  ownerId: string | null;
  /** Its present position is in the way. Otherwise only the rest of its course is. */
  standing: boolean;
}
async function obstacles(c: Client, a: Plot, b: Plot, except: string | null): Promise<Obstacle[]> {
  const { rows } = await c.query(
    `SELECT b.id,b.owner_id,b.x,b.y,t.to_x,t.to_y FROM bodies b LEFT JOIN orbital_courses t ON t.body_id=b.id
    WHERE b.id IS DISTINCT FROM $1::uuid
    AND b.x BETWEEN $2 AND $3 AND b.y BETWEEN $4 AND $5`,
    [
      except,
      Math.min(a.x, b.x) - HABITAT.maxTripPc - 1,
      Math.max(a.x, b.x) + HABITAT.maxTripPc + 1,
      Math.min(a.y, b.y) - HABITAT.maxTripPc - 1,
      Math.max(a.y, b.y) + HABITAT.maxTripPc + 1,
    ],
  );
  return rows.flatMap((row) => {
    const place = { x: row.x, y: row.y };
    const standing = !freeCorridor(a, b, place);
    if (!standing && (row.to_x == null || freeCorridor(a, b, place, { x: row.to_x, y: row.to_y }))) return [];
    return [{ id: row.id, ownerId: row.owner_id, standing }];
  });
}
/** True when nothing, known or not, passes within the clearance of this path. */
export async function pathClear(c: Client, a: Plot, b: Plot, except: string) {
  return !(await obstacles(c, a, b, except)).length;
}
/**
 * The answer to an order never says more than the chart of its captain does.
 * An obstacle on that chart is named as such. An unseen place, an unknown body
 * and the course of another captain share one single refusal.
 */
async function assertKnownClear(c: Client, player: string, a: Plot, b: Plot, except: string | null, seen: boolean) {
  const found = await obstacles(c, a, b, except);
  for (const { id, ownerId, standing } of found)
    if (ownerId === player || (standing && (await visibleBodies(c, player, { bodyId: id })).length))
      throw denied(notices.insufficientOrbitalClearanceSelectAnother);
  if (found.length || !seen) throw denied(notices.surveyPlaceFirst);
}
export const assertCourseClear = (c: Client, player: string, from: Plot, to: Plot, world: string) =>
  // The habitat's own sky holds its longest course and the margin (sightCover.test.ts).
  assertKnownClear(c, player, from, to, world, true);
async function assertPlaceKnown(c: Client, player: string, place: Plot) {
  const seen = discSeen(place, HABITAT.clearancePc, await sightCircles(c, player));
  await assertKnownClear(c, player, place, place, null, seen);
}
async function project(c: Client, world: string, lock = false): Promise<HabitatProject> {
  const {
    rows: [r],
  } = await c.query('SELECT * FROM orbital_projects WHERE body_id=$1' + (lock ? ' FOR UPDATE' : ''), [
    world,
  ]);
  if (!r) {
    const {
      rows: [current],
    } = await c.query("SELECT config->>'orbital_revision' AS revision FROM bodies WHERE id=$1", [world]);
    return { ...blankHabitat(), revision: Number(current?.revision ?? 0) };
  }
  return {
    id: r.id,
    prepaid: r.prepaid,
    revision: r.revision,
    paid: { steel: r.paid_steel, cells: r.paid_cells, crystal: r.paid_crystal, cores: r.paid_cores },
    total: { ...HABITAT.price },
    startedAt: r.started_at?.toISOString() ?? null,
    readyAt: r.ready_at?.toISOString() ?? null,
  };
}

export function asCourse(r: pg.QueryResultRow): OrbitalCourse {
  return {
    from: { x: r.from_x, y: r.from_y },
    x: r.to_x,
    y: r.to_y,
    cells: Number(r.cells),
    startedAt: r.started_at.toISOString(),
    dueAt: r.due_at.toISOString(),
    steps: r.step_count,
    done: r.done,
    interrupted: r.interrupted,
  };
}
export async function orbitalDesk(c: Client, s: ProductionSnapshot): Promise<OrbitalDesk> {
  const hull = await project(c, s.bodyId);
  const assembly = s.works.works.find(w => w.kind === 'habitat');
  if (assembly) {
    hull.assembling = true;
    hull.readyAt = assembly.state === 'running' && assembly.doneMs < assembly.totalMs
      ? new Date(assembly.asOfMs + assembly.totalMs - assembly.doneMs).toISOString() : null;
  }
  const {
    rows: [r],
  } = await c.query('SELECT * FROM orbital_courses WHERE body_id=$1', [s.bodyId]);
  const {
    rows: [note],
  } = await c.query(
    `SELECT config->'orbital_stop'->>'at' AS at FROM bodies
      WHERE id=$1 AND config->'orbital_stop'->>'owner'=owner_id::text`,
    [s.bodyId],
  );
  const { residents, peoples, supplies, refusal } = habitatManifest(s.pyramid, s.stocks, s.climate, s.residents);
  return { hull, course: r ? asCourse(r) : null, stoppedAt: note?.at ?? null, cabins: {
    residents, peoples, supplies, issue: refusal?.en ?? null, detail: refusal && refusalDetail(refusal),
  } };
}
async function yard(c: Client, player: string, world: string, building: string) {
  const planet = await loadOwnedPlanet(c, player, world);
  if (!(planet.population > 0)) throw denied(notices.noWorkersReportYard);
  await assertOffSiege(c, world);
  const {
    rows: [facility],
  } = await c.query(
    `SELECT b.id FROM buildings b
 JOIN tech_unlocks t ON t.body_id=b.body_id AND t.node_key=b.key
 WHERE b.id=$1 AND b.body_id=$2 AND b.key='artificial_planet_yard' AND b.status='active' FOR UPDATE OF b,t`,
    [building, world],
  );
  if (!facility) throw denied(notices.activateLicensedOrbitalYardHere);
  if (!effectiveMask(await governingArchetypes(c, world, player)).has('artificial_planet_yard'))
    throw new CommandError('mask_denied', notices.industrialistCouncilRequiredBuildHabitat);
  return { planet, hull: await project(c, world, true) };
}

export function deliverHabitat(
  pool: pg.Pool,
  player: string,
  world: string,
  offer: OrbitalContribution,
  clock?: number,
) {
  return orbitTransaction(pool, async (c) => {
    const { hull } = await yard(c, player, world, offer.buildingId);
    const next = reviewedPayment(hull, { ...offer, node: 'artificial_planet_yard' });
    if (!next || offer.id !== hull.id || hull.readyAt)
      throw denied(notices.reviewCurrentHullRemainingBalance);
    const at = clock ?? gameNow();
    const { steel, cells, crystal, cores } = offer.delivery;
    const built = fullyFunded(next);
    const ready = built
      ? new Date(at + Math.max(1, Math.ceil(gameDaysToRealMs(HABITAT.buildingDays / await serviceRateOf(c, world, 'artificial_planet_yard'), config.TIME_SCALE))))
      : null;
    await c.query(
      `INSERT INTO orbital_projects
   (body_id,revision,paid_steel,paid_cells,paid_crystal,paid_cores,started_at,ready_at)
   VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(body_id) DO UPDATE SET
   revision=excluded.revision, paid_steel=excluded.paid_steel, paid_cells=excluded.paid_cells,
   paid_crystal=excluded.paid_crystal,paid_cores=excluded.paid_cores,
   started_at=excluded.started_at, ready_at=excluded.ready_at`,
      [
        world,
        next.revision,
        next.paid.steel,
        next.paid.cells,
        next.paid.crystal,
        next.paid.cores,
        built ? new Date(at) : null,
        ready,
      ],
    );
    const updated = await project(c, world);
    if (ready) {
      const { rows: [entry] } = await c.query('SELECT prepaid FROM orbital_projects WHERE body_id=$1', [world]);
      const paid = entry.prepaid, totalMs = ready.getTime() - at;
      const count = HABITAT.price.cores - (paid.cores ?? 0);
      await createWorkOrder(c, {
        bodyId: world, hostId: offer.buildingId, kind: 'habitat', nowMs: at, totalMs,
        payload: { bodyId: world, projectId: updated.id, site: 'artificial_planet_yard', cores: count, mounted: [],
          priorCores: paid.cores ?? 0, prior: await orderMaterials(c, world, {
            steel_h: paid.steel ?? 0, fuel_cells: paid.cells ?? 0, crystal_any: paid.crystal ?? 0,
          }) },
        limitMs: count ? Math.ceil(totalMs / count) : undefined,
        cost: {
          steel_h: HABITAT.price.steel - (paid.steel ?? 0),
          fuel_cells: HABITAT.price.cells - (paid.cells ?? 0),
          crystal_any: HABITAT.price.crystal - (paid.crystal ?? 0),
        },
      });
      updated.assembling = true;
    }
    if(updated.id)await transition(c,'assembly',updated.id,at,{active:true,empire:player,world,revision:next.revision,delivery:{steel,cells,crystal,cores},initial:!hull.id})
    return updated;
  });
}

async function emigrate(c: Client, s: ProductionSnapshot, crew: Pyramid, travellers: Residents) {
  const skills=splitTrades(s.trades,s.pyramid,crew);
  const ledger = normalizeDemographicCounters(s.demoCounters);
  for (const key of ['children', 'actives', 'seniors'] as const) ledger.exodus[key] += crew[key];
  await c.query(
    `UPDATE bodies SET population=population-$2,pop_children=pop_children-$3,
     pop_seniors=pop_seniors-$4,demo_counters=$5,peoples=$6,trades=$7 WHERE id=$1`,
    [s.bodyId, HABITAT.population, crew.children, crew.seniors, ledger,
      otherPeoples(afterDeparture(s.residents, travellers)),skills.left],
  );
  const { rows: work } = await c.query(
    `SELECT id,workforce FROM buildings WHERE body_id=$1
  AND workforce>0 ORDER BY workforce DESC,tile_index,id FOR UPDATE`,
    [s.bodyId],
  );
  let shortage =
    work.reduce((sum, b) => sum + b.workforce, 0) - Math.floor(s.pyramid.actives - crew.actives);
  for (const b of work) {
    if (shortage <= 0) break;
    const cut = Math.min(shortage, b.workforce);
    await c.query('UPDATE buildings SET workforce=workforce-$2 WHERE id=$1', [b.id, cut]);
    shortage -= cut;
  }
  return skills.moved;
}

export function launchHabitat(
  pool: pg.Pool,
  player: string,
  world: string,
  proposal: HabitatLaunch,
  clock?: number,
) {
  return orbitTransaction(
    pool,
    async (c) => {
      const { planet, hull } = await yard(c, player, world, proposal.buildingId);
      const name = proposal.name.trim();
      if (!name || name.length > 32 || /[\p{Cc}\p{Cf}]/u.test(name))
        throw denied(notices.use132PrintableCharacters);
      if (!validDeployment(planet, proposal))
        throw denied(notices.choosePlaceAwayFromYard);
      const at = clock ?? gameNow(),
        date = new Date(at);
      if (!hull.id || hull.id !== proposal.id || !hull.readyAt || Date.parse(hull.readyAt) > at ||
          (await c.query("SELECT FROM works WHERE body_id=$1 AND kind='habitat' AND closed_at IS NULL", [world])).rowCount)
        throw denied(notices.hullNotReadyDeploy);
      await assertPlaceKnown(c, player, proposal);
      const s = await loadProductionSnapshot(c, world, at, { forUpdate: true });
      if (!s) throw denied(notices.yardNoLongerAvailable);
      const { residents: r, supplies, refusal } = habitatManifest(s.pyramid, s.stocks, s.climate, s.residents);
      if (refusal) throw denied(refusal);
      if (!sameCabin(proposal.residents, r)) throw denied(notices.populationChangedCheckPassengerList);
      await payCost(c, world, planet.climate, supplies, at);
      const travellers = apportionPeoples(s.residents, r);
      const trades=await emigrate(c, s, r, travellers);
      const seed = planet.seed + ':orbital:' + hull.id;
      const tiles = new SeededStream(seed, 'living-decks').int(8, 12);
      const {
        rows: [created],
      } = await c.query(
        `INSERT INTO bodies
     (body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,is_starter,colonized_at,
      population,pop_children,pop_seniors,pop_as_of,created_at,free_colonizer_granted,config,peoples,trades)
      VALUES ('planet',$1,$2,$3,$4,$5,$6,$7,$8,$9,false,$10,$11,$12,$13,$10,$10,true,'{"artificial":true}',$14,$15) RETURNING id`,
        [
          name,
          proposal.x,
          proposal.y,
          seed,
          HABITAT.size,
          HABITAT.climate,
          HABITAT.grade,
          tiles,
          player,
          date,
          HABITAT.population,
          r.children,
          r.seniors,
          otherPeoples(travellers), trades,
        ],
      );
      const habitatId: string = created.id;
      // @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1. Staffed on arrival.
      const [port, store] = openingCrews(['spaceport', 'warehouse'], HABITAT.population, r.actives);
      await c.query(
        `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,staffed_at,config,created_at)
      VALUES ($1,'warehouse',1,0,'active',$3,$2,'{"investedPaid":{}}',$2),($1,'spaceport',1,1,'active',$4,$2,'{"investedPaid":{}}',$2)`,
        [habitatId, date, store, port],
      );
      await c.query(
        `INSERT INTO tech_unlocks(body_id,node_key,unlocked_at)
      SELECT $1,unnest($2::text[]),$3`,
        [habitatId, ['depot', 'spaceport', 'warehouse'], date],
      );
      for (const [key, amount] of Object.entries(supplies)) {
        await c.query('INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES ($1,$2,$3,$4)', [
          habitatId,
          key,
          amount,
          date,
        ]);
      }
      const {
        rows: [gate],
      } = await c.query(
        `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,completes_at,created_at)
      VALUES($1,$2,$3,'active',NULL,$4) RETURNING id`,
        [world, habitatId, player, date],
      );
      await recordMaker(c, 'world', habitatId, player, at);
      await chronicleColony(c, habitatId, player, at);
      await chronicleGate(c, gate.id, date);
      await c.query(
        "UPDATE bodies SET config=coalesce(config,'{}'::jsonb)||jsonb_build_object('orbital_revision',$2::int) WHERE id=$1",
        [world, hull.revision + 1],
      );
      await transition(c,'assembly',hull.id,at,{active:false,deployed:true,empire:player,world})
      await c.query('DELETE FROM orbital_projects WHERE id=$1', [hull.id]);
      await recomputePlanetRates(c, world, at);
      await recomputePlanetRates(c, habitatId, at);
      return { habitatId, gateId: gate.id as string };
    },
    true,
  );
}
