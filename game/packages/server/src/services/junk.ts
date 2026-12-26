/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 | docs/FLIGHT.md §9 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { notices } from '../messages/catalogue.js';
import { holdLoad } from './hold.js';
import { observe } from '../observatory/journal.js';
import {waitingCost} from '../observatory/business.js'
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
import {config} from '../config.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { assertShipFree, assertOffSiege } from './combatRules.js';
import { assertShipUnlisted } from './exchange.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/**
 * Champs de junk (GB §22, DG §10.4) — larguer, fusionner, décroître,
 * collecter. Le junk est une ARME de déni de zone (dégâts de présence via
 * l'usure de coque) autant qu'une matière (tier salvage → recycleur §6).
 * Black holes absorb debris. See FLIGHT §22 for the protected radius.
 * Collecte : UN scoop de 30 T par 24 h-jeu [TUNE-v1, discrétisation
 * annoncée du « 30 T/day »] dans la limite des conteneurs libres.
 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { bodyGrid } from '../sim/hazardGrid.js';
import { preservePassages } from '../sim/legHazards.js';
import { refreshCell } from '../sim/stoppedHazards.js';
/** @spec docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
import { beforeDeposit, settleCell } from '../sim/lossSettlement.js';
import { registerDebris } from './combatWatch.js';
import {
  claimTimeMult,
  claimInReach,
  junkScoop,
  CLAIM_HOURS,
  CLAIM_RADIUS_PC,
  evalJunkAmount,
  JUNK_CELL_PC,
  JUNK_DUMPS_PER_DAY,
  isLiveJunk,
  protectedFromDumping,
  JUNK_NO_DUMP_STARTER_PC,
  JUNK_SCOOP_COOLDOWN_HOURS,
  JUNK_SINK_RADIUS_PC,
  junkCellOf,
  type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { CommandError } from './planets.js';
import { evalShipFuel, rebaseShipDrain, survivalOverdue } from '../sim/shipDrain.js';
import { holdsRig, releaseClaim } from '../sim/claimLinks.js';
export { releaseClaim };
import { enqueue, lockTimeline } from '../sim/events.js';
import { lockGround } from './hullLocks.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

async function lockOwnedShip(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
): Promise<Row> {
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) throw new CommandError('not_found', notices.shipNotFound);
  if (ship.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.doNotCommandShip);
  }
  await assertShipFree(client, shipId);
  if(ship.nox_work)throw new CommandError('not_available',notices.raiseNoxWinchFirst);
  if (ship.follow_ship_id) throw new CommandError('not_available',notices.leaveCarrierWorkingDebrisField);
  await assertShipUnlisted(client, shipId);
  if (ship.docked_body_id) await assertOffSiege(client, ship.docked_body_id);
  return ship;
}

/**
 * Verse du junk dans la cellule de (x, y) — fusion avec le champ existant
 * (max un champ par cellule, canon), tonnage matérialisé avant l'apport.
 * S'exécute dans la transaction appelante.
 */
export async function depositJunkAt(
  client: pg.PoolClient,
  x: number,
  y: number,
  tons: number,
  nowMs: number,
  createdBy: string | null,
  source?:{ship:string,owner:string}|null,
): Promise<void> {
  if (tons <= 0) return;
  await beforeDeposit(client, nowMs);
  const cellX = junkCellOf(x);
  const cellY = junkCellOf(y);
  let fieldId: string | undefined;
  // Only the row of the field is ever locked. A crossing already holds it
  // when its hull breaks up here, so a second lock per cell would deadlock.
  // Two first dumps meet on the unique cell. The later one tries again.
  while (!fieldId) {
    const { rows: [field] } = await client.query(
      `SELECT * FROM junk_fields WHERE cell_x = $1 AND cell_y = $2 FOR UPDATE`,
      [cellX, cellY],
    );
    if (field) {
      await preservePassages(client, field, nowMs);
      const current = evalJunkAmount(Number(field.amount_t), new Date(field.as_of).getTime(), nowMs, config.TIME_SCALE);
      if (isLiveJunk(current)) {
        fieldId = field.id;
        await client.query(
          `UPDATE junk_fields SET amount_t = $2, as_of = to_timestamp($3 / 1000.0)
           WHERE id = $1`,
          [fieldId, current + tons, nowMs],
        );
        await observe(client,'piracy',null,nowMs,{kind:'merge',field:fieldId})
        if(source)await observe(client,'piracy',null,nowMs,{kind:'unresolved',...source})
        break;
      }
      await client.query('DELETE FROM junk_fields WHERE id=$1', [field.id]);
    }
    const { rows: [debris] } = await client.query(
      `INSERT INTO junk_fields (cell_x, cell_y, x, y, amount_t, as_of, created_by)
       VALUES ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), $7)
       ON CONFLICT (cell_x, cell_y) DO NOTHING RETURNING id,x,y`,
      [
        cellX,
        cellY,
        (cellX + 0.5) * JUNK_CELL_PC,
        (cellY + 0.5) * JUNK_CELL_PC,
        tons,
        nowMs,
        createdBy,
      ],
    );
    if (!debris) continue;
    fieldId = debris.id;
    if(source)await observe(client,'piracy','wreck:'+debris.id,nowMs,{kind:'wreck',field:debris.id,...source,wait:await waitingCost(client,source.ship,nowMs)})
    await registerDebris(client, { id: debris.id, x: Number(debris.x), y: Number(debris.y) }, nowMs);
  }
  if (createdBy) {
    await client.query(
      'INSERT INTO junk_contributors (field_id,player_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [fieldId, createdBy],
    );
  }
  await settleCell(client, x, y, nowMs);
}

/**
 * Largue du fret par-dessus bord (GB §22) : en survol/idle/échoué, hors
 * de la zone starter (50 pc), 5 fois par jour réel et par coque [TUNE].
 * À ≤ 5 pc d'un trou noir : le fret DISPARAÎT (puits canon) — sinon il
 * devient un champ de junk dans la cellule (1 T = 1 T [TUNE-v1]).
 */
export async function dumpCargo(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  input: { resource: string; tons: number },
  opts: { nowMs?: number } = {},
): Promise<{ dumped: number; sunk: boolean }> {
  const nowMs = opts.nowMs ?? Date.now();
  const tons = Number(input.tons);
  if (!Number.isFinite(tons) || tons <= 0) {
    throw new CommandError('not_available', notices.positiveCargoRequired);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // The field also plans crossings and losses. Never race the worker.
    await lockTimeline(client, 'order');
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!['hovering', 'idle', 'stranded'].includes(ship.status)) {
      throw new CommandError(
        'not_available',
        notices.jettisonCargoWhileHoveringStopped,
      );
    }
    const cargo: Record<string, number> = { ...(ship.cargo ?? {}) };
    const held = Number(cargo[input.resource] ?? 0);
    if (held < tons - 1e-9) {
      throw new CommandError('insufficient_resources', notices.notEnoughResourceHoldJettison);
    }
    // Quota 5/jour RÉEL [TUNE] — compteur par coque, remis au changement
    // de jour UTC.
    // Jour UTC en TEXTE (une colonne date re-lue par pg dérive d'un jour
    // selon la TZ locale du process — leçon de test, chunk AI).
    const today = new Date(nowMs).toISOString().slice(0, 10);
    const sameDay = ship.dump_day === today;
    const count = sameDay ? Number(ship.dump_count ?? 0) : 0;
    if (count >= JUNK_DUMPS_PER_DAY) {
      throw new CommandError(
        'not_available',
        notices.dailyDumpLimit(JUNK_DUMPS_PER_DAY),
      );
    }
    // Use current title, including colonies well outside the visible sky.
    const { rows: starters } = await client.query(
      `SELECT b.x,b.y,b.is_starter,
          (SELECT count(*)::int FROM bodies p
            WHERE p.body_type='planet' AND p.owner_id=b.owner_id) AS worlds
       FROM bodies b WHERE b.is_starter AND b.body_type='planet' AND b.owner_id IS NOT NULL AND ${bodyGrid}
         AND b.x BETWEEN $1 AND $2 AND b.y BETWEEN $3 AND $4`,
      [
        Number(ship.x) - JUNK_NO_DUMP_STARTER_PC,
        Number(ship.x) + JUNK_NO_DUMP_STARTER_PC,
        Number(ship.y) - JUNK_NO_DUMP_STARTER_PC,
        Number(ship.y) + JUNK_NO_DUMP_STARTER_PC,
      ],
    );
    if (starters.some(b => protectedFromDumping(b.is_starter, b.worlds, Math.hypot(b.x - ship.x, b.y - ship.y)))) {
      throw new CommandError(
        'forbidden',
        notices.protectedFoundingArea,
      );
    }
    // Puits d'un trou noir ≤ 5 pc : le fret disparaît proprement (canon).
    const { rows: sinks } = await client.query(
      `SELECT 1 FROM bodies
       WHERE body_type = 'black_hole'
         AND ${bodyGrid} AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4
         AND sqrt(power(x - $5, 2) + power(y - $6, 2)) <= $7
       LIMIT 1`,
      [
        Number(ship.x) - JUNK_SINK_RADIUS_PC,
        Number(ship.x) + JUNK_SINK_RADIUS_PC,
        Number(ship.y) - JUNK_SINK_RADIUS_PC,
        Number(ship.y) + JUNK_SINK_RADIUS_PC,
        ship.x,
        ship.y,
        JUNK_SINK_RADIUS_PC,
      ],
    );
    const sunk = !!sinks[0];
    if (held - tons < 1e-9) delete cargo[input.resource];
    else cargo[input.resource] = held - tons;
    await client.query(
      `UPDATE ships SET cargo = $2, dump_day = $3, dump_count = $4
       WHERE id = $1`,
      [shipId, JSON.stringify(cargo), today, count + 1],
    );
    if (!sunk) {
      await depositJunkAt(client, Number(ship.x), Number(ship.y), tons, nowMs, playerId);
    }
    // Le largueur s'attarde DANS sa propre cellule : l'usure s'arme.
    await rebaseShipDrain(client, { ...ship, cargo }, nowMs, 'tank');
    await client.query('COMMIT');
    return { dumped: tons, sunk };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function collectJunk(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ collected: number; fieldLeftT: number }> {
  const nowMs = opts.nowMs ?? Date.now();
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // The field also plans crossings and losses. Never race the worker.
    await lockTimeline(client, 'order');
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!ship.junk_collector) {
      throw new CommandError('not_available', notices.fitJunkCollectorShipFirst);
    }
    if (!['hovering', 'idle'].includes(ship.status)) {
      throw new CommandError('not_available', notices.stopOrHoverJunkField);
    }
    const cooldownMs = (JUNK_SCOOP_COOLDOWN_HOURS * 3_600_000) / timeScale;
    if (
      ship.last_junk_scoop &&
      nowMs - new Date(ship.last_junk_scoop).getTime() < cooldownMs - 1
    ) {
      throw new CommandError(
        'not_available',
        notices.collectorNeeds24GameHours,
      );
    }
    const { rows: fields } = await client.query(
      `SELECT * FROM junk_fields WHERE cell_x = $1 AND cell_y = $2 FOR UPDATE`,
      [junkCellOf(Number(ship.x)), junkCellOf(Number(ship.y))],
    );
    const field = fields[0];
    const available = field
      ? evalJunkAmount(
          Number(field.amount_t),
          new Date(field.as_of).getTime(),
          nowMs,config.TIME_SCALE,
        )
      : 0;
    if (!isLiveJunk(available)) {
      throw new CommandError('not_available', notices.noJunkFieldHere);
    }
    const cargo: Record<string, number> = { ...(ship.cargo ?? {}) };
    // The same rule announces the load and the remainder on the bridge.
    const { load: scoop } = junkScoop(available, ship.accessories ?? [], holdLoad(ship));
    if (scoop <= 1e-9) {
      throw new CommandError('not_available', notices.holdFullFreeContainerCollecting);
    }
    cargo.junk = Number(cargo.junk ?? 0) + scoop;
    await observe(client,'piracy',null,nowMs,{kind:'recovered',wait:await waitingCost(client,shipId,nowMs),field:field.id,ship:shipId,owner:playerId,collected:{junk:scoop}})
    await client.query(
      `UPDATE ships SET cargo = $2, last_junk_scoop = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [shipId, JSON.stringify(cargo), nowMs],
    );
    const left = available - scoop;
    await preservePassages(client, field, nowMs);
    if (!isLiveJunk(left)) {
      await client.query(`DELETE FROM junk_fields WHERE id = $1`, [field.id]);
    } else {
      await client.query(
        `UPDATE junk_fields SET amount_t = $2, as_of = to_timestamp($3 / 1000.0)
         WHERE id = $1`,
        [field.id, left, nowMs],
      );
    }
    await refreshCell(client, Number(ship.x), Number(ship.y), nowMs);
    await rebaseShipDrain(client, { ...ship, cargo }, nowMs, 'tank');
    await client.query('COMMIT');
    return {
      collected: Math.round(scoop * 100) / 100,
      fieldLeftT: Math.round(Math.max(0, left) * 100) / 100,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function startClaim(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  targetId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ claimsAt: Date }> {
  const nowMs = opts.nowMs ?? Date.now();
  const timeScale = Math.max(opts.timeScale ?? config.TIME_SCALE, 1e-9);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await lockGround(client, { hulls: [shipId, targetId] });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!ship.claim_rig || !ship.accessories?.includes('claim_rig')) {
      throw new CommandError('not_available', notices.fitClaimRigShipFirst);
    }
    if (!['hovering', 'idle'].includes(ship.status) || ship.follow_ship_id) {
      throw new CommandError('not_available', notices.stopOrHoverNearWreck);
    }
    if (!holdsRig(ship, evalShipFuel(ship, nowMs).units) || survivalOverdue(ship, nowMs)) {
      throw new CommandError('not_available', notices.claimNeedsReserves);
    }
    if (ship.claiming_target_id) {
      throw new CommandError('not_available', notices.claimAlreadyProgress);
    }
    const { rows: targets } = await client.query(
      `${sightScopes}
        SELECT d.id,d.x,d.y,d.owner_id,d.status FROM ships d
        WHERE d.id=$7 AND d.owner_id IS NULL AND d.status='derelict'
          AND EXISTS (SELECT 1 FROM scopes s
              WHERE (d.x-s.x)^2 + (d.y-s.y)^2 <= s.radius^2)
        FOR UPDATE OF d`,
      [playerId,BASE_SKY_PC,TELESCOPE_SCOPE_PC_PER_LEVEL,PROBE_SCAN_PC,SHIP_SCAN_PC,false,targetId],
    );
    const target = targets[0];
    if (!target || target.owner_id !== null || target.status !== 'derelict') {
      throw new CommandError('not_available', notices.chooseVisibleUnclaimedWreck);
    }
    if (!claimInReach({ x: ship.x, y: ship.y }, target)) {
      throw new CommandError(
        'not_available',
        notices.claimRange(CLAIM_RADIUS_PC),
      );
    }
    // W9d salvage_grapnel : réclamation accélérée [TUNE].
    const claimsAt = new Date(
      nowMs +
        (CLAIM_HOURS *
          claimTimeMult(Array.isArray(ship.accessories) ? ship.accessories : []) *
          3_600_000) /
          timeScale,
    );
    await client.query(
      `UPDATE ships SET claiming_target_id = $2 WHERE id = $1`,
      [shipId, targetId],
    );
    await enqueue(client, 'salvage_claimed', claimsAt, {
      shipId: ship.id, targetId: target.id, ownerId: ship.owner_id,
    });
    await client.query('COMMIT');
    return { claimsAt };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** A delayed click must not withdraw a subsequent attempt on the same wreck. */
export async function cancelClaim(
  pool: pg.Pool, playerId: string, shipId: string, order: { targetId: string; claimsAt: string },
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // The worker locks the event before the hull. Do not deadlock it at completion.
    await lockTimeline(client, 'order');
    const { rows: [ship] } = await client.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
    if (!ship || ship.owner_id !== playerId) throw new CommandError('forbidden', notices.doNotCommandShip);
    const { rowCount } = await client.query(
      `SELECT 1 FROM events WHERE kind='salvage_claimed' AND processed_at IS NULL
       AND lower(payload->>'shipId')=$1 AND lower(payload->>'targetId')=$2
       AND coalesce(payload->>'ownerId',$3)=$3 AND due_at=$4`, [ship.id, ship.claiming_target_id, playerId, order.claimsAt],
    );
    if (!rowCount || ship.claiming_target_id !== order.targetId.toLowerCase()) {
      throw new CommandError('not_available', notices.claimEndedOrChanged);
    }
    await releaseClaim(client, ship);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

import { sightScopes, strategicAt, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC } from './world.js';

/** Épaves SANS propriétaire visibles d'un joueur (mêmes scopes). */
export async function visibleDerelicts(
  pool: pg.Pool,
  playerId: string,
  scopes: { baseSkyPc: number; telescopePcPerLevel: number; probePc: number; shipPc: number },
): Promise<
  { id: string; x: number; y: number; name: string; hullCategory: string; hullSize: string | null }[]
> {
  const { rows } = await pool.query(
    `
    ${sightScopes}
    SELECT d.id, d.x, d.y, d.name, d.hull_category, d.hull_size
    FROM ships d
    WHERE d.owner_id IS NULL AND d.status = 'derelict'
      AND EXISTS (
        SELECT 1 FROM scopes s
        WHERE (d.x - s.x)^2 + (d.y - s.y)^2 <= s.radius^2
      )
    `,
    [
      playerId,
      scopes.baseSkyPc,
      scopes.telescopePcPerLevel,
      scopes.probePc,
      scopes.shipPc,
      false,
    ],
  );
  return rows.map((r) => ({
    id: r.id,
    x: Number(r.x),
    y: Number(r.y),
    name: r.name,
    hullCategory: r.hull_category,
    hullSize: r.hull_size,
  }));
}

/** Champs visibles d'un joueur (mêmes règles de vision que /galaxy). */
export async function visibleJunkFields(
  pool: pg.Pool,
  playerId: string,
  scopes: { baseSkyPc: number; telescopePcPerLevel: number; probePc: number; shipPc: number },
  nowMs = Date.now(),
): Promise<{ id: string; x: number; y: number; amountT: number; dumpers?: string[] }[]> {
  const { rows } = await pool.query(
    `
    ${sightScopes}
    SELECT j.*, CASE WHEN ${strategicAt('j')} THEN ARRAY(
        SELECT p.display_name FROM junk_contributors jc JOIN players p ON p.id=jc.player_id
        WHERE jc.field_id=j.id ORDER BY p.display_name,p.id
      ) END AS dumpers
    FROM (SELECT DISTINCT j.id, j.x, j.y, j.amount_t, j.as_of
     -- Preserve the parameterised cell lookup even for overlapping scopes.
     FROM scopes s CROSS JOIN LATERAL (
      SELECT id,x,y,amount_t,as_of FROM junk_fields j
      WHERE j.cell_x BETWEEN floor((s.x-s.radius)/${JUNK_CELL_PC})::int AND floor((s.x+s.radius)/${JUNK_CELL_PC})::int
      AND j.cell_y BETWEEN floor((s.y-s.radius)/${JUNK_CELL_PC})::int AND floor((s.y+s.radius)/${JUNK_CELL_PC})::int
      AND (j.x - s.x)^2 + (j.y - s.y)^2 <= s.radius^2
      OFFSET 0
     ) j
    ) j
    `,
    [
      playerId,
      scopes.baseSkyPc,
      scopes.telescopePcPerLevel,
      scopes.probePc,
      scopes.shipPc,
      false,
    ],
  );
  return rows.flatMap(r => {
    const mass = evalJunkAmount(Number(r.amount_t), new Date(r.as_of).getTime(), nowMs, config.TIME_SCALE);
    if (!isLiveJunk(mass)) return [];
    return [{
      id: r.id, x: Number(r.x), y: Number(r.y), amountT: Math.round(mass * 10) / 10,
      ...(r.dumpers != null && { dumpers: r.dumpers }),
    }];
  });
}
