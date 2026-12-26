/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93
 * @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 | docs/EXCHANGE.md §3 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { bourseDesk } from '../../src/bourse/readings.js';
import { loadConfig } from '../../src/config.js';
import { inspectMobile } from '../../src/custody/mobile.js';
import { chartDesk } from '../../src/services/diplomacyCharts.js';
import { createSale, withdrawSale } from '../../src/services/exchange.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { postProposal } from '../../src/services/exchangeManual.js';
import { createTestPool } from './helpers.js';

/** The two starting ships carry a mark that lets the bridge translate their
 * name. Only their captain receives it: another captain reads the plain name. */
type Captain = { id: string; home: string; hauler: string };
let pool: pg.Pool;
let server: FastifyInstance;
let host: Captain, guest: Captain;
let port: string, market: string, store: string;
const run = randomUUID().slice(0, 8);

async function row(sql: string, params: unknown[] = []) {
  return (await pool.query(sql, params)).rows[0];
}

async function register(name: string): Promise<Captain> {
  const answer = await server.inject({
    method: 'POST', url: '/auth/register',
    payload: { displayName: name, email: `${name}-${run}@test.local`, password: randomUUID(), politics: 'mercantile' },
  });
  expect(answer.statusCode).toBe(201);
  const { playerId, starterPlanetId } = answer.json();
  const ship = await row("SELECT id FROM ships WHERE owner_id=$1 AND issued_name='hauler'", [playerId]);
  return { id: playerId, home: starterPlanetId, hauler: ship.id };
}

async function building(key: string, tile: number, config: object) {
  return (await row(
    `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
     VALUES($1,$2,1,$3,'active',0,$4) RETURNING id`, [port, key, tile, JSON.stringify(config)],
  )).id as string;
}

async function display(open: boolean) {
  await pool.query('UPDATE buildings SET config=$2 WHERE id=$1',
    [store, JSON.stringify({ visibility: open ? 'public' : 'private' })]);
}

beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: `issued-${run}` } });
  host = await register('Lantern');
  guest = await register('Meridian');
  port = (await row(
    `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,
                        pop_as_of,colonized_at,free_colonizer_granted)
       SELECT 'planet','Quiet Quay',x+1,y,$1,'m','temperate','B',12,$2,100,now(),now(),true
         FROM bodies WHERE id=$3 RETURNING id`, [randomUUID(), host.id, host.home],
  )).id;
  market = await building('market', 0, {});
  store = await building('warehouse', 1, { visibility: 'public' });
  await pool.query("INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'fuel_cells',1000,now())", [port]);
  await pool.query(
    `UPDATE ships SET status='docked',docked_body_id=$2,docked_at=now(),cargo='{"ore":3}' WHERE id=$1`,
    [guest.hauler, port],
  );
  await pool.query(
    `UPDATE ships SET status='warehoused',docked_body_id=$2,docked_at=now(),warehouse_id=$3,cargo='{}',survival='{}' WHERE id=$1`,
    [host.hauler, port, store],
  );
}, 120_000);

afterAll(async () => { await server.close(); await pool.end(); });

