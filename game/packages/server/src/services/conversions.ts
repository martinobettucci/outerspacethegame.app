/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 | docs/SCHEMA.md §114 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 | docs/FLIGHT.md §9 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { abandonAboardLocked } from './orderActions.js';
import { createWorkOrder } from './workOrders.js';
import { settleStore } from './shipWorks.js';
import { orderTransaction } from './orderTransaction.js';
import { holdLoad } from './hold.js';
import { keepScan } from './planetReading.js';
import { requireLiveCrew,refreshOrbit } from './lifeSupport.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { assertShipFree, assertOffSiege } from './combatRules.js';
import { releaseClaim } from '../sim/claimLinks.js';
import { assertShipUnlisted } from './exchange.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/MASTER_PLAN.md §W9b; JOURNAL 2026-07-22 (taxonomie DÉFINITIVE : continus mobiles/gourmands, batch immobiles/efficaces). */
/**
 * W9b — ACTIFS de conversion (taxonomie définitive 2026-07-22) :
 * - CONTINUS : partout, pas de 5 %, intrants tirés de la SOUTE au fil
 *   de l'eau, carburant brûlé activement ; starvation → 0 % auto ;
 *   règlement au BORD (horizon/starvation) + pro-rata aux ajustements.
 * - BATCH : la coque reste immobile. Les intrants sortent de la
 *   soute pendant le travail. Les produits sont livrés au terme.
 */
import {
  CONVERSION_HORIZON_HOURS,
  conversionOf,
  effectiveTankU,
  finishBatch,
  ENHANCED_RATE_MULT,
  ENHANCED_SUFFIX,
  HULLS,
  isValidRunPct, kedgeFuel,
  runContinuous,
  shipScanPc,
  type HullCategory,
  type HullSize,
  type ProcessShip,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue } from '../sim/events.js';
import { SHIP_SCAN_PC } from './world.js';
import {
  converterFuel, evalShipFuel,
  evalShipHull,
  setTankBalance, rebaseShipHull,
  rebaseShipSurvival,
  type ShipRow,
} from '../sim/shipDrain.js';
import { lockGround } from './hullLocks.js';
import { CommandError } from './planets.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export interface ConversionState {
  workId?: string;
  runPct: number;
  direction: 'forward' | 'reverse';
  /** BATCH : fin de procédé (ms epoch réels) — l'immobilisation dure
   *  jusque-là. */
  processEndsAtMs?: number;
  startedAtMs: number;
  /** W9e jump_primer : durée de charge choisie (h-jeu). */
  chargeHours?: number;
  /** W9e jump_primer : boost de vitesse actif jusqu'à cet instant. */
  boostUntilMs?: number;
  /** W9e kedge_winch : cible du halage. */
  targetX?: number;
  targetY?: number;
  /** W9e kedge_winch : le reliquat du réservoir sert au halage. */
  boost?: boolean;
  /** W9e deep_scan_pulse : corps sous scan figé à l'activation. */
  targetBodyId?: string;
  /** W9e cryo_stasis_pod : réveil en cours (10 min) — toujours gelé. */
  waking?: boolean;
}

/** Un procédé BATCH court-il encore ? (garde moveShip). */
export function batchProcessRunning(ship: Row, nowMs: number): string | null {
  const conversions = (ship.conversions ?? {}) as Record<string, ConversionState>;
  for (const [itemKey, state] of Object.entries(conversions)) {
    if (state.workId || (state.processEndsAtMs && state.processEndsAtMs > nowMs)) return itemKey;
  }
  return null;
}

