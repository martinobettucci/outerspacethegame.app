/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Star harvest & Starfall”; docs/GAME_BOOK.md §22; docs/DESIGN_GUIDE.md §8.8. */
/**
 * Récolte stellaire (GB §22, DG §8.8) — le rig s'équipe à l'atelier, la
 * récolte se fait IMMOBILE (statut idle [interp annoncée : l'image canon
 * est un gréement déployé dans le vide]) à ≤ 8 pc d'une étoile du MÊME
 * type de carburant que le MOTEUR (W2 : le slot actif d'une coque typée
 * EST son type moteur — mono-type v1 pour l'héritage). Deux ledgers
 * paresseux se répondent : le réservoir de la coque monte à
 * net = rendement − entretien idle, le stock CACHÉ de l'étoile descend de
 * Σ rendements. Bords : harvest_full (réservoir plein → la récolte
 * s'arrête, annoncé) et star_supernova (stock 0 → annihilation, handler).
 * Only the flare is visible. The star's reserve is private.
 */
import { notices } from '../messages/catalogue.js';
import {
  harvestYieldPerDay,
  effectiveTankU,
  HULLS,
  type HullCategory,
  type HullSize,
} from '@atg/shared';
import type pg from 'pg';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { scheduleFlare } from '../sim/stoppedHazards.js';
import { enqueue } from '../sim/events.js';
import { holdsRig, releaseClaim } from '../sim/claimLinks.js';
import { config } from '../config.js';
import { crossingTime, evalLazy, whenReaches } from '../sim/lazy.js';
import { lockGround } from './hullLocks.js';
import { CommandError } from './planets.js';
import { shipFuelState, hoverFuelDue, evalShipFuel, rebaseShipDrain, rebaseShipHull, type ShipRow } from '../sim/shipDrain.js';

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
  return ship;
}

/** Use hull IDs only for internal joins. Show the names at the extraction
 * site without coordinates of the hull, cargo or stellar reserves. */
export function workingRigs(at: '$1' | '$4' | '$8') {
  return `SELECT h.id AS ship_id, h.harvesting_star_id AS star_id, h.name AS ship_name, h.issued_name, h.owner_id, p.display_name AS owner_name
    FROM ships h JOIN players p ON p.id=h.owner_id
    WHERE h.harvesting_star_id IS NOT NULL AND h.status='idle' AND h.harvest_rig
      AND NOT EXISTS (
        SELECT 1 FROM events e WHERE e.kind IN ('harvest_full','survival_out')
          AND e.processed_at IS NULL AND lower(e.payload->>'shipId')=h.id::text
          AND e.due_at <= ${at}::timestamptz
      )`;
}

/** Stock d'étoile ÉVALUÉ à nowMs (jamais négatif) — usage INTERNE
 * uniquement : le canon interdit toute jauge publique. */
export function evalStarFuel(star: Row, nowMs: number): number {
  const amount = Number(star.star_fuel_stock ?? 0);
  if (!star.star_fuel_as_of) return Math.max(0, amount);
  return evalLazy(
    {
      amount,
      ratePerDay: Number(star.star_fuel_rate_u_per_day ?? 0),
      asOfMs: new Date(star.star_fuel_as_of).getTime(),
    },
    nowMs,
    config.TIME_SCALE,
    { min: 0 },
  );
}

/**
 * Matérialise le stock de l'étoile à nowMs, applique un delta de taux
 * (Σ rendements des récolteurs), purge et replanifie le bord
 * star_supernova. La ligne bodies doit être verrouillée FOR UPDATE.
 */
