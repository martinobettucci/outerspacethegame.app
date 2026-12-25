/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { notices } from '../messages/catalogue.js';
import { holdCapacity } from './hold.js';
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
 * Trou noir ≤ 5 pc = puits sans conséquence (canon). Zone interdite de
 * dump : 50 pc autour de TOUT starter [TUNE]. 5 dumps/jour RÉEL/coque.
 * Collecte : UN scoop de 30 T par 24 h-jeu [TUNE-v1, discrétisation
 * annoncée du « 30 T/day »] dans la limite des conteneurs libres.
 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { bodyGrid } from '../sim/hazardGrid.js';
import { preservePassages } from '../sim/legHazards.js';
import { refreshCell } from '../sim/stoppedHazards.js';
import { registerDebris } from './combatWatch.js';
import {
  claimTimeMult,
  junkScoopMult,
  CLAIM_HOURS,
  CLAIM_RADIUS_PC,
  containersUsed,
  containersUsedTotal,
  evalJunkAmount,
  JUNK_CELL_PC,
  JUNK_DUMPS_PER_DAY,
  JUNK_FIELD_EPSILON_T,
  JUNK_NO_DUMP_STARTER_PC,
  JUNK_SCOOP_COOLDOWN_HOURS,
  JUNK_SCOOP_T,
  JUNK_SINK_RADIUS_PC,
  junkCellOf,
  type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { CommandError } from './planets.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { enqueue, lockTimeline } from '../sim/events.js';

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
  const cellX = junkCellOf(x);
  const cellY = junkCellOf(y);
  const { rows } = await client.query(
    `SELECT * FROM junk_fields WHERE cell_x = $1 AND cell_y = $2 FOR UPDATE`,
    [cellX, cellY],
  );
  if (rows[0]) {
    await preservePassages(client, rows[0], nowMs);
    const current = evalJunkAmount(
      Number(rows[0].amount_t),
      new Date(rows[0].as_of).getTime(),
      nowMs,config.TIME_SCALE,
    );
    await client.query(
      `UPDATE junk_fields SET amount_t = $2, as_of = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [rows[0].id, current + tons, nowMs],
    );
    await observe(client,'piracy',null,nowMs,{kind:'merge',field:rows[0].id})
    if(source)await observe(client,'piracy',null,nowMs,{kind:'unresolved',...source})
  } else {
    const { rows: inserted } = await client.query(
      `INSERT INTO junk_fields (cell_x, cell_y, x, y, amount_t, as_of, created_by)
       VALUES ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), $7) RETURNING id,x,y`,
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
    const debris = inserted[0];
    if(source)await observe(client,'piracy','wreck:'+debris.id,nowMs,{kind:'wreck',field:debris.id,...source,wait:await waitingCost(client,source.ship,nowMs)})
    await registerDebris(client, { id: debris.id, x: Number(debris.x), y: Number(debris.y) }, nowMs);
  }
  await refreshCell(client, x, y, nowMs);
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
    // Zone interdite : 50 pc autour de TOUT starter (anti-grief canon).
    const { rows: starters } = await client.query(
      `SELECT 1 FROM bodies
       WHERE is_starter = true
         AND ${bodyGrid} AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4
         AND sqrt(power(x - $5, 2) + power(y - $6, 2)) < $7
       LIMIT 1`,
      [
        Number(ship.x) - JUNK_NO_DUMP_STARTER_PC,
        Number(ship.x) + JUNK_NO_DUMP_STARTER_PC,
        Number(ship.y) - JUNK_NO_DUMP_STARTER_PC,
        Number(ship.y) + JUNK_NO_DUMP_STARTER_PC,
        ship.x,
        ship.y,
        JUNK_NO_DUMP_STARTER_PC,
      ],
    );
    if (starters[0]) {
      throw new CommandError(
        'forbidden',
        notices.protectedAreaMoveLeast50,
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
    if (available <= JUNK_FIELD_EPSILON_T) {
      throw new CommandError('not_available', notices.noJunkFieldHere);
    }
    const cargo: Record<string, number> = { ...(ship.cargo ?? {}) };
    const freeT = Math.max(
      0,
      holdCapacity(ship) -
        containersUsedTotal(cargo as Partial<Record<ResourceId, number>>, ship.item_cargo, Number(ship.vehicle_containers ?? 0)),
    );
    // W9d ore_hopper : scoop de junk élargi [TUNE].
    const scoop = Math.min(
      JUNK_SCOOP_T *
        junkScoopMult(Array.isArray(ship.accessories) ? ship.accessories : []),
      available,
      freeT,
    );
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
    if (left <= JUNK_FIELD_EPSILON_T) {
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
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!ship.claim_rig) {
      throw new CommandError('not_available', notices.fitClaimRigShipFirst);
    }
    if (!['hovering', 'idle'].includes(ship.status)) {
      throw new CommandError('not_available', notices.stopOrHoverNearWreck);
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
    const d = Math.hypot(ship.x - target.x, ship.y - target.y);
    if (d > CLAIM_RADIUS_PC) {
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
      shipId,
      targetId,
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

/**
 * Détache une réclamation en cours (départ, arrêt) : lien + événement
 * purgés. S'exécute dans la transaction appelante (ships verrouillé).
 */
export async function releaseClaim(
  client: pg.PoolClient,
  ship: Row,
): Promise<void> {
  if (!ship.claiming_target_id) return;
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL
       AND kind = 'salvage_claimed' AND payload->>'shipId' = $1`,
    [ship.id],
  );
  await client.query(
    `UPDATE ships SET claiming_target_id = NULL WHERE id = $1`,
    [ship.id],
  );
}

import { sightScopes, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC } from './world.js';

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
): Promise<{ id: string; x: number; y: number; amountT: number }[]> {
  const { rows } = await pool.query(
    `
    ${sightScopes}
    SELECT DISTINCT j.id, j.x, j.y, j.amount_t, j.as_of
    -- Preserve the parameterised cell lookup even for overlapping scopes.
    FROM scopes s CROSS JOIN LATERAL (
     SELECT id,x,y,amount_t,as_of FROM junk_fields j
     WHERE j.cell_x BETWEEN floor((s.x-s.radius)/${JUNK_CELL_PC})::int AND floor((s.x+s.radius)/${JUNK_CELL_PC})::int
     AND j.cell_y BETWEEN floor((s.y-s.radius)/${JUNK_CELL_PC})::int AND floor((s.y+s.radius)/${JUNK_CELL_PC})::int
     AND (j.x - s.x)^2 + (j.y - s.y)^2 <= s.radius^2
     OFFSET 0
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
  return rows
    .map((r) => ({
      id: r.id,
      x: Number(r.x),
      y: Number(r.y),
      amountT:
        Math.round(
          evalJunkAmount(Number(r.amount_t), new Date(r.as_of).getTime(), nowMs,config.TIME_SCALE) * 10,
        ) / 10,
    }))
    .filter((f) => f.amountT > JUNK_FIELD_EPSILON_T);
}