function tankSize(ship: Row): number {
  return effectiveTankU(
    HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`]?.tankU ?? 0,
    ship.upgrades,
  );
}

/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 */
function processShip(ship: Row, nowMs: number): ProcessShip {
  const hull = evalShipHull(ship as ShipRow, nowMs);
  const { fuel, tank } = converterFuel(ship, nowMs, tankSize(ship));
  return {
    ...holdLoad(ship),
    fuel,
    tank,
    hull: { hp: hull.hp, maxHp: hull.maxHp },
  };
}

/**
 * Règle le couru d'UN actif. CONTINU : pro-rata (intrants de soute,
 * carburant, place — starvation → 0 %). BATCH : au terme uniquement
 * (sorties créditées, immobilisation levée). Transaction appelante,
 * coque verrouillée FOR UPDATE.
 */
export async function settleConversion(
  client: pg.PoolClient,
  ship: Row,
  itemKey: string,
  nowMs: number,
  timeScale: number,
): Promise<ConversionState | null> {
  const conversions = { ...((ship.conversions ?? {}) as Record<string, ConversionState>) };
  const state = conversions[itemKey];
  const def = conversionOf(itemKey);
  if (!state || !def || state.workId) return state ?? null;

  if (def.mode === 'batch') {
    // W9e jump_primer : un BOOST expiré se nettoie au bord.
    if (!state.processEndsAtMs && state.boostUntilMs) {
      if (state.boostUntilMs <= nowMs + 1) {
        delete conversions[itemKey];
        ship.conversions = conversions;
        await client.query(`UPDATE ships SET conversions = $2 WHERE id = $1`, [
          ship.id,
          JSON.stringify(conversions),
        ]);
        return null;
      }
      return state;
    }
    if (!state.processEndsAtMs || state.processEndsAtMs > nowMs + 1) {
      return state; // procédé encore en cours : rien à régler
    }
    await settleStore(client, ship, nowMs);
    // Terme du procédé : sorties créditées.
    const before = processShip(ship, nowMs);
    const result = finishBatch(def, before);
    ship.cargo = result.cargo;
    await client.query(`UPDATE ships SET cargo = $2 WHERE id = $1`, [
      ship.id,
      JSON.stringify(result.cargo),
    ]);
    await settleStore(client, ship, nowMs);
    if ('fuel' in def.output) await setTankBalance(client,ship,nowMs,result.fuel);
    // W9e hull_patch_kit : `hp_pct` = % des HP MAX, l'excédent est perdu.
    if ('hp_pct' in def.output && before.hull.maxHp > 0) {
      ship.hull_hp = result.hp;
      ship.hull_as_of = new Date(nowMs).toISOString();
      await rebaseShipHull(client,ship,nowMs,{repairHpPerDay:Number(ship.hull_repair_hp_per_day??0)});
    }
    // W9e jump_primer : au terme de la CHARGE, le boost s'arme (durée =
    // boostDurationMult × charge ; grade enhanced ×1,5 en plus).
    if (def.charge && state.chargeHours) {
      const durMult =
        def.charge.boostDurationMult *
        (itemKey.endsWith(ENHANCED_SUFFIX) ? ENHANCED_RATE_MULT : 1);
      const boostUntilMs =
        nowMs + (state.chargeHours * durMult * 3_600_000) / timeScale;
      conversions[itemKey] = {
        runPct: 0,
        direction: 'forward',
        startedAtMs: nowMs,
        boostUntilMs,
      };
      ship.conversions = conversions;
      await client.query(`UPDATE ships SET conversions = $2 WHERE id = $1`, [
        ship.id,
        JSON.stringify(conversions),
      ]);
      await client.query(
        `DELETE FROM events
         WHERE processed_at IS NULL AND kind = 'conversion_edge'
           AND payload->>'shipId' = $1 AND payload->>'itemKey' = $2`,
        [String(ship.id), itemKey],
      );
      await enqueue(client, 'conversion_edge', new Date(boostUntilMs + 1), {
        shipId: String(ship.id),
        itemKey,
      });
      return conversions[itemKey]!;
    }
    // W9e kedge_winch : au terme, la coque est HALÉE vers la cible —
    // `pc` parsecs (boostPc en mode boost), sans carburant.
    if (def.kedge && state.targetX !== undefined && state.targetY !== undefined) {
      const sx = Number(ship.x);
      const sy = Number(ship.y);
      const dist = Math.hypot(state.targetX - sx, state.targetY - sy);
      const stepPc = state.boost ? def.kedge.boostPc : def.kedge.pc;
      if (dist > 1e-9) {
        const f = Math.min(1, stepPc / dist);
        const nx = sx + (state.targetX - sx) * f;
        const ny = sy + (state.targetY - sy) * f;
        ship.x = nx;
        ship.y = ny;
        // Any move ends a claim, exactly as a departure does (FLIGHT §22).
        if (ship.claiming_target_id) await releaseClaim(client, ship as ShipRow);
        await client.query(`UPDATE ships SET x = $2, y = $3 WHERE id = $1`, [
          ship.id,
          nx,
          ny,
        ]);
      }
    }
    // W9e deep_scan_pulse : une image datée de ce que la vue verrait (O2.42).
    if (def.scanSnapshotTier && state.targetBodyId) {
      await keepScan(client, ship.owner_id, state.targetBodyId, def.scanSnapshotTier, nowMs);
    }
    delete conversions[itemKey];
    ship.conversions = conversions;
    await client.query(`UPDATE ships SET conversions = $2 WHERE id = $1`, [
      ship.id,
      JSON.stringify(conversions),
    ]);
    await client.query(
      `DELETE FROM events
       WHERE processed_at IS NULL AND kind = 'conversion_edge'
         AND payload->>'shipId' = $1 AND payload->>'itemKey' = $2`,
      [String(ship.id), itemKey],
    );
    // W9e cryo_stasis_pod : fin de stase (ou de réveil) — la survie se
    // RÉARME (le gel est levé).
    if (def.stasis) {
      await rebaseShipSurvival(client, ship as ShipRow, nowMs, {});
      await refreshOrbit(client,ship,nowMs);
    }
    return null;
  }

  // CONTINU.
  await settleStore(client, ship, nowMs);
  const elapsedH = Math.max(0, ((nowMs - state.startedAtMs) / 3_600_000) * timeScale);
  const result = runContinuous(def, state.runPct, state.direction, elapsedH, processShip(ship, nowMs));
  if (result.processed > 0) {
    const repaired = result.outputs.some(({ key }) => key === 'hp_pct');
    if (repaired) {
      ship.hull_hp = result.hp;
      ship.hull_as_of = new Date(nowMs).toISOString();
    }
    ship.cargo = result.cargo;
    await client.query(`UPDATE ships SET cargo = $2 WHERE id = $1`, [
      ship.id,
      JSON.stringify(result.cargo),
    ]);
    await settleStore(client, ship, nowMs);
    await setTankBalance(client,ship,nowMs,result.fuel);
    if(repaired)await rebaseShipHull(client,ship,nowMs,{repairHpPerDay:Number(ship.hull_repair_hp_per_day??0)});
  }
  if (result.starved) state.runPct = 0;
  state.startedAtMs = nowMs;
  conversions[itemKey] = state;
  ship.conversions = conversions;
  await client.query(`UPDATE ships SET conversions = $2 WHERE id = $1`, [
    ship.id,
    JSON.stringify(conversions),
  ]);
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind = 'conversion_edge'
       AND payload->>'shipId' = $1 AND payload->>'itemKey' = $2`,
    [String(ship.id), itemKey],
  );
  if (state.runPct > 0) {
    await scheduleContinuousEdge(client, ship, itemKey, state, nowMs, timeScale);
  }
  return conversions[itemKey] ?? null;
}

