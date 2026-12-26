/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 | docs/FLIGHT.md §9 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { forecastConversion, junkScoop, totalFuelUnits } from '@atg/shared';
import { loadConfig } from '../../src/config.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { collectJunk, depositJunkAt } from '../../src/services/junk.js';
import { setConversion } from '../../src/services/conversions.js';
import { fleet, setShipFuelForTest } from '../../src/services/ships.js';
import { createTestPool, readyTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const timeScale = loadConfig(process.env).TIME_SCALE;
const hour = 3_600_000 / timeScale;
let owner: string, stranger: string, home: string;
let nowMs = Date.now();
let offset = 0;
const clock = () => ({ timeScale, nowMs });

async function settle(at: number) {
  nowMs = at;
  expect((await processDueEvents(pool, baseHandlers(timeScale), { nowMs })).failed).toBe(0);
}
async function hull(accessories: string[], cargo: object, level = 0) {
  offset += 3;
  const { rows: [row] } = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,accessories,cargo,upgrades,junk_collector)
     SELECT $1,'cargo','l','Output '||$2::int,x+$2::int,y,'idle','{"cold":100}','cold',$3,$4,$5,true FROM bodies WHERE id=$6
     RETURNING id,x,y`,
    [owner, offset, JSON.stringify(accessories), JSON.stringify(cargo), JSON.stringify(level ? { cargo: level } : {}), home],
  );
  await readyTestHull(pool, row.id);
  return row as { id: string; x: number; y: number };
}
async function view(id: string) {
  return (await fleet(pool, owner, nowMs)).find((s) => s.id === id)!;
}
/** The client reads the same fields from the fleet reply. */
async function bridge(id: string) {
  const s = await view(id);
  return { containers: s.containers, cargo: s.cargo, itemCargo: s.itemCargo,
    vehicleContainers: s.vehicleContainers ?? 0, fuel: totalFuelUnits(s.fuel), tank: s.tankU, hull: s.hull };
}
async function field(at: { x: number; y: number }, tonnes: number) {
  const client = await pool.connect();
  try { await depositJunkAt(client, Number(at.x), Number(at.y), tonnes, nowMs, owner); }
  finally { client.release(); }
}

beforeAll(async () => {
  pool = await createTestPool();
  const player = () => registerPlayer(pool, {
    email: 'output-' + randomUUID() + '@test.local', password: randomUUID(), displayName: 'Output ' + randomUUID().slice(0, 6),
    politics: 'scientific', universeSeed: randomUUID(), luckPepper: LUCK_PEPPER,
  });
  const mine = await player();
  owner = mine.playerId;
  home = mine.spawn.starterPlanetId;
  stranger = (await player()).playerId;
  nowMs = Date.now();
});
afterAll(async () => { await pool?.end(); });

describe('Output announced and settled at TIME_SCALE=' + timeScale, () => {
  it.each([[0, 22, 2], [1, 22, 22]])('settles the vat as announced with extension %s', async (level, oxygen, hydrogen) => {
    const { id } = await hull(['electrolysis_vat'], { water: 20 }, level);
    const forecast = forecastConversion('electrolysis_vat', { runPct: 100 }, await bridge(id))!;
    expect(forecast.outputs.map((o) => o.kept)).toEqual([oxygen, hydrogen]);
    const { state } = await setConversion(pool, owner, id, { itemKey: 'electrolysis_vat', runPct: 100 }, clock());
    await settle(state!.processEndsAtMs! + 1);
    expect((await view(id)).cargo).toEqual({ oxygen, hydrogen });
  });

  it('settles a continuous run as announced on a crowded hold', async () => {
    const { id } = await hull(['electrolyzer'], { water: 8, ore: 12.4 });
    const forecast = forecastConversion('electrolyzer', { runPct: 100 }, await bridge(id))!;
    expect(forecast.clipped).toBe(true);
    const start = nowMs;
    await setConversion(pool, owner, id, { itemKey: 'electrolyzer', runPct: 100 }, clock());
    await settle(start + 24 * hour + 2);
    const cargo = (await view(id)).cargo;
    for (const { key, kept } of forecast.outputs) expect(cargo[key] ?? 0, key).toBeCloseTo(kept, 5);
    expect(cargo.ore).toBe(12.4);
    expect(cargo.water).toBeUndefined();
  });

  it('announces the rest of a run already under way', async () => {
    const { id } = await hull(['cell_cracker'], { fuel_cells: 2 });
    await setShipFuelForTest(pool, owner, id, { units: 50, nowMs });
    await setConversion(pool, owner, id, { itemKey: 'cell_cracker', runPct: 100 }, clock());
    nowMs += 12 * hour;
    const { startedAtMs, runPct } = (await view(id)).conversions.cell_cracker!;
    const since = { runPct, direction: 'forward' as const, hours: (nowMs - startedAtMs) / hour };
    const forecast = forecastConversion('cell_cracker', { runPct: 100, since }, await bridge(id))!;
    expect(forecast.outputs[0]!.made).toBeCloseTo(32, 3);
    await setConversion(pool, owner, id, { itemKey: 'cell_cracker', runPct: 100 }, clock());
    expect((await view(id)).cargo.fuel_cells).toBeCloseTo(forecast.outputs[0]!.made / 40, 5);
  });

  it('caps the decompressed fuel at the effective tank', async () => {
    const { id } = await hull(['cell_decompressor'], { fuel_cells: 1 });
    const tank = (await view(id)).tankU;
    await setShipFuelForTest(pool, owner, id, { units: tank - 20, nowMs });
    expect(forecastConversion('cell_decompressor', { runPct: 100 }, await bridge(id))!.outputs[0])
      .toMatchObject({ made: 50, kept: 20 });
    const { state } = await setConversion(pool, owner, id, { itemKey: 'cell_decompressor', runPct: 100 }, clock());
    await settle(state!.processEndsAtMs! + 1);
    const units = totalFuelUnits((await view(id)).fuel);
    expect(units).toBeGreaterThan(tank - 1);
    expect(units).toBeLessThanOrEqual(tank);
  });

  it.each([[0, 24], [1, 45], [2, 45]])('collects what the bridge announces with extension %s', async (level, load) => {
    const at = await hull(['junk_collector', 'ore_hopper'], {}, level);
    await field(at, 100);
    expect(junkScoop(100, ['junk_collector', 'ore_hopper'], await bridge(at.id)).load).toBe(load);
    await expect(collectJunk(pool, stranger, at.id, clock())).rejects.toMatchObject({ code: 'forbidden' });
    expect((await collectJunk(pool, owner, at.id, clock())).collected).toBe(load);
    expect((await view(at.id)).cargo).toEqual({ junk: load });
  });

  it('tops up a part-filled junk box when every other box is taken', async () => {
    const at = await hull(['junk_collector'], { junk: 0.4, ore: 23 });
    await field(at, 50);
    expect(junkScoop(50, ['junk_collector'], await bridge(at.id)).load).toBeCloseTo(0.6);
    expect((await collectJunk(pool, owner, at.id, clock())).collected).toBeCloseTo(0.6);
    expect((await view(at.id)).cargo.junk).toBeCloseTo(1);
  });

  it('refuses a full hold and leaves the field untouched', async () => {
    const at = await hull(['junk_collector'], { ore: 24 });
    await field(at, 50);
    await expect(collectJunk(pool, owner, at.id, clock())).rejects.toMatchObject({ code: 'not_available' });
    const { rows } = await pool.query('SELECT amount_t FROM junk_fields WHERE cell_x=floor($1::float/0.5) AND cell_y=floor($2::float/0.5)', [at.x, at.y]);
    expect(Number(rows[0].amount_t)).toBeCloseTo(50);
  });
});
