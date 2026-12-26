/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/**
 * A quay that has opened stays open until the hull leaves its berth, whatever
 * the crew of the port becomes. A hull that still waits counts the crew of the
 * moment. Real services on the real tables, at the speed of the run.
 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SERVICE_FLOOR, crewNeeded, quayWaitHours, type HullSize } from '@atg/shared';
import { config } from '../../src/config.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { setBuildingSettings } from '../../src/services/planets.js';
import { fleet, landShip, transferCargo, undockShip } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

const POP = 5000;
/** Real milliseconds of one game hour. */
const HOUR = 3_600_000 / config.TIME_SCALE;
const FULL = crewNeeded('spaceport', 1, POP);
let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function port() {
  const s = new CombatSite(pool);
  const player = await s.player('Harbour master');
  const body = await s.planet(player);
  for (const r of ['water', 'food_1', 'oxygen']) await s.stock(body, r, 60);
  const quay = (await s.row(
    `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
     VALUES ($1,'spaceport',1,'active',0,0) RETURNING id`, [body]))!.id as string;
  const staff = (workforce: number) => setBuildingSettings(pool, player, body, quay, { workforce });
  const rate = async () => Number(((await s.row('SELECT service_rates FROM bodies WHERE id=$1', [body]))!
    .service_rates as Record<string, number>).spaceport ?? 1);
  /** A hull with freight, on a berth since `at`. */
  const tie = async (owner: string, at: number, size: HullSize = 'l', crew = 0) => {
    const id = await s.ship(owner, 'Bread', { category: 'cargo', size, dock: body, crew, cargo: { food_1: 2 } });
    await pool.query('UPDATE ships SET docked_at=$2 WHERE id=$1', [id, new Date(at)]);
    return id;
  };
  /** The opening a captain reads, in the fleet and at the desk of the market. */
  const shown = async (owner: string, hull: string, nowMs: number) => {
    const own = (await fleet(pool, owner, nowMs)).find((h) => h.id === hull)!.quayOpensAt;
    const desk = (await exchangeBoard(pool, owner, body, nowMs)).ports
      .find((p) => p.id === body)!.ships.find((h) => h.id === hull)!.quayOpensAt;
    expect(desk).toBe(own);
    return own === undefined ? null : Date.parse(own);
  };
  const unload = (owner: string, hull: string, nowMs: number) =>
    transferCargo(pool, owner, hull, { resource: 'food_1', tons: 1, direction: 'unload' }, { nowMs });
  return { s, player, body, staff, rate, tie, shown, unload };
}
const opening = (at: number, size: string, rate: number) => Math.ceil(at + quayWaitHours(size, rate) * HOUR);

describe('a quay that has opened', () => {
  it('stays open when a full port loses its whole crew', async () => {
    const p = await port();
    await p.staff(FULL);
    expect(await p.rate()).toBe(1);
    const at = Date.now() - 1000;
    const hull = await p.tie(p.player, at);
    expect(await p.shown(p.player, hull, at + 1)).toBeNull();

    await p.staff(0);
    expect(await p.rate()).toBeCloseTo(SERVICE_FLOOR, 12);
    // An instant at which a hull that had to wait would still be waiting.
    expect(at + 2000).toBeLessThan(opening(at, 'l', SERVICE_FLOOR));
    expect(await p.shown(p.player, hull, at + 2000)).toBeNull();
    await p.unload(p.player, hull, Date.now());
    expect((await p.s.row('SELECT cargo FROM ships WHERE id=$1', [hull]))!.cargo).toEqual({ food_1: 1 });
  });

  it('stays open, for a visitor too, when a short crew gets shorter still', async () => {
    const p = await port();
    await p.staff(Math.round(FULL / 2));
    const half = await p.rate();
    expect(half).toBeLessThan(1);
    const visitor = await p.s.player('Visitor');
    const at = Date.now() - Math.ceil(quayWaitHours('l', half) * HOUR) - 1000;
    const opened = opening(at, 'l', half);
    const own = await p.tie(p.player, at), guest = await p.tie(visitor, at);
    expect(await p.shown(p.player, own, opened)).toBeNull();

    await p.staff(0);
    expect(opened).toBeLessThan(opening(at, 'l', await p.rate()));
    expect(await p.shown(p.player, own, opened)).toBeNull();
    expect(await p.shown(visitor, guest, opened)).toBeNull();
    await p.unload(p.player, own, Date.now());
  });

  it('stays open once a stronger crew has opened it early, and across several losses', async () => {
    const p = await port();
    await p.staff(0);
    const at = Date.now() - 1000;
    const hull = await p.tie(p.player, at);
    expect(await p.shown(p.player, hull, at + 2000)).toBe(opening(at, 'l', SERVICE_FLOOR));
    await p.staff(FULL);
    await p.staff(Math.round(FULL / 2));
    await p.staff(0);
    expect(await p.shown(p.player, hull, at + 2000)).toBeNull();
    await p.unload(p.player, hull, Date.now());
  });

  it('is lost when the hull leaves its berth: the next landing waits again', async () => {
    const p = await port();
    await p.staff(FULL);
    const hull = await p.tie(p.player, Date.now() - 1000, 's', 3);
    await p.staff(0);
    await p.unload(p.player, hull, Date.now());
    await undockShip(pool, p.player, hull);
    const landed = Date.now();
    await landShip(pool, p.player, hull, { nowMs: landed, timeScale: config.TIME_SCALE });
    const opens = opening(landed, 's', await p.rate());
    expect(await p.shown(p.player, hull, landed)).toBe(opens);
    await expect(p.unload(p.player, hull, opens - 1)).rejects.toMatchObject({ code: 'not_available' });
    await p.unload(p.player, hull, opens);
  });
});

describe('a hull that still waits', () => {
  it('counts the crew of the moment, shorter or stronger', async () => {
    const p = await port();
    await p.staff(Math.round(FULL / 2));
    const half = await p.rate();
    // Tied up one real minute ahead: the wait is open at any speed of the clock.
    const at = Date.now() + 60_000;
    const hull = await p.tie(p.player, at);
    expect(await p.shown(p.player, hull, at)).toBe(opening(at, 'l', half));

    await p.staff(0);
    const later = opening(at, 'l', await p.rate());
    expect(later).toBeGreaterThan(opening(at, 'l', half));
    expect(await p.shown(p.player, hull, at)).toBe(later);
    await expect(p.unload(p.player, hull, opening(at, 'l', half)))
      .rejects.toMatchObject({ code: 'not_available' });

    await p.staff(Math.round(FULL / 2));
    expect(await p.shown(p.player, hull, at)).toBe(opening(at, 'l', half));
  });
});
