/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §§21–22 | docs/DAT.md §14.193 | docs/SCHEMA.md §169 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 | docs/FLIGHT.md §9 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { gameNow } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { holdLoad } from './hold.js';
import { observe } from '../observatory/journal.js';
import {waitingCost} from '../observatory/business.js'
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
import {config} from '../config.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { requireSupplyLine } from './lifeSupport.js';
import { assertShipFree, assertOffSiege, recordSalvageReceipt } from './combatRules.js';
import { assertShipUnlisted } from './exchange.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/**
 * Debris fields (GB §22, DG §10.4): a battle leaves one, a collector clears
 * it, time thins it. Cargo thrown out scatters and leaves none.
 * One scoop of 30 T per 24 game hours, within the free containers.
 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { preservePassages } from '../sim/legHazards.js';
import { checkDeparture, refreshCell } from '../sim/stoppedHazards.js';
/** @spec docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
import { beforeDeposit, settleCell } from '../sim/lossSettlement.js';
import { registerDebris } from './combatWatch.js';
import {
  ALL_RESOURCE_IDS, afterCargoPick, cargoIntake, evalFloating, type CargoPick, type ResourceBundle,
  claimTimeMult,
  claimInReach,
  junkScoop,
  CLAIM_HOURS,
  CLAIM_RADIUS_PC,
  evalJunkAmount,
  JUNK_CELL_PC,
  isLiveJunk,
  JUNK_SCOOP_COOLDOWN_HOURS,
  junkCellOf,
  type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { CommandError } from './planets.js';
import { evalShipFuel, evalShipHull, rebaseShipDrain, survivalOverdue } from '../sim/shipDrain.js';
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

/** Leaves the debris of a battle in the cell of (x, y). It joins the field
 * that is there. Runs in the transaction of the caller. */
export async function depositJunkAt(
  client: pg.PoolClient,
  x: number,
  y: number,
  tons: number,
  nowMs: number,
  source?: { ship: string; owner: string } | null,
  floating: ResourceBundle = {},
): Promise<void> {
  if (tons <= 0) return;
  await beforeDeposit(client, nowMs);
  const cellX = junkCellOf(x);
  const cellY = junkCellOf(y);
  let fieldId: string | undefined;
  // Only the row of the field is ever locked. A second lock per cell would
  // deadlock with a harvest, which holds that row first.
  // Two first deposits meet on the unique cell. The later one tries again.
  while (!fieldId) {
    const { rows: [field] } = await client.query(
      `SELECT * FROM junk_fields WHERE cell_x = $1 AND cell_y = $2 FOR UPDATE`,
      [cellX, cellY],
    );
    if (field) {
      await preservePassages(client, field, nowMs);
      const asOf = field.as_of.getTime();
      // A late worker can find a scoop already dated after this loss.
      // Bring the new contribution forward, never wind the cell back.
      const at = Math.max(nowMs, asOf);
      const current = evalJunkAmount(Number(field.amount_t), asOf, at, config.TIME_SCALE);
      const kept = evalFloating(field.floating, asOf, at, config.TIME_SCALE);
      if (isLiveJunk(current) || Object.keys(kept).length) {
        fieldId = field.id;
        const added = evalFloating(floating, nowMs, at, config.TIME_SCALE);
        for (const id of ALL_RESOURCE_IDS) {
          if (added[id]) kept[id] = (kept[id] ?? 0) + added[id]!;
        }
        const fragments = (isLiveJunk(current) ? current : 0) + evalJunkAmount(tons, nowMs, at, config.TIME_SCALE);
        await client.query(
          `UPDATE junk_fields SET amount_t=$2, as_of=$3, floating=$4 WHERE id=$1`,
          [fieldId, fragments, new Date(at), kept],
        );
        await observe(client,'piracy',null,nowMs,{kind:'merge',field:fieldId})
        if(source)await observe(client,'piracy',null,nowMs,{kind:'unresolved',...source})
        break;
      }
      await client.query('DELETE FROM junk_fields WHERE id=$1', [field.id]);
    }
    const { rows: [debris] } = await client.query(
      `INSERT INTO junk_fields (cell_x, cell_y, x, y, amount_t, as_of, floating)
       VALUES ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), $7)
       ON CONFLICT (cell_x, cell_y) DO NOTHING RETURNING id,x,y`,
      [
        cellX,
        cellY,
        (cellX + 0.5) * JUNK_CELL_PC,
        (cellY + 0.5) * JUNK_CELL_PC,
        tons,
        nowMs,
        floating,
      ],
    );
    if (!debris) continue;
    fieldId = debris.id;
    if(source)await observe(client,'piracy','wreck:'+debris.id,nowMs,{kind:'wreck',field:debris.id,...source,wait:await waitingCost(client,source.ship,nowMs)})
    await registerDebris(client, { id: debris.id, x: Number(debris.x), y: Number(debris.y) }, nowMs);
  }
  await settleCell(client, x, y, nowMs);
}