/** CONTINU : prochaine échéance (starvation d'intrant/carburant ou
 *  horizon 24 h-jeu de matérialisation). */
async function scheduleContinuousEdge(
  client: pg.PoolClient,
  ship: Row,
  itemKey: string,
  state: ConversionState,
  nowMs: number,
  timeScale: number,
): Promise<void> {
  const def = conversionOf(itemKey);
  if (!def || def.mode !== 'continuous' || state.runPct <= 0) return;
  const rate = (def.ratePerHourAt100 * state.runPct) / 100;
  if (rate <= 0) return;
  let horizonH = CONVERSION_HORIZON_HOURS; // [TUNE]
  const input = state.direction === 'reverse' ? def.output : def.input;
  const cargo = (ship.cargo ?? {}) as Record<string, number>;
  for (const [res, perRef] of Object.entries(input)) {
    const avail = Math.max(0, cargo[res] ?? 0);
    if (perRef) horizonH = Math.min(horizonH, avail / (perRef as number) / rate);
  }
  const fuelPerH = (def.fuelUPerHourAt100 * state.runPct) / 100;
  if (fuelPerH > 0) {
    horizonH = Math.min(horizonH, converterFuel(ship, nowMs, tankSize(ship)).fuel / fuelPerH);
  }
  // W9e — bords de PLEIN des sorties spéciales (réservoir, coque).
  const outDef = state.direction === 'reverse' ? def.input : def.output;
  const fuelOutPerRef = Number((outDef as Record<string, number>).fuel ?? 0);
  if (fuelOutPerRef > 0) {
    // The trip frees place as it burns: only a faster converter fills the tank.
    const { fuel, tank, opening } = converterFuel(ship, nowMs, tankSize(ship));
    const filling = fuelOutPerRef * rate - (opening * 3_600_000) / timeScale;
    if (filling > 0) horizonH = Math.min(horizonH, Math.max(0, tank - fuel) / filling);
  }
  const hpPctPerRef = Number((outDef as Record<string, number>).hp_pct ?? 0);
  if (hpPctPerRef > 0) {
    const hull = evalShipHull(ship as ShipRow, nowMs);
    if (hull.maxHp > 0) {
      horizonH = Math.min(
        horizonH,
        Math.max(0, hull.maxHp - hull.hp) /
          ((hpPctPerRef / 100) * hull.maxHp * rate),
      );
    }
  }
  const due = new Date(nowMs + Math.max(1, (horizonH * 3_600_000) / timeScale));
  await enqueue(client, 'conversion_edge', due, {
    shipId: String(ship.id),
    itemKey,
  });
}

