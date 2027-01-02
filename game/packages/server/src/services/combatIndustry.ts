/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/COMBAT.md §4 | docs/DESIGN_GUIDE.md §10.1 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices } from '../messages/catalogue.js';
import { recordMaker } from '../custody/makers.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §4 | docs/DESIGN_GUIDE.md §6/§10.1 | docs/MANUAL_PLAN.md §6 */
import {
  ALL_UNIT_KEYS, efficiency, effectiveMask, governancePrivileges, ITEM_PRODUCTION_HOURS_BY_FOUNDRY_LEVEL,
  jobsOptimal, TECH_NODES, UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL,
  UNITS, unitBuildCost, unitStats, TEAM_DAYS, teamWork,
  type Archetype, type GroundCard, type GroundLine, type UnitKey, type PlanetSize,
  term,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue, type GameEvent } from '../sim/events.js';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { loadProductionSnapshot, recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { deliverOrder } from './orderDelivery.js';
import { createWorkOrder } from './workOrders.js';
import { CommandError, governingArchetypes, localResearchPrice, studyCost, worldLevelCap } from './planets.js';
import { governanceOf } from './governance.js';
import { combatMs, type CombatReader, gameHoursMs, isUnderSiege } from './combatRules.js';
import { reportCombat } from './combatReports.js';
import { freeGroundPosition } from './combatStorage.js';
import { drawnTechDna } from './worldDna.js';

export interface MilitaryWorld {
  id: string;
  owner_id: string;
  size: PlanetSize;
  population: number;
}

export async function districtAuthority(c: CombatReader, body: MilitaryWorld) {
  const policies = await governingArchetypes(c, body.id, body.owner_id);
  const government = await governanceOf(c, body.id, body.size, body.owner_id);
  return districtPolicy(policies, government);
}

export function districtPolicy(policies: Archetype[], government: Awaited<ReturnType<typeof governanceOf>>) {
  const capabilities = governancePrivileges(policies);
  return {
    military: effectiveMask(policies).has('military_district'),
    interval: capabilities.militaryInterval,
    governed: government.fullyGoverned,
    g: government.g,
  };
}

export async function hasMilitaryAuthority(c: CombatReader, playerId: string): Promise<boolean> {
  const { rows } = await c.query(
    `SELECT b.id,b.owner_id,b.size,b.population FROM bodies b
       WHERE b.owner_id=$1 AND b.body_type='planet' AND EXISTS (
         SELECT 1 FROM buildings d WHERE d.body_id=b.id AND d.key='military_district'
           AND d.status='active') ORDER BY b.id`, [playerId],
  );
  for (const body of rows) {
    const authority = await districtAuthority(c, body);
    if (authority.military && authority.governed) return true;
  }
  return false;
}

type District = {
  id: string;
  key: 'weapon_foundry' | 'military_district';
  level: 1 | 2 | 3;
  workforce: number;
  run_pct: number;
  staffed_at: Date | null;
};

/** The team of a world at `nowMs`, read as its industries read it: hands in
 * service, mix of the peoples and spare parts of the Forged. Reads only. */
export async function districtTeam(c: CombatReader, bodyId: string, nowMs: number) {
  const snap = await loadProductionSnapshot(c as pg.PoolClient, bodyId, nowMs);
  return districtTeamOf(snap, nowMs);
}

export function districtTeamOf(snap: ProductionSnapshot | null, nowMs: number) {
  return { nowMs, posts: snap?.serviceRates.posts, hands: snap?.hands ?? 1, maintained: snap?.rateInput.maintained ?? 1,
    mix: snap?.rateInput.team ?? { forged: 0, vess: 0 } };
}

export function districtClock(
  building: District, population: number, authority: Awaited<ReturnType<typeof districtAuthority>>,
  team: Awaited<ReturnType<typeof districtTeam>>,
) {
  const optimal = jobsOptimal(building.key, building.level, population);
  const hours = (building.key === 'weapon_foundry'
    ? ITEM_PRODUCTION_HOURS_BY_FOUNDRY_LEVEL
    : UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL)[building.level - 1]!;
  const staff = building.workforce * team.hands;
  const settled = teamWork(team.mix, Infinity, team.maintained).output;
  // Nobody at work: the bottom of the curve, as for every service (O5.23).
  const rate = authority.military && optimal > 0
    ? efficiency(staff / optimal) * authority.g * (building.run_pct / 100) * settled * (1 + (team.posts?.[building.id] ?? 0))
    : 0;
  if (!(rate > 0)) return { optimal, durationMs: null };
  const full = gameHoursMs(hours * authority.interval / rate);
  // A team changed less than a day ago is slower until that day ends. The
  // duration is fixed at the order, so only that part of the work is slowed.
  const since = building.staffed_at
    ? ((team.nowMs - building.staffed_at.getTime()) * config.TIME_SCALE) / 86_400_000 : Infinity;
  const left = gameDaysToRealMs(Math.max(0, TEAM_DAYS.settling - since), config.TIME_SCALE);
  const fresh = teamWork(team.mix, 0, team.maintained).output / settled;
  return { optimal, durationMs: Math.round(left > 0 ? Math.min(full / fresh, full + left * (1 - fresh)) : full) };
}

export async function unitCards(
  c: CombatReader, body: { id: string; owner_id: string; seed: string; config?: { bonus?: { rhoEff?: number } } },
): Promise<GroundCard[]> {
  const { rows } = await c.query('SELECT node_key FROM tech_unlocks WHERE body_id=$1', [body.id]);
  const unlocked = new Set(rows.map((row) => row.node_key));
  const availability = drawnTechDna(body);
  const factor = await localResearchPrice(c, body.id, await governingArchetypes(c, body.id, body.owner_id));
  return ALL_UNIT_KEYS.map((key) => {
    const card = TECH_NODES[`unit_${key}`];
    return {
      key, unlocked: unlocked.has(card.key), available: availability.available.has(card.key),
      missing: card.prerequisites.filter((node) => !unlocked.has(node)),
      unlockCost: studyCost(card.key, factor),
    };
  });
}

export async function unitLines(
  c: CombatReader, body: MilitaryWorld, authority: Awaited<ReturnType<typeof districtAuthority>>,
  nowMs: number,
): Promise<GroundLine[]> {
  const { rows } = await c.query(
    `SELECT id,key,level,workforce,run_pct,staffed_at FROM buildings WHERE body_id=$1 AND key='military_district'
       AND status='active' ORDER BY tile_index,id`, [body.id],
  );
  const { rows: jobs } = await c.query(
    `SELECT q.*,coalesce(q.ready_at,w.due_at) AS end_at FROM unit_queue q
       LEFT JOIN works w ON w.kind='unit' AND w.closed_at IS NULL AND w.host_id=q.district_id
          AND w.payload->>'queue'=q.id::text
       WHERE q.district_id=ANY($1::uuid[]) ORDER BY q.id`,
    [rows.map((d) => d.id)],
  );
  if (!rows.length) return [];
  const team = await districtTeam(c, body.id, nowMs);
  return rows.map((d) => ({
    id: d.id, level: d.level, workforce: d.workforce, runPct: d.run_pct,
    ...districtClock(d, Number(body.population), authority, team),
    jobs: jobs.filter((q) => q.district_id === d.id).map((q) => ({
      id: String(q.id), key: q.unit_key, level: q.level, durationMs: Number(q.duration_ms),
      readyAt: q.end_at ? combatMs(q.end_at) : null, blocked: q.blocked,
    })),
  }));
}

/** At most one clock per district, enforced independently by the partial
 * unique index on ready_at. Paid work behind it has no active deadline. */
async function startNext(c: pg.PoolClient, districtId: string, nowMs: number) {
  const { rows } = await c.query(
    `SELECT * FROM unit_queue q WHERE district_id=$1 AND NOT EXISTS
      (SELECT FROM works w WHERE w.host_id=$1 AND w.kind='unit' AND w.closed_at IS NULL AND w.payload->>'queue'=q.id::text)
       ORDER BY id LIMIT 1 FOR UPDATE`, [districtId],
  );
  const head = rows[0];
  if (!head || head.ready_at) return;
  const ready = nowMs + Number(head.duration_ms);
  await c.query('UPDATE unit_queue SET ready_at=$2 WHERE id=$1', [head.id, new Date(ready)]);
  await enqueue(c, 'combat_ground', new Date(ready), { phase: 'build', queue: String(head.id), ready });
}

export async function orderUnit(
  c: pg.PoolClient, playerId: string, bodyId: string, districtId: string,
  key: UnitKey, level: number, nowMs: number,
) {
  const { rows } = await c.query(
    `SELECT id,owner_id,size,climate,population FROM bodies WHERE id=$1 AND owner_id=$2
      AND body_type='planet' FOR UPDATE`, [bodyId, playerId],
  );
  const body = rows[0];
  if (!body) throw new CommandError('not_found', notices.noProductionAuthorityWorld);
  await requireWorldService(c,bodyId,'garrison',true);
  if (!ALL_UNIT_KEYS.includes(key) || !Number.isInteger(level) || level < 1 || level > UNITS[key].levels) {
    throw new CommandError('not_available', notices.variantDoesNotExist);
  }
  const authority = await districtAuthority(c, body);
  if (!authority.military) throw new CommandError('mask_denied', notices.militaryProductionRequiresMilitaristGovernment);
  const { rows: districts } = await c.query(
    `SELECT id,key,level,workforce,run_pct,staffed_at FROM buildings
       WHERE id=$1 AND body_id=$2 AND key='military_district' AND status='active' FOR UPDATE`,
    [districtId, bodyId],
  );
  const district = districts[0];
  if (!district || district.level < level) {
    throw new CommandError('not_available', level > 1 && await worldLevelCap(c, bodyId, 'military_district') < level
      ? notices.districtBeyondWorld(level) : notices.chooseActiveMilitaryDistrictSufficient);
  }
  const { rows: unlocked } = await c.query(
    'SELECT 1 FROM unit_cards WHERE body_id=$1 AND unit_key=$2', [bodyId, key],
  );
  if (!unlocked.length) throw new CommandError('not_unlocked', notices.unlockUnitCardHostWorld);
  if (UNITS[key].size === 'l') {
    const { rows: stores } = await c.query(
      "SELECT 1 FROM buildings WHERE body_id=$1 AND key='warehouse' AND status='active'", [bodyId],
    );
    if (!stores.length) throw new CommandError('not_available', notices.largeVehicleNeedsActiveWarehouse);
  }
  const team = await districtTeam(c, bodyId, nowMs);
  const { durationMs } = districtClock(district, Number(body.population), authority, team);
  if (!durationMs) throw new CommandError('workforce_invalid', notices.raiseDistrictProductionRate);
  const { rows: [job] } = await c.query(
    'INSERT INTO unit_queue(district_id,unit_key,level,duration_ms) VALUES ($1,$2,$3,$4) RETURNING id',
    [districtId, key, level, durationMs],
  );
  await createWorkOrder(c, {
    bodyId, kind: 'unit', hostId: districtId, factoryBuildingId: districtId,
    payload: { bodyId, queue: String(job.id), unitKey: key, level },
    cost: unitBuildCost(key, level), totalMs: durationMs, nowMs,
  });
}

/** The retry is a watchdog for capacity changes outside the unit module,
 * e.g. completion of a warehouse during server downtime. The original
 * paid job and its finished-at time stay intact. */
export async function completeUnit(c: pg.PoolClient, event: GameEvent): Promise<void> {
  if (event.payload.workId) return deliverOrder(c, event, completeUnit);
  const queue = String(event.payload.queue ?? '');
  if (!/^\d+$/.test(queue)) return;
  const { rows } = await c.query(
    `SELECT b.id AS body_id,b.owner_id,b.name,d.status,d.id AS district_id,q.*
       FROM unit_queue q JOIN buildings d ON d.id=q.district_id
       JOIN bodies b ON b.id=d.body_id WHERE q.id=$1 FOR UPDATE OF b,d,q`, [queue],
  );
  const q = rows[0];
  const nowMs = event.dueAt.getTime();
  if (!q?.ready_at || combatMs(q.ready_at) !== Number(event.payload.ready) || combatMs(q.ready_at) > nowMs) return;
  if (!q.owner_id) return;
  const stats = unitStats(q.unit_key, Number(q.level));
  const place = q.status === 'active' && !(await isUnderSiege(c, q.body_id))
    ? await freeGroundPosition(c, q.body_id, stats.size) : undefined;
  if (!place) {
    await c.query('UPDATE unit_queue SET blocked=true WHERE id=$1', [queue]);
    const next = new Date(nowMs + gameHoursMs(1));
    await enqueue(c, 'combat_ground', next, event.payload);
    return;
  }
  const { rows: units } = await c.query(
    `INSERT INTO ground_units(body_id,owner_id,warehouse_id,unit_key,level,hp,created_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [q.body_id, q.owner_id, place.id, q.unit_key, q.level, stats.hp, new Date(nowMs)],
  );
  await recordMaker(c, 'unit', units[0]!.id, q.owner_id, nowMs);
  await c.query('DELETE FROM unit_queue WHERE id=$1', [queue]);
  await startNext(c, q.district_id, nowMs);
  await recomputePlanetRates(c, q.body_id, nowMs);
  await reportCombat(c, [q.owner_id], {
    incident: units[0]!.id, when: nowMs, kind: 'ground',
    title: `Reserve ready · ${q.name}`,
    detail: `${term('en', q.unit_key)} L${q.level} entered ${place.id ? 'a private warehouse' : 'the ground buffer'}.`,
  });
}
