/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import {
  HULLS,
  PEOPLE_NEEDS,
  CREW_OXYGEN_PER_DAY,
  starterStores,
  watchOf,
  SURVIVAL_ALARM_FRACTION,
} from '@atg/shared';
import { auditClock, GAME_DAY_MS } from '../unit/reserveAudit.js';
import { createTestPool, humanPilot, LUCK_PEPPER } from './helpers.js';
import { config } from '../../src/config.js';
import { registerPlayer } from '../../src/services/players.js';
import { moveShip, refuelShip, provisionShip, setFleePolicy } from '../../src/services/ships.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { processDueEvents } from '../../src/sim/events.js';

it('retains the founder’s surplus at launch, alerts against the service target and loses a stranded crew only on depletion', async () => {
  const pool = await createTestPool();
  try {
    const start = Date.now(),
      seed = randomUUID(),
      scale = config.TIME_SCALE;
    const { playerId, spawn } = await registerPlayer(
      pool,
      {
        email: seed + '@test.local',
        displayName: 'Watchman',
        password: 'One-universe-123',
        politics: 'industrialist',
        universeSeed: seed, luckPepper: LUCK_PEPPER,
      },
      start,
    );
    const id = spawn.cargoShipId;
    await humanPilot(pool, id);
    const state = async () =>
      (await pool.query('SELECT owner_id,status,survival,x,y FROM ships WHERE id=$1', [id])).rows[0];
    const observed = async () => {
      const rows = await pool.query<{ kind: string; due_at: Date }>(
        `SELECT kind,due_at FROM events WHERE processed_at IS NULL
      AND payload->>'shipId'=$1 AND kind IN ('survival_low','survival_out') ORDER BY due_at`,
        [id],
      );
      expect(rows.rows.map((e) => e.kind)).toEqual(['survival_low', 'survival_out']);
      return { alarm: rows.rows[0]!.due_at.getTime(), loss: rows.rows[1]!.due_at.getTime() };
    };
    const drift = async (nowMs: number) => {
      const res = await processDueEvents(pool, baseHandlers(scale), { nowMs });
      expect(res.failed).toBe(0);
    };
    const fresh = await state();
    const granted = starterStores(watchOf(['human']));
    expect(fresh.survival).toEqual(granted);
    await expect(provisionShip(pool, playerId, id, { nowMs: start })).rejects.toMatchObject({
      code: 'not_available',
    });
    expect((await state()).survival).toEqual(granted);
    await refuelShip(pool, playerId, id, { nowMs: start, timeScale: scale });
    await setFleePolicy(pool, playerId, id, false);
    const leg = await moveShip(
      pool,
      playerId,
      id,
      { x: fresh.x + 8, y: fresh.y },
      { nowMs: start, timeScale: scale },
    );
    expect((await state()).survival).toEqual(granted);
    const planned = await observed();
    const report = auditClock({
      ...planned,
      ...granted,
      food: granted.food_2,
      start,
      scale,
      crew: 1,
      daily: PEOPLE_NEEDS.human.food,
      airRatio: CREW_OXYGEN_PER_DAY / PEOPLE_NEEDS.human.food,
      capacityDays: HULLS.cargo_s.survivalCrewDays,
      alarmFraction: SURVIVAL_ALARM_FRACTION,
    });
    expect(report.errors).toEqual([]);
    expect(((report.expectedAlarm - start) * scale) / GAME_DAY_MS).toBeCloseTo(196.5, 5);
    expect(((report.expectedLoss - start) * scale) / GAME_DAY_MS).toBeCloseTo(200, 5);
    await drift(leg.arrivesAt.getTime());
    const rebased = await observed();
    expect(Math.abs(rebased.loss - planned.loss)).toBeLessThanOrEqual(1);
    expect(Math.abs(rebased.alarm - planned.alarm)).toBeLessThanOrEqual(1);
    await drift(rebased.loss - 1);
    expect((await state()).owner_id).toBe(playerId);
    await drift(rebased.loss);
    const wreck = await state();
    expect(wreck).toMatchObject({ owner_id: null, status: 'derelict' });
    expect(wreck.survival.food_2).toBeCloseTo(0);
    expect(wreck.survival.water).toBeCloseTo(0);
    expect(wreck.survival.oxygen).toBeCloseTo(report.airLeft!, 5);
    await drift(rebased.loss + Math.ceil(GAME_DAY_MS / scale));
    expect(await state()).toEqual(wreck);
  } finally {
    await pool.end();
  }
}, 120000);
