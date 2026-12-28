/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import type pg from 'pg';
import {
  blueprint,
  COLONIZER_ITEM_KEY,
  effectiveMask,
  fullyFunded,
  improvedGrade,
  outstanding,
  reviewedPayment,
  TERRAFORM_HOURS,
  isProgramme,
  type Climate,
  type Contributions,
  type Delivery,
  type Engineering,
  type Programme,
  type Project,
  type Quality,
} from '@atg/shared';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { enqueue, type EventHandler } from '../sim/events.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError, governingArchetypes, loadOwnedPlanet, payCost } from './planets.js';
import { serviceRateOf } from './serviceRates.js';
import { config } from '../config.js';

export const manufactured = (config: unknown) =>
  (config as { artificial?: boolean } | null)?.artificial === true;

function funding(row: pg.QueryResultRow): Project {
  return {
    revision: row.revision,
    total: { steel: row.steel, cells: row.cells, crystal: row.crystal, cores: row.cores },
    paid: {
      steel: row.paid_steel,
      cells: row.paid_cells,
      crystal: row.paid_crystal,
      cores: row.paid_cores,
    },
  };
}

export async function engineering(
  c: pg.PoolClient,
  body: pg.QueryResultRow,
  discount: number,
): Promise<Engineering> {
  const projects = {
    terraformer: blueprint('terraformer', discount),
    artificial_planet_yard: blueprint('artificial_planet_yard', discount),
  };
  const { rows } = await c.query('SELECT * FROM research_funds WHERE body_id=$1', [body.id]);
  for (const row of rows) {
    const node = String(row.node_key);
    if (isProgramme(node)) projects[node] = funding(row);
  }
  const {
    rows: [cycle],
  } = await c.query('SELECT building_id,started_at,due_at FROM terraform_cycles WHERE body_id=$1', [
    body.id,
  ]);
  return {
    projects,
    artificial: manufactured(body.config),
    completedAt: body.terraformed_at?.toISOString() ?? null,
    cycle: cycle
      ? {
          buildingId: cycle.building_id,
          startedAt: cycle.started_at.toISOString(),
          dueAt: cycle.due_at.toISOString(),
        }
      : null,
  };
}

/** planet_items contains only landed, unconsumed items. An exchange
 * reservation moves its subject into custody, outside this table. */
export async function consumeModules(c: pg.PoolClient, world: string, count: number) {
  if (!count) return;
  const { rowCount } = await c.query(
    `DELETE FROM planet_items WHERE id IN
     (SELECT id FROM available_planet_items WHERE body_id=$1 AND item_key=$2 ORDER BY id LIMIT $3 FOR UPDATE)`,
    [world, COLONIZER_ITEM_KEY, count],
  );
  if (rowCount !== count)
    throw new CommandError(
      'insufficient_resources',
      notices.insufficientStoredColonizersBringCompleted,
    );
}

function demandBenefit(planet: { quality: Quality; config: unknown; terraformed_at: Date | null }) {
  if (manufactured(planet.config) || planet.terraformed_at || !improvedGrade(planet.quality)) {
    throw new CommandError('not_available', notices.worldCannotGainAnotherQuality);
  }
}

/** Called only after locking the planet and checking the local research tree. */
export async function fund(
  c: pg.PoolClient,
  world: string,
  planet: { climate: Climate; config: unknown; quality: Quality; terraformed_at: Date | null },
  node: Programme,
  discount: number,
  at: number,
  offer?: Delivery,
) {
  if (node === 'terraformer') demandBenefit(planet);
  const {
    rows: [row],
  } = await c.query('SELECT * FROM research_funds WHERE body_id=$1 AND node_key=$2 FOR UPDATE', [
    world,
    node,
  ]);
  const project = row ? funding(row) : blueprint(node, discount);
  const proposal = offer ?? {
    node,
    revision: project.revision,
    total: project.total,
    delivery: outstanding(project),
  };
  const next = reviewedPayment(project, proposal);
  if (proposal.node !== node || !next)
    throw new CommandError('not_available', notices.reviewCurrentBalanceChooseValid);
  const { steel, cells, crystal, cores } = proposal.delivery;
  await payCost(c, world, planet.climate, { steel_h: steel, fuel_cells: cells, crystal_any: crystal }, at);
  await consumeModules(c, world, cores);
  if (fullyFunded(next)) {
    if (row) await c.query('DELETE FROM research_funds WHERE body_id=$1 AND node_key=$2', [world, node]);
    return true;
  }
  const amounts = (line: Contributions) => [line.steel, line.cells, line.crystal, line.cores];
  await c.query(
    `INSERT INTO research_funds
    (body_id,node_key,revision,steel,cells,crystal,cores,paid_steel,paid_cells,paid_crystal,paid_cores)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT(body_id,node_key) DO UPDATE SET revision=excluded.revision,paid_steel=excluded.paid_steel,
      paid_cells=excluded.paid_cells,paid_crystal=excluded.paid_crystal,paid_cores=excluded.paid_cores`,
    [world, node, next.revision, ...amounts(next.total), ...amounts(next.paid)],
  );
  return false;
}