/**
 * Règle un CONTINU (runPct pas de 5, 0 = off) ou lance/abandonne un
 * BATCH (runPct > 0 = lancement à l'arrêt, 0 = abandon du travail).
 */
export async function setConversion(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  input: {
    itemKey: string;
    runPct: number;
    direction?: 'forward' | 'reverse';
    /** W9e jump_primer (durée de charge) / cryo enhanced (durée de
     *  stase choisie), en h-jeu. */
    hours?: number;
    /** W9e kedge_winch : cible du halage. */
    target?: { x: number; y: number };
  },
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ state: ConversionState | null }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const def = conversionOf(input.itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownActiveAccessory);
  if (!isValidRunPct(input.runPct)) {
    throw new CommandError('not_available', notices.setThrottle0100Steps);
  }
  const direction = input.direction ?? 'forward';
  if (direction === 'reverse' && (def.mode !== 'continuous' || !def.reversible)) {
    throw new CommandError('not_available', notices.accessoryCannotRunReverse);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [shipId], owner: playerId, port: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
      [shipId],
    );
    const ship: Row | undefined = rows[0];
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandShip);
    }
    requireLiveCrew(ship,nowMs);
    await assertShipFree(client, shipId);
    if (ship.follow_ship_id && input.runPct > 0 && def.mode==='batch' && (def.scanSnapshotTier || def.kedge)) {
      throw new CommandError('not_available',notices.leaveCarrierUsingPositionDependent);
    }
    await assertShipUnlisted(client, shipId);
    if (ship.docked_body_id) await assertOffSiege(client, ship.docked_body_id);
    const accessories: string[] = Array.isArray(ship.accessories)
      ? ship.accessories
      : [];
    if (!accessories.includes(input.itemKey)) {
      throw new CommandError('not_available', notices.accessoryNotInstalled);
    }
    await settleConversion(client, ship, input.itemKey, nowMs, timeScale);
    const conversions = { ...((ship.conversions ?? {}) as Record<string, ConversionState>) };
    let state: ConversionState | null = conversions[input.itemKey] ?? null;

    if (def.mode === 'batch') {
      if (input.runPct === 0) {
        if (state?.workId) {
          await abandonAboardLocked(client, ship, state.workId, nowMs);
          return { state: null };
        }
        // W9e cryo_stasis_pod : « abandonner » une stase = SE RÉVEILLER
        // (10 min, toujours gelé) ; l'autopilote (enhanced) refuse.
        if (def.stasis && state?.processEndsAtMs && state.processEndsAtMs > nowMs) {
          if (input.itemKey.endsWith(ENHANCED_SUFFIX)) {
            throw new CommandError(
              'not_available',
              notices.autopilotKeepsCrewStasisUntil,
            );
          }
          if (!state.waking) {
            const wakeEndsMs =
              nowMs + ((def.stasis.wakeMinutes / 60) * 3_600_000) / timeScale;
            state = {
              ...state,
              waking: true,
              processEndsAtMs: Math.min(state.processEndsAtMs, wakeEndsMs),
            };
            conversions[input.itemKey] = state;
            await client.query(
              `DELETE FROM events
               WHERE processed_at IS NULL AND kind = 'conversion_edge'
                 AND payload->>'shipId' = $1 AND payload->>'itemKey' = $2`,
              [shipId, input.itemKey],
            );
            await enqueue(
              client,
              'conversion_edge',
              new Date(state.processEndsAtMs! + 1),
              { shipId, itemKey: input.itemKey },
            );
          }
        } else if (state) {
          // Procédé sans intrants ou déjà payé avant le changement.
          delete conversions[input.itemKey];
          state = null;
        }
      } else {
        if (state?.workId || (state?.processEndsAtMs && state.processEndsAtMs > nowMs)) {
          throw new CommandError('not_available', notices.processAlreadyRunningWaitFinish);
        }
        // BATCH : coque À L'ARRÊT (jamais en transit).
        if (ship.status === 'transit') {
          throw new CommandError(
            'not_available',
            notices.stopHoverOrDockStarting,
          );
        }
        // W9e — paramètres et gardes des batch SPÉCIAUX.
        let processHours = def.processHours;
        const extra: Partial<ConversionState> = {};
        let price = def.input;
        let tankKey: string | undefined;
        if (def.charge) {
          const h = Number(input.hours);
          if (
            !Number.isFinite(h) ||
            h < def.charge.minHours ||
            h > def.charge.maxHours
          ) {
            throw new CommandError(
              'not_available',
              notices.chargeRange(def.charge.minHours, def.charge.maxHours),
            );
          }
          processHours = h;
          extra.chargeHours = h;
        }
        if (def.stasis && input.itemKey.endsWith(ENHANCED_SUFFIX)) {
          // L2 autopilote : la DURÉE de stase est choisie au lancement.
          const h = Number(input.hours);
          if (!Number.isFinite(h) || h < 1 || h > def.stasis.maxHours) {
            throw new CommandError(
              'not_available',
              notices.stasisRange(def.stasis.maxHours),
            );
          }
          processHours = h;
        }
        if (def.kedge) {
          if (ship.status === 'docked') {
            throw new CommandError(
              'not_available',
              notices.undockUsingWinch,
            );
          }
          const tgt = input.target;
          if (
            !tgt ||
            !Number.isFinite(tgt.x) ||
            !Number.isFinite(tgt.y)
          ) {
            throw new CommandError('not_available', notices.enterTargetCoordinatesWinch);
          }
          extra.targetX = tgt.x;
          extra.targetY = tgt.y;
          await settleStore(client, ship, nowMs);
          const tank = evalShipFuel(ship, nowMs);
          const boost = kedgeFuel(tank.type, tank.units);
          if (boost) {
            extra.boost = true;
            if (tank.units >= 1e-6) {
              price = boost;
              tankKey = Object.keys(price)[0];
            }
          }
        }
        if (def.scanSnapshotTier) {
          // Cible = corps SOUS SCAN le plus proche, figé à l'activation.
          const scanPc = shipScanPc(accessories, SHIP_SCAN_PC);
          const { rows: nearest } = await client.query(
            `SELECT id FROM bodies
             WHERE body_type = 'planet' AND owner_id IS DISTINCT FROM $1
               AND (x - $2::float)^2 + (y - $3::float)^2 <= $4::float^2
             ORDER BY (x - $2::float)^2 + (y - $3::float)^2 LIMIT 1`,
            [playerId, Number(ship.x), Number(ship.y), scanPc],
          );
          if (!nearest[0]) {
            throw new CommandError('not_available', notices.moveWithinScanRangePlanet);
          }
          extra.targetBodyId = nearest[0].id;
        }
        const payload = { shipId, itemKey: input.itemKey, ...(tankKey && { tank: tankKey }) };
        state = { runPct: 100, direction: 'forward', startedAtMs: nowMs, ...extra };
        if (Object.keys(price).length) {
          const work = await createWorkOrder(client, {
            bodyId: null, shipId, kind: 'batch', payload, totalHours: processHours, timeScale, nowMs, cost: price,
          });
          state.workId = work.orderId;
        } else {
          state.processEndsAtMs = nowMs + (processHours * 3_600_000) / timeScale;
          await enqueue(client, 'conversion_edge', new Date(state.processEndsAtMs + 1), payload);
        }
        conversions[input.itemKey] = state;
      }
    } else {
      if (input.runPct === 0) {
        delete conversions[input.itemKey];
        state = null;
      } else {
        // At rest a dry tank stops the system by itself. In flight the tank
        // is not dry, and the captain must read why its fuel is not free.
        if (ship.status === 'transit' && def.fuelUPerHourAt100 > 0 &&
            converterFuel(ship, nowMs, tankSize(ship)).fuel <= 1e-9) {
          throw new CommandError('not_available', notices.fuelPromisedNoSpare);
        }
        state = {
          runPct: input.runPct,
          direction,
          startedAtMs: nowMs,
        };
        conversions[input.itemKey] = state;
      }
    }
    ship.conversions = conversions;
    await client.query(`UPDATE ships SET conversions = $2 WHERE id = $1`, [
      shipId,
      JSON.stringify(conversions),
    ]);
    // W9e cryo : le gel (ou son maintien pendant le réveil) se reflète
    // immédiatement sur le taux de survie.
    if (def.mode === 'batch' && def.stasis) {
      await rebaseShipSurvival(client, ship as ShipRow, nowMs, {});
      await refreshOrbit(client,ship,nowMs);
    }
    if (def.mode === 'continuous') {
      await client.query(
        `DELETE FROM events
         WHERE processed_at IS NULL AND kind = 'conversion_edge'
           AND payload->>'shipId' = $1 AND payload->>'itemKey' = $2`,
        [shipId, input.itemKey],
      );
      if (state && state.runPct > 0) {
        await scheduleContinuousEdge(client, ship, input.itemKey, state, nowMs, timeScale);
      }
    }
    if (state?.workId) {
      // A receipt may announce a real alarm, but never stores a timer
      // that could complete this process without earning its inputs.
      const { rows: [job] } = await client.query('SELECT due_at FROM works WHERE id=$1', [state.workId]);
      if (job?.due_at) return { state: { ...state, processEndsAtMs: job.due_at.getTime() } };
    }
    return { state };
  });
}