/** Throws cargo out of a ship that hovers, stands still or is stranded. The
 * cargo scatters and is lost: no debris, no limit, no forbidden place. */
export async function dumpCargo(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  input: { resource: string; tons: number },
  opts: { nowMs?: number } = {},
): Promise<{ dumped: number }> {
  const tons = Number(input.tons);
  if (!Number.isFinite(tons) || tons <= 0) {
    throw new CommandError('not_available', notices.positiveCargoRequired);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!['hovering', 'idle', 'stranded'].includes(ship.status)) {
      throw new CommandError(
        'not_available',
        notices.jettisonCargoWhileHoveringStopped,
      );
    }
    await settleStore(client, ship, nowMs);
    const cargo: Record<string, number> = { ...(ship.cargo ?? {}) };
    const held = Number(cargo[input.resource] ?? 0);
    if (held < tons - 1e-9) {
      throw new CommandError('insufficient_resources', notices.notEnoughResourceHoldJettison);
    }
    if (held - tons < 1e-9) delete cargo[input.resource];
    else cargo[input.resource] = held - tons;
    await client.query('UPDATE ships SET cargo = $2 WHERE id = $1', [shipId, JSON.stringify(cargo)]);
    await settleStore(client, ship, nowMs);
    await rebaseShipDrain(client, { ...ship, cargo }, nowMs, 'tank');
    return { dumped: tons };
  });
}

export async function collectJunk(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; timeScale?: number; pick?: CargoPick } = {},
): Promise<{ collected: number; fieldLeftT: number }> {
  const timeScale = Math.max(opts.timeScale ?? config.TIME_SCALE, 1e-9);
  const { pick } = opts;
  return orderTransaction(pool, async (client) => {
    // The field also plans crossings and losses. Never race the worker.
    await lockTimeline(client, 'order');
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!pick && !ship.junk_collector) {
      throw new CommandError('not_available', notices.fitJunkCollectorShipFirst);
    }
    if (!['hovering', 'idle'].includes(ship.status)) {
      throw new CommandError('not_available', pick ? notices.cargoDriftBusy : notices.stopOrHoverJunkField);
    }
    const { rows: fields } = await client.query(
      `SELECT * FROM junk_fields WHERE cell_x = $1 AND cell_y = $2 FOR UPDATE`,
      [junkCellOf(Number(ship.x)), junkCellOf(Number(ship.y))],
    );
    const field = fields[0];
    const nowMs = opts.nowMs ?? gameNow();
    const cooldownMs = (JUNK_SCOOP_COOLDOWN_HOURS * 3_600_000) / timeScale;
    if (!pick && ship.last_junk_scoop && nowMs - ship.last_junk_scoop.getTime() < cooldownMs - 1) {
      throw new CommandError('not_available', notices.collectorNeeds24GameHours);
    }
    if (!field || field.as_of.getTime() > nowMs || (pick && field.id !== pick.fieldId.toLowerCase())) {
      throw new CommandError('not_available', pick ? notices.cargoDriftGone : notices.noJunkFieldHere);
    }
    const asOf = field.as_of.getTime();
    const mass = evalJunkAmount(Number(field.amount_t), asOf, nowMs, config.TIME_SCALE);
    const available = isLiveJunk(mass) ? mass : 0;
    const floating = evalFloating(field.floating, asOf, nowMs, config.TIME_SCALE);
    const key = pick?.resource ?? 'junk';
    if (pick) {
      if (!ALL_RESOURCE_IDS.includes(key) || !floating[key])
        throw new CommandError('not_available', notices.cargoDriftGone);
      await requireSupplyLine(client, ship, nowMs);
      if (ship.meeting_id || ship.line_course)
        throw new CommandError('not_available', notices.cargoDriftBusy);
    } else if (!available) throw new CommandError('not_available', notices.noJunkFieldHere);

    // In particular, never reschedule a fuel, crew or hull loss past its due edge.
    await checkDeparture(client, ship, nowMs);
    if (survivalOverdue(ship, nowMs)) throw new CommandError('not_available', notices.lifeSupportExpiredWaitDistress);
    if (evalShipHull(ship, nowMs).hp <= 1e-9 || (ship.fuel_rate_u_per_day < 0 && evalShipFuel(ship, nowMs).units <= 1e-9))
      throw new CommandError('not_available', notices.cargoDriftBusy);
    await settleStore(client, ship, nowMs);
    const hold = holdLoad(ship);
    const load = pick ? cargoIntake(key, floating[key]!, hold, pick.tons)
      : junkScoop(available, ship.accessories ?? [], hold).load;
    if (load <= 1e-9)
      throw new CommandError('not_available', pick ? notices.cargoDriftFull : notices.holdFullFreeContainerCollecting);
    if (pick) await recordSalvageReceipt(client, playerId, load, nowMs);
    const cargo = { ...hold.cargo, [key]: Number(hold.cargo[key] ?? 0) + load };
    await observe(client, 'piracy', null, nowMs, { kind: 'recovered', wait: await waitingCost(client, shipId, nowMs),
      field: field.id, ship: shipId, owner: playerId, collected: { [key]: load } });
    await client.query(
      `UPDATE ships SET cargo=$2, last_junk_scoop=coalesce($3::timestamptz, last_junk_scoop) WHERE id=$1`,
      [shipId, cargo, pick ? null : new Date(nowMs)],
    );

    const left = pick ? available : available - load;
    const remaining = pick ? afterCargoPick(field.floating, floating, key, load) : floating;
    const empty = !isLiveJunk(left) && !Object.keys(remaining).length;
    if (!pick || empty) await preservePassages(client, field, nowMs);
    if (empty) {
      await client.query('DELETE FROM junk_fields WHERE id=$1', [field.id]);
    } else if (pick) {
      await client.query('UPDATE junk_fields SET floating=$2 WHERE id=$1', [field.id, remaining]);
    } else {
      await client.query(
        'UPDATE junk_fields SET amount_t=$2, as_of=$3, floating=$4 WHERE id=$1',
        [field.id, isLiveJunk(left) ? left : 0, new Date(nowMs), floating],
      );
    }
    if (!pick) await refreshCell(client, Number(ship.x), Number(ship.y), nowMs);
    ship.cargo = cargo;
    await settleStore(client, ship, nowMs);
    await rebaseShipDrain(client, ship, nowMs, 'tank');
    // Keep the existing scoop receipt. An intact load may be smaller
    // than a hundredth of a tonne and must agree with the receipt ledger.
    return {
      collected: pick ? load : Math.round(load * 100) / 100,
      fieldLeftT: isLiveJunk(left) ? Math.round(left * 100) / 100 : 0,
    };
  });
}