export async function commissionWorld(
  pool: pg.Pool,
  player: string,
  world: string,
  building: string,
  grade: Quality,
  clock?: number,
) {
  return orderTransaction(pool, async (c) => {
    const planet = await loadOwnedPlanet(c, player, world);
    if (!(planet.population > 0))
      throw new CommandError('not_available', notices.settleWorldChangingAtmosphere);
    demandBenefit(planet);
    if (grade !== planet.quality)
      throw new CommandError('not_available', notices.startingGradeChangedReviewProject);
    const council = await governingArchetypes(c, world, player);
    if (!effectiveMask(council).has('terraformer'))
      throw new CommandError('mask_denied', notices.civicGovernmentRequiredBeginCycle);
    const {
      rows: [line],
    } = await c.query(
      `SELECT t.status,
       EXISTS (SELECT FROM tech_unlocks WHERE body_id=t.body_id AND node_key='terraformer') AS ready,
       EXISTS (SELECT FROM terraform_cycles WHERE body_id=t.body_id) AS busy
     FROM buildings t WHERE t.body_id=$1 AND t.id=$2 AND t.key='terraformer' FOR UPDATE`,
      [world, building],
    );
    if (!line) throw new CommandError('not_found', notices.terraformerNotWorld);
    if (!line.ready) throw new CommandError('not_unlocked', notices.environmentalProtocolBeFunded);
    if (line.status !== 'active' || line.busy)
      throw new CommandError('not_available', notices.activeIdleTerraformerRequired);
    const now = clock ?? gameNow();
    const dueAt = new Date(
      now + Math.max(1, Math.ceil(gameDaysToRealMs(TERRAFORM_HOURS / 24 / await serviceRateOf(c, world, 'terraformer'), config.TIME_SCALE))),
    );
    const {
      rows: [order],
    } = await c.query(
      `INSERT INTO terraform_cycles(body_id,building_id,owner_id,grade,started_at,due_at)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [world, building, player, grade, new Date(now), dueAt],
    );
    await enqueue(c, 'terraform_complete', dueAt, { bodyId: world, orderId: order.id });
    return { dueAt: dueAt.toISOString() };
  }, worlds.pending);
}

export const finishClimate: EventHandler = async (c, event) => {
  const { bodyId, orderId } = event.payload;
  if (typeof bodyId !== 'string' || typeof orderId !== 'string') return;
  const {
    rows: [world],
  } = await c.query(`SELECT owner_id,quality,config,terraformed_at FROM bodies WHERE id=$1 FOR UPDATE`, [
    bodyId,
  ]);
  if (!world) return;
  const {
    rows: [order],
  } = await c.query(
    `SELECT tc.*,b.status,b.key FROM terraform_cycles tc
     JOIN buildings b ON b.id=tc.building_id AND b.body_id=tc.body_id
     WHERE tc.body_id=$1 AND tc.id=$2 AND tc.due_at=$3 FOR UPDATE OF b,tc`,
    [bodyId, orderId, event.dueAt],
  );
  if (!order) return;
  await c.query('DELETE FROM terraform_cycles WHERE id=$1', [orderId]);
  const improved = improvedGrade(order.grade);
  if (
    !improved ||
    world.terraformed_at ||
    manufactured(world.config) ||
    order.owner_id !== world.owner_id ||
    order.grade !== world.quality ||
    order.key !== 'terraformer' ||
    order.status !== 'active'
  )
    return;
  await c.query('UPDATE bodies SET quality=$2,terraformed_at=$3 WHERE id=$1', [
    bodyId,
    improved,
    event.dueAt,
  ]);
  await recomputePlanetRates(c, bodyId, event.dueAt.getTime());
};
/** A transaction interrupting a machine already owns the world lock.
 * Honour the earlier order first, even with a late simulation worker.
 * The queue can replay its now absent receipt without another grade. */
export async function settleClimate(c: pg.PoolClient, bodyId: string, asOfMs: number) {
  const {
    rows: [order],
  } = await c.query('SELECT id,due_at FROM terraform_cycles WHERE body_id=$1 AND due_at<=$2', [
    bodyId,
    new Date(asOfMs),
  ]);
  if (order)
    await finishClimate(c, {
      id: order.id,
      kind: 'terraform_complete',
      dueAt: order.due_at,
      payload: { bodyId, orderId: order.id },
    });
}
