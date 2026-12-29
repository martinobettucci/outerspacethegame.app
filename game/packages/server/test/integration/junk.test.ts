/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @verifies docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | docs/DESIGN_GUIDE.md §1 | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import {config} from "../../src/config.js";
import { evalJunkAmount, JUNK_DECAY_KEEP_PER_DAY, junkWearHpPerDay } from '@atg/shared';
import {gameDaysToRealMs} from "../../src/sim/lazy.js";
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Junk fields” and “Salvage claims”; docs/GAME_BOOK.md §6/§22; docs/DESIGN_GUIDE.md §8.8/§10.4. */
/**
 * Debris fields on a real database (GB §22, DG §10.4). Cargo thrown out is
 * lost and leaves nothing. A battle leaves a field, which thins by 1.5 % a day
 * and wears a hull in orbit. A junk collector gathers it. Refusals are direct.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { registerPlayer } from '../../src/services/players.js';
import {
  collectJunk,
  depositJunkAt,
  dumpCargo,
  visibleJunkFields,
} from '../../src/services/junk.js';
import { setShipFuelForTest } from '../../src/services/ships.js';
import {
  BASE_SKY_PC,
  PROBE_SCAN_PC,
  SHIP_SCAN_PC,
  TELESCOPE_SCOPE_PC_PER_LEVEL,
} from '../../src/services/world.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let ownerStarter = '';
let cargo = '';
let other = '';
let farX = 0;
let farY = 0;

const handlers = baseHandlers();
const scopeCfg = {
  baseSkyPc: BASE_SKY_PC,
  telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL,
  probePc: PROBE_SCAN_PC,
  shipPc: SHIP_SCAN_PC,
};

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

async function fieldAtCell(x: number, y: number) {
  const { rows } = await pool.query(
    `SELECT * FROM junk_fields WHERE cell_x = $1 AND cell_y = $2`,
    [Math.floor(x / 0.5), Math.floor(y / 0.5)],
  );
  return rows[0];
}

async function deposit(x: number, y: number, tonnes: number, nowMs = Date.now()) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await depositJunkAt(c, x, y, tonnes, nowMs);
    await c.query('COMMIT');
  } finally {
    c.release();
  }
}

async function idleAt(shipId: string, x: number, y: number, cargoObj: object) {
  await pool.query(
    `UPDATE ships SET status = 'idle', x = $2, y = $3, cargo = $4,
       docked_body_id = NULL, docked_at = NULL, hover_body_id = NULL
     WHERE id = $1`,
    [shipId, x, y, JSON.stringify(cargoObj)],
  );
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `jk-owner-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Scrapper',
    politics: 'industrialist',
    universeSeed: `jk-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `jk-other-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'FarAway',
    politics: 'mercantile',
    universeSeed: `jk-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  ownerStarter = a.spawn.starterPlanetId;
  cargo = a.spawn.cargoShipId;
  other = b.playerId;
  const { rows } = await pool.query(`SELECT x, y FROM bodies WHERE id = $1`, [
    ownerStarter,
  ]);
  // An empty cell, far from every world of these two captains.
  farX = Number(rows[0].x) + 60;
  farY = Number(rows[0].y);
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
     VALUES ($1, 'workshop', 2, 0, 'active', 0)`,
    [ownerStarter],
  );
  for (const [res, tons] of [
    ['steel_l', 50],
    ['silicon', 20],
  ] as const) {
    await pool.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (body_id, resource)
         DO UPDATE SET amount_t = $3, as_of = now()`,
      [ownerStarter, res, tons],
    );
  }
});

afterAll(async () => {
  await pool.end();
});

describe('cargo thrown out', () => {
  const drop = (tons: number, resource = 'ore', who = owner) => dumpCargo(pool, who, cargo, { resource, tons });

  it('is lost over a founding world, as often as its captain wants, and leaves no debris', async () => {
    await pool.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = docked_body_id,
         docked_body_id = NULL, cargo = '{"ore": 20}' WHERE id = $1`,
      [cargo],
    );
    const { x, y } = await ship(cargo);
    for (let i = 0; i < 7; i++) expect(await drop(2)).toEqual({ dumped: 2 });
    expect(Number((await ship(cargo)).cargo.ore)).toBeCloseTo(6, 6);
    expect(await fieldAtCell(Number(x), Number(y))).toBeUndefined();
  });

  it('adds nothing to a field already there', async () => {
    await deposit(farX, farY, 3);
    await idleAt(cargo, farX, farY, { ore: 20 });
    const before = await fieldAtCell(farX, farY);
    await drop(20);
    expect((await ship(cargo)).cargo).toEqual({});
    expect(await fieldAtCell(farX, farY)).toEqual(before);
  });

  it('refuses another captain, a missing load and an empty order', async () => {
    await idleAt(cargo, farX, farY, { ore: 5 });
    await expect(drop(1, 'ore', other)).rejects.toThrow(/do not command this ship/);
    await expect(drop(1, 'gold')).rejects.toThrow(/Not enough of this resource in the hold/);
    await expect(drop(6)).rejects.toThrow(/Not enough of this resource in the hold/);
    await expect(drop(0)).rejects.toMatchObject({ code: 'not_available' });
    expect((await ship(cargo)).cargo).toEqual({ ore: 5 });
  });
});

describe('a field of debris', () => {
  it('keeps 98.5 % of its mass after a day, and new debris joins what is left', async () => {
    const nowMs = Date.now();
    await pool.query('UPDATE junk_fields SET amount_t = 3, as_of = $3 WHERE cell_x = $1 AND cell_y = $2',
      [Math.floor(farX / 0.5), Math.floor(farY / 0.5), new Date(nowMs - Math.round(gameDaysToRealMs(1, config.TIME_SCALE)))]);
    await deposit(farX, farY, 2, nowMs);
    expect(Number((await fieldAtCell(farX, farY)).amount_t)).toBeCloseTo(3 * JUNK_DECAY_KEEP_PER_DAY + 2, 3);
  });

  it('wears a hull that stays in its cell', async () => {
    await idleAt(cargo, farX, farY, {});
    await setShipFuelForTest(pool, owner, cargo, { units: 10 });
    const f = await fieldAtCell(farX, farY);
    const s = await ship(cargo);
    // The mass at the date when the hull measured the field.
    const tons = evalJunkAmount(Number(f.amount_t), new Date(f.as_of).getTime(),
      new Date(s.hull_as_of).getTime(), config.TIME_SCALE);
    expect(Number(s.hull_wear_hp_per_day)).toBeCloseTo(-junkWearHpPerDay(tons), 6);
    expect(Number(s.hull_wear_hp_per_day)).toBeLessThan(0);
  });

  it('collector : accessoire monté (fixture pipeline — erratum 2026-07-22)', async () => {
    await pool.query(
      `UPDATE ships SET status = 'docked', docked_body_id = $2, docked_at = now(),
         x = (SELECT x FROM bodies WHERE id = $2),
         y = (SELECT y FROM bodies WHERE id = $2)
       WHERE id = $1`,
      [cargo, ownerStarter],
    );
    await pool.query(
      `UPDATE ships SET junk_collector = true, accessories = accessories || '["junk_collector"]'::jsonb WHERE id = $1`,
      [cargo],
    ); // fixture §15 — fabrication/installation/refus couverts par gear.test
    expect((await ship(cargo)).junk_collector).toBe(true);
  });

  it('scoop : min(30, champ, conteneurs libres), champ décrémenté, cooldown', async () => {
    await idleAt(cargo, farX, farY, {});
    const before = await fieldAtCell(farX, farY);
    const res = await collectJunk(pool, owner, cargo, { timeScale: 1 });
    // Cargo S : 3 conteneurs libres ⇒ scoop = min(30, champ≈5, 3) = 3.
    expect(res.collected).toBeCloseTo(3, 2);
    const s = await ship(cargo);
    expect(Number(s.cargo.junk)).toBeCloseTo(3, 2);
    const after = await fieldAtCell(farX, farY);
    expect(Number(after.amount_t)).toBeCloseTo(
      evalJunkAmount(Number(before.amount_t), new Date(before.as_of).getTime(),
        new Date(after.as_of).getTime(), config.TIME_SCALE) - 3,
      6,
    );
    await expect(collectJunk(pool, owner, cargo, { timeScale: 1 })).rejects.toThrow(
      /24 game hours between scoops/,
    );
  });

  it('cooldown écoulé (24 h-jeu ÷ timeScale) : re-scoop, soute pleine refusée', async () => {
    // À ×3 600 000, le cycle de 24 h-jeu dure 24 ms réels.
    await new Promise((r) => setTimeout(r, 40));
    await expect(
      collectJunk(pool, owner, cargo, { timeScale: 3_600_000 }),
    ).rejects.toThrow(/hold is full/);
  });
});

describe('a hull lost in a supernova', () => {
  it('leaves no debris, since only a battle does', async () => {
    const sx = farX + 9000;
    const { rows: st } = await pool.query<{ id: string }>(
      `INSERT INTO bodies (body_type, name, x, y, seed, star_class,
          star_fuel_type, star_fuel_stock, star_fuel_initial,
          star_fuel_rate_u_per_day, star_fuel_as_of, r_nova)
       VALUES ('star', $1, $2, $3, $1, 's', 'cold', 0, 1000, -1, now(), 40)
       RETURNING id`,
      [`jk-star-${run}`, sx, farY],
    );
    const { rows: victim } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
          status, fuel, cargo)
       VALUES ($1, 'cargo', 's', $2, $3, $4, 'idle', '{"cold": 5}',
          '{"ore": 5}') RETURNING id`,
      [owner, `jk-victim-${run}`, sx + 1, farY],
    );
    const client = await pool.connect();
    try {
      await enqueue(client, 'star_supernova', new Date(), { bodyId: st[0]!.id });
    } finally {
      client.release();
    }
    const { processed } = await processDueEvents(pool, handlers);
    expect(processed).toBeGreaterThan(0);
    expect(await ship(victim[0]!.id)).toBeUndefined();
    expect(await fieldAtCell(sx + 1, farY)).toBeUndefined();
  });
});

describe('visibilité : sous scope seulement', () => {
  it('le propriétaire voit son champ (vision de coque), l\'autre poche non', async () => {
    await idleAt(cargo, farX, farY, { junk: 3 });
    const mine = await visibleJunkFields(pool, owner, scopeCfg);
    expect(mine.some((f) => Math.abs(f.x - farX) < 1)).toBe(true);
    const theirs = await visibleJunkFields(pool, other, scopeCfg);
    expect(theirs.some((f) => Math.abs(f.x - farX) < 1)).toBe(false);
  });
});