export async function startClaim(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  targetId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ claimsAt: Date }> {
  const timeScale = Math.max(opts.timeScale ?? config.TIME_SCALE, 1e-9);
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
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
      `${liveSight()}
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
    return { claimsAt };
  });
}

/** A delayed click must not withdraw a subsequent attempt on the same wreck. */
export async function cancelClaim(
  pool: pg.Pool, playerId: string, shipId: string, order: { targetId: string; claimsAt: string },
): Promise<void> {
  return orderTransaction(pool, async (client) => {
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
  });
}

import { liveSight, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC } from './world.js';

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
    ${liveSight()}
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
  nowMs = gameNow(),
): Promise<{ id: string; x: number; y: number; amountT: number; floating?: ResourceBundle }[]> {
  const { rows } = await pool.query(
    `
    ${liveSight()}, here AS (
      SELECT DISTINCT floor(x / ${JUNK_CELL_PC})::int AS cell_x, floor(y / ${JUNK_CELL_PC})::int AS cell_y
        FROM ships WHERE owner_id=$1 AND status IN ('idle','hovering') AND follow_ship_id IS NULL
          AND (hull_category<>'personal' OR meeting_id IS NULL)
    )
    SELECT DISTINCT j.id, j.x, j.y, j.amount_t, j.as_of,
      j.floating, here.cell_x IS NOT NULL AS on_site
     -- Preserve the parameterised cell lookup even for overlapping scopes.
     FROM scopes s CROSS JOIN LATERAL (
      SELECT id,x,y,cell_x,cell_y,amount_t,as_of,floating FROM junk_fields j
      WHERE j.cell_x BETWEEN floor((s.x-s.radius)/${JUNK_CELL_PC})::int AND floor((s.x+s.radius)/${JUNK_CELL_PC})::int
      AND j.cell_y BETWEEN floor((s.y-s.radius)/${JUNK_CELL_PC})::int AND floor((s.y+s.radius)/${JUNK_CELL_PC})::int
      AND (j.x - s.x)^2 + (j.y - s.y)^2 <= s.radius^2
      OFFSET 0
     ) j LEFT JOIN here ON here.cell_x=j.cell_x AND here.cell_y=j.cell_y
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
    const asOf = r.as_of.getTime();
    if (asOf > nowMs) return [];
    const mass = evalJunkAmount(Number(r.amount_t), asOf, nowMs, config.TIME_SCALE);
    // A distant scope still sees the mark after a scoop. Only an
    // independent hull in the cell authorizes any goods on the wire.
    const local = r.on_site === true;
    const floating = local || !isLiveJunk(mass)
      ? evalFloating(r.floating, asOf, nowMs, config.TIME_SCALE) : {};
    const loaded = Object.keys(floating).length > 0;
    if (!isLiveJunk(mass) && !loaded) return [];
    // A live trace rounded down to the disappearance threshold would
    // show neither the hit nor the wear while the server charges both.
    const rounded = Math.round(mass * 10) / 10;
    const amountT = !isLiveJunk(mass) ? 0 : isLiveJunk(rounded) ? rounded : mass;
    return [{
      id: r.id, x: Number(r.x), y: Number(r.y), amountT,
      ...(local && loaded && { floating }),
    }];
  });
}