describe('The mark of a server-issued name', () => {
  it('reaches the captain of the ship on the exchange, never the host of the port', async () => {
    const own = await exchangeBoard(pool, guest.id, port);
    expect(own.ports.find((p) => p.id === port)!.ships.find((s) => s.id === guest.hauler)).toMatchObject({ name: 'First hauler', issuedName: 'hauler' });
    const seen = await exchangeBoard(pool, host.id, port);
    expect(JSON.stringify(seen.ports)).not.toContain(guest.hauler);
  });

  it('marks a stored hull for its owner and shows a visitor the plain name', async () => {
    const own = (await exchangeBoard(pool, host.id, port)).selected!.assets.find((a) => a.id === host.hauler);
    expect(own).toMatchObject({ name: 'First hauler', issuedName: 'hauler' });
    const seen = (await exchangeBoard(pool, guest.id, port)).selected!.assets.find((a) => a.id === host.hauler);
    expect(seen).toMatchObject({ name: 'First hauler' });
    expect(seen).not.toHaveProperty('issuedName');
  });

  it('leaves the mark out of a sale, stored or read', async () => {
    const lot = (await exchangeBoard(pool, host.id, port)).selected!.assets.find((a) => a.id === host.hauler)!;
    const sale = await createSale(pool, host.id, {
      marketId: market, bodyId: port, slotIndex: 0, assetId: lot.id, kind: lot.kind, bond: lot.bond,
      confirmedName: lot.name, reserveT: 0.5, resource: 'ore',
    });
    const stored = await row('SELECT to_jsonb(l)::text AS copy FROM exchange_listings l WHERE id=$1', [sale.id]);
    expect(stored.copy).toContain('First hauler');
    expect(stored.copy).not.toMatch(/issued/i);
    const seen = (await exchangeBoard(pool, guest.id, port)).selected!;
    expect(JSON.stringify(seen)).toContain(sale.id);
    expect(JSON.stringify(seen)).not.toContain('issuedName');
    await withdrawSale(pool, host.id, sale.id);
  });

  it('marks a proposal for the captain whose ship carries it', async () => {
    const id = (await row(
      "INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,'claim_rig',$2) RETURNING id", [port, store],
    )).id;
    const offer = await postProposal(pool, guest.id, {
      bodyId: port, shipId: guest.hauler, get: { kind: 'item', key: 'claim_rig', id },
      give: { kind: 'resource', key: 'ore', tons: 0.5 },
    });
    const read = async (who: Captain) =>
      (await exchangeBoard(pool, who.id, port)).proposals.find((p) => p.id === offer.id);
    expect(await read(guest)).toMatchObject({ ship: 'First hauler', issuedName: 'hauler' });
    const seen = await read(host);
    expect(seen).toMatchObject({ ship: 'First hauler' });
    expect(seen).not.toHaveProperty('issuedName');
  });

  it('marks the ships offered to load an order or a survey fee', async () => {
    expect((await bourseDesk(pool, guest.id)).ships.find((s) => s.id === guest.hauler))
      .toMatchObject({ name: 'First hauler', issuedName: 'hauler' });
    await pool.query(
      `INSERT INTO scan_reports(giver_id,guest_id,port_id,target_name,report,resource,tons,status)
       VALUES($1,$2,$3,'Quiet Quay','{"tier":4}','ore',1,'offered')`, [host.id, guest.id, port],
    );
    // The owner also reads the tank, to pay in fuel. Its type follows the star of the first world.
    const { rows: [tank] } = await pool.query('SELECT fuel, engine_type AS "fuelType" FROM ships WHERE id=$1', [guest.hauler]);
    expect((await chartDesk(pool, guest.id)).reports[0]!.ships)
      .toEqual([{ id: guest.hauler, name: 'First hauler', issuedName: 'hauler', held: 3, cargo: { ore: 3 }, ...tank }]);
    expect((await chartDesk(pool, host.id)).reports[0]!.ships).toEqual([]);
  });

  it('marks a hull ready for safekeeping and forgets a name its captain chose', async () => {
    await display(false);
    const client = await pool.connect();
    const read = async () => (await inspectMobile(client, host.id, port, Date.now())).find((v) => v.id === host.hauler);
    try {
      expect(await read()).toMatchObject({ label: 'First hauler', issuedName: 'hauler' });
      // The words alone never count: a captain may christen a ship with them.
      await client.query("UPDATE ships SET name='First hauler',issued_name=NULL WHERE id=$1", [host.hauler]);
      const chosen = await read();
      expect(chosen).toMatchObject({ label: 'First hauler' });
      expect(chosen).not.toHaveProperty('issuedName');
    } finally {
      client.release();
      await display(true);
    }
  });
});