export async function settleStarHarvest(
  client: pg.PoolClient,
  star: Row,
  nowMs: number,
  deltaRatePerDay: number,
): Promise<void> {
  const stock = evalStarFuel(star, nowMs);
  // A new order, full tank or loss of the extractor cannot unspend the
  // last unit or erase an overdue explosion.
  if(stock<=0&&Number(star.star_fuel_rate_u_per_day)<0&&deltaRatePerDay!==0)return;
  const rate = Number(star.star_fuel_rate_u_per_day ?? 0) + deltaRatePerDay;
  const clamped = Math.abs(rate) < 1e-9 ? 0 : rate;
  await client.query(
    `UPDATE bodies SET star_fuel_stock = $2, star_fuel_rate_u_per_day = $3,
        star_fuel_as_of = to_timestamp($4 / 1000.0)
     WHERE id = $1`,
    [star.id, stock, clamped, nowMs],
  );
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind = 'star_supernova'
       AND payload->>'bodyId' = $1`,
    [star.id],
  );
  await scheduleFlare(client, star, nowMs, stock, clamped);
  if (clamped < 0) {
    const at = whenReaches({ amount: stock, ratePerDay: clamped, asOfMs: nowMs }, 0, config.TIME_SCALE);
    if (at !== null) {
      await enqueue(client, 'star_supernova', crossingTime(at,nowMs), { bodyId: star.id });
    }
  }
}

/**
 * Démarre la récolte : coque IDLE, rig monté, étoile à ≤ 8 pc, MÊME type
 * de carburant (mono-type v1 [interp]), réservoir non plein, et rendement
 * NET positif (rendement − entretien idle — trop loin = le gréement ne
 * couvre pas sa propre consommation, refus explicite).
 */
export async function startHarvest(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  starId: string,
  opts: { nowMs?: number } = {},
): Promise<{ netPerDay: number; yieldPerDay: number; distancePc: number }> {
  const nowMs = opts.nowMs ?? Date.now();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await lockGround(client, { hulls: [shipId], worlds: [starId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!ship.harvest_rig) {
      throw new CommandError('not_available', notices.fitHarvestRigShipFirst);
    }
    if (ship.status !== 'idle') {
      throw new CommandError(
        'not_available',
        notices.stopOpenSpaceHarvestStarlight,
      );
    }
    if(ship.follow_ship_id||ship.transfer_target_id||(
      await client.query('SELECT 1 FROM ships WHERE transfer_target_id=$1 LIMIT 1',[ship.id])
    ).rowCount)throw new CommandError('not_available',notices.disconnectFuelLineFirst);
    if (ship.harvesting_star_id) {
      throw new CommandError('not_available', notices.shipAlreadyHarvestingStarlight);
    }
    const { rows: stars } = await client.query(
      `SELECT * FROM bodies WHERE id = $1 AND body_type = 'star' FOR UPDATE`,
      [starId],
    );
    const star = stars[0];
    if (!star) throw new CommandError('not_found', notices.starNotFound);
    const d = Math.hypot(ship.x - star.x, ship.y - star.y);
    const yieldPerDay = harvestYieldPerDay(d);
    if (yieldPerDay <= 0) {
      throw new CommandError('not_available', notices.starOutRangeMoveCloser);
    }
    const { type, units } = evalShipFuel(ship, nowMs);
    if (star.star_fuel_type !== type) {
      throw new CommandError(
        'not_available',
        notices.fuelMismatch(type, star.star_fuel_type),
      );
    }
    const netPerDay =
      yieldPerDay - await hoverFuelDue(client,ship);
    if (netPerDay <= 0) {
      throw new CommandError(
        'not_available',
        notices.shipWouldBurnAllFuel,
      );
    }
    const tankU = shipTankU(ship);
    if (units >= tankU - 1e-9) {
      throw new CommandError('not_available', notices.fuelTankAlreadyFull);
    }
    if (evalStarFuel(star, nowMs) <= 0) {
      // Étoile à sec sans supernova encore tirée : rien à pomper (le bord
      // arrive) — refus neutre, JAMAIS de jauge (canon).
      throw new CommandError('not_available', notices.rigCollectingNoFuelHere);
    }
    // Starting the pump cannot erase a previous dry interval.
    if (ship.claiming_target_id && !holdsRig(ship, units)) await releaseClaim(client, ship);
    // Coque : taux NET positif + bord harvest_full au réservoir plein.
    await client.query(
      `UPDATE ships SET harvesting_star_id = $2, fuel = $3,
          fuel_rate_u_per_day = $4, fuel_as_of = to_timestamp($5 / 1000.0)
       WHERE id = $1`,
      [shipId, starId, JSON.stringify({ [type]: units }), netPerDay, nowMs],
    );
    await client.query(
      `DELETE FROM events
       WHERE processed_at IS NULL AND kind IN ('ship_fuel_out', 'harvest_full')
         AND lower(payload->>'shipId') = $1`,
      [ship.id],
    );
    const fullAt = whenReaches(
      { amount: units, ratePerDay: netPerDay, asOfMs: nowMs },
      tankU,
      config.TIME_SCALE,
    );
    if (fullAt !== null) {
      await enqueue(client, 'harvest_full', crossingTime(fullAt,nowMs), { shipId: ship.id });
    }
    // Étoile : Σ rendements BRUTS (le drawdown ignore l'entretien).
    await settleStarHarvest(client, star, nowMs, -yieldPerDay);
    // Usure : les dégâts de proximité (d < d_safe) s'arment ICI (GB §27).
    await rebaseShipHull(
      client,
      { ...ship, harvesting_star_id: starId },
      nowMs,
    );
    await client.query('COMMIT');
    return { netPerDay, yieldPerDay, distancePc: d };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Arrête la récolte : réservoir matérialisé, retour au drain idle,
 * l'étoile récupère le rendement de cette coque. */
export async function stopHarvest(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number } = {},
): Promise<void> {
  const nowMs = opts.nowMs ?? Date.now();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!ship.harvesting_star_id) {
      throw new CommandError('not_available', notices.shipNotHarvestingStarlight);
    }
    await releaseHarvest(client, ship, nowMs);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Détache une coque de son étoile (arrêt volontaire, réservoir plein, ou
 * départ) : matérialise le réservoir, purge harvest_full, repasse le
 * drain à l'entretien idle, et rend son rendement à l'étoile. La ligne
 * ships doit être verrouillée ; s'exécute dans la transaction appelante.
 */
export async function releaseHarvest(
  client: pg.PoolClient,
  ship: ShipRow,
  nowMs: number,
  cause:'command'|'event'='command',
): Promise<void> {
  const starId = ship.harvesting_star_id as string | null;
  if (!starId) return;
  const { rows: stars } = await client.query(
    `SELECT * FROM bodies WHERE id = $1 AND body_type = 'star' FOR UPDATE`,
    [starId],
  );
  // A command may beat the worker to a tank that became full earlier.
  // Stop billing the star at the same millisecond as harvest_full. Resume
  // idle drain from there, including the intervening unattended interval.
  const asOfMs=new Date(ship.fuel_as_of).getTime();
  const fullAt=whenReaches({
    amount:shipFuelState(ship).units, ratePerDay:Number(ship.fuel_rate_u_per_day),asOfMs,
  },shipTankU(ship),config.TIME_SCALE);
  const endMs=fullAt==null?nowMs:Math.min(nowMs,crossingTime(fullAt,asOfMs).getTime());
  const star=stars[0];
  const yieldDue=star?harvestYieldPerDay(Math.hypot(ship.x-star.x,ship.y-star.y)):0;
  // Another rig may already have joined or left after this crossing.
  // Preserve its later anchor and correct only this rig's overrun.
  const lastMs=star?.star_fuel_as_of?new Date(star.star_fuel_as_of).getTime():endMs;
  const starMs=Math.max(endMs,lastMs);
  if(star&&lastMs>endMs){
    star.star_fuel_stock=evalLazy({
      amount:Number(star.star_fuel_stock),ratePerDay:yieldDue,asOfMs:endMs,
    },lastMs,config.TIME_SCALE);
  }
  if(star&&evalStarFuel(star,starMs)<=0&&Number(star.star_fuel_rate_u_per_day)<0){
    if(cause==='event')return;
    throw new CommandError('not_available',notices.awaitingTelemetryScoopCannotDisengage);
  }
  const available=evalShipFuel(ship,endMs).units;
  const bounded=Math.min(available,shipTankU(ship));
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind = 'harvest_full'
       AND lower(payload->>'shipId') = $1`,
    [ship.id],
  );
  await client.query(
    `UPDATE ships SET harvesting_star_id = NULL WHERE id = $1`,
    [ship.id],
  );
  // Réservoir : matérialisation + retour au drain idle (statut inchangé) —
  // spread EXACT (le lien vient d'être rompu : les dégâts d_safe cessent).
  await rebaseShipDrain(
    client,
    { ...ship, harvesting_star_id: null },
    endMs,
    'tank',{setUnits:bounded},
  );
  if (star) await settleStarHarvest(client,star,starMs,yieldDue);
}

/** Capacité de réservoir de la coque (u). */
function shipTankU(ship: Row): number {
  const hull=HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`];
  return effectiveTankU(hull?.tankU??0,ship.upgrades);
}

/** Instrumentation §15 : fixe le stock d'une étoile (bords replanifiés). */
export async function setStarStockForTest(
  pool: pg.Pool,
  starId: string,
  stockU: number,
  opts: { nowMs?: number } = {},
): Promise<void> {
  const nowMs = opts.nowMs ?? Date.now();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM bodies WHERE id = $1 AND body_type = 'star' FOR UPDATE`,
      [starId],
    );
    if (!rows[0]) throw new CommandError('not_found', notices.starNotFound);
    await client.query(
      `UPDATE bodies SET star_fuel_stock = $2,
          star_fuel_as_of = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [starId, Math.max(0, stockU), nowMs],
    );
    const { rows: after } = await client.query(
      `SELECT * FROM bodies WHERE id = $1`,
      [starId],
    );
    await settleStarHarvest(client, after[0]!, nowMs, 0);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
