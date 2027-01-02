/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Stargates”; docs/GAME_BOOK.md §6; docs/DESIGN_GUIDE.md §9.3–§9.4. */
/**
 * Intégration stargates (GB §6, DG §9.3–9.4) sur vraie base : chantier au
 * stargate_yard ACTIF (coût payé — crystal_any résolu par climat, 1
 * chantier concurrent par niveau, paire unique bidirectionnelle, v1 les
 * DEUX endpoints possédés), activation par événement, traversée
 * instantanée (sortie dispersée ≤ 15 pc, capacité 1/tick/direction),
 * péage HARD depuis la soute des non-propriétaires (encaissé au stock du
 * monde d'entrée, propriétaire exempt), perte d'une extrémité par
 * supernova. Refus §10 directs.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { registerPlayer } from '../../src/services/players.js';
import {
  buildStargate,
  visibleStargates,
  setStargateToll,
  traverseStargate,
} from '../../src/services/stargates.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, readyTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let ownerStarter = '';
let cargo = '';
let other = '';
let otherStarter = '';
let secondId = '';
let thirdId = '';
let secondX = 0;
let secondY = 0;

const handlers = baseHandlers();

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

async function stock(bodyId: string, resource: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = $2`,
    [bodyId, resource],
  );
  return rows[0] ? Number(rows[0].amount_t) : 0;
}

async function ownedPlanet(name: string, dx: number): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO bodies (body_type, name, x, y, seed, size, climate, quality,
        tiles, owner_id, population)
     SELECT 'planet', $1, x + $2, y, $1, 's', 'temperate', 'F', 6, $3, 100
     FROM bodies WHERE id = $4 RETURNING id`,
    [name, dx, owner, ownerStarter],
  );
  return rows[0]!.id;
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `sg-owner-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Gatewright',
    politics: 'industrialist',
    universeSeed: `sg-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `sg-other-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Wayfarer',
    politics: 'mercantile',
    universeSeed: `sg-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  ownerStarter = a.spawn.starterPlanetId;
  cargo = a.spawn.cargoShipId;
  other = b.playerId;
  otherStarter = b.spawn.starterPlanetId;
  // Deux mondes possédés supplémentaires (l'acquisition est couverte par
  // la colonisation ; ici la règle de GATE est le sujet).
  secondId = await ownedPlanet(`sg-second-${run}`, 300);
  thirdId = await ownedPlanet(`sg-third-${run}`, 500);
  const { rows } = await pool.query(`SELECT x, y FROM bodies WHERE id = $1`, [
    secondId,
  ]);
  secondX = Number(rows[0].x);
  secondY = Number(rows[0].y);
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
     VALUES ($1, 'stargate_yard', 1, 0, 'active', 0)`,
    [ownerStarter],
  );
  for (const [res, tons] of [
    ['fuel_cells', 800],
    ['steel_h', 1_200],
    ['crystal_temperate', 400],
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

describe('chantier : yard, coût, endpoints, paire, concurrence (§10)', () => {
  it('endpoint d\'autrui refusé ; même monde refusé ; sans yard refusé', async () => {
    await expect(
      buildStargate(pool, owner, ownerStarter, otherStarter),
    ).rejects.toThrow(/must own both worlds/);
    await expect(
      buildStargate(pool, owner, ownerStarter, ownerStarter),
    ).rejects.toThrow(/two different worlds/);
    await expect(buildStargate(pool, owner, secondId, thirdId)).rejects.toThrow(
      /active stargate yard/,
    );
  });

  it('coût pris le long du chantier (250 cellules, 400 acier lourd et 100 cristal du climat)', async () => {
    const nowMs=Date.now();
    const { gateId, completesAt } = await buildStargate(
      pool,
      owner,
      ownerStarter,
      secondId,
      { timeScale: 3_600_000, nowMs }, // 48 h ≈ 48 ms
    );
    expect(gateId).toBeTruthy();
    const [frame]=await visibleStargates(pool,owner,{baseSkyPc:60,telescopePcPerLevel:200,probePc:60,shipPc:60});
    expect(frame).toMatchObject({id:gateId,status:'building',
      startedAt:new Date(nowMs).toISOString(),completesAt:completesAt.toISOString()});
    expect(completesAt.getTime()).toBeGreaterThan(Date.now() - 1000);
    expect(await stock(ownerStarter, 'fuel_cells')).toBeCloseTo(800, 3);
    expect(await stock(ownerStarter, 'steel_h')).toBeCloseTo(1200, 3);
    expect(await stock(ownerStarter, 'crystal_temperate')).toBeCloseTo(400, 3);
  });

  it('paire dupliquée refusée (les deux sens) ; concurrence 1/niveau', async () => {
    await expect(
      buildStargate(pool, owner, ownerStarter, secondId),
    ).rejects.toThrow(/gate already links/);
    // L1 = 1 chantier concurrent : un second gate depuis le même yard
    // pendant le premier chantier est refusé.
    await expect(
      buildStargate(pool, owner, ownerStarter, thirdId),
    ).rejects.toThrow(/All gate construction slots are in use/);
  });

  it('l\'événement active le gate à l\'échéance', async () => {
    await new Promise((r) => setTimeout(r, 100));
    const { processed } = await processDueEvents(pool, handlers);
    expect(processed).toBeGreaterThan(0);
    const { rows } = await pool.query(
      `SELECT status FROM stargates WHERE a_body_id = $1 AND b_body_id = $2`,
      [ownerStarter, secondId],
    );
    expect(await stock(ownerStarter, 'fuel_cells')).toBeCloseTo(550, 3);
    expect(await stock(ownerStarter, 'steel_h')).toBeCloseTo(800, 3);
    expect(await stock(ownerStarter, 'crystal_temperate')).toBeCloseTo(300, 3);
    expect(rows[0].status).toBe('active');
  });
});

describe('traversée : instantanée, dispersée, capacité, péage hard', () => {
  let gateId = '';

  beforeAll(async () => {
    const { rows } = await pool.query(
      `SELECT id FROM stargates WHERE a_body_id = $1 AND b_body_id = $2`,
      [ownerStarter, secondId],
    );
    gateId = rows[0].id;
  });

  it('le propriétaire traverse SANS péage : idle, dispersé ≤ 15 pc', async () => {
    const res = await traverseStargate(pool, owner, cargo, gateId);
    expect(res.scatterPc).toBeLessThanOrEqual(15);
    const s = await ship(cargo);
    expect(s.status).toBe('idle');
    const d = Math.hypot(Number(s.x) - secondX, Number(s.y) - secondY);
    expect(d).toBeCloseTo(res.scatterPc, 6);
    expect(d).toBeLessThanOrEqual(15);
  });

  it('capacité 1/tick/direction : retraversée immédiate refusée puis servie', async () => {
    // Retour : la coque est idle près du second monde — la re-poser en
    // survol de l'endpoint (fixture ; l'atterrissage est couvert ailleurs).
    await pool.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = $2,
         x = $3, y = $4 WHERE id = $1`,
      [cargo, secondId, secondX, secondY],
    );
    await traverseStargate(pool, owner, cargo, gateId, { tickMs: 500 });
    await pool.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = $2,
         x = $3, y = $4 WHERE id = $1`,
      [cargo, secondId, secondX, secondY],
    );
    await expect(
      traverseStargate(pool, owner, cargo, gateId, { tickMs: 500 }),
    ).rejects.toThrow(/gate is recharging/);
    await new Promise((r) => setTimeout(r, 550));
    await traverseStargate(pool, owner, cargo, gateId, { tickMs: 500 });
    expect((await ship(cargo)).status).toBe('idle');
  });

  it('péage HARD pour autrui : soute courte = refus ; payé = encaissé', async () => {
    await setStargateToll(pool, owner, gateId, { resource: 'ore', amount: 2 });
    await expect(
      setStargateToll(pool, other, gateId, { resource: 'ore', amount: 0 }),
    ).rejects.toThrow(/do not own this gate/);
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
          status, hover_body_id, fuel, cargo)
       SELECT $1, 'cargo', 's', $2, x, y, 'hovering', $3, '{"cold": 5}', '{}'
       FROM bodies WHERE id = $3 RETURNING id`,
      [other, `sg-guest-${run}`, ownerStarter],
    );
    const guest = rows[0]!.id;
    await readyTestHull(pool, guest);
    await expect(
      traverseStargate(pool, other, guest, gateId),
    ).rejects.toThrow(/Not enough cargo for the toll/);
    await pool.query(`UPDATE ships SET cargo = '{"ore": 5}' WHERE id = $1`, [
      guest,
    ]);
    const before = await stock(ownerStarter, 'ore');
    await traverseStargate(pool, other, guest, gateId);
    const g = await ship(guest);
    expect(g.status).toBe('idle');
    expect(Number(g.cargo.ore)).toBeCloseTo(3, 6);
    expect(await stock(ownerStarter, 'ore')).toBeCloseTo(before + 2, 3);
  });

  it('le vaisseau personnel d\'autrui ne traverse pas vers un monde étranger', async () => {
    const { rows } = await pool.query(
      `SELECT id FROM ships WHERE owner_id = $1 AND hull_category = 'personal'`,
      [other],
    );
    await pool.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = $2,
         docked_body_id = NULL, docked_at = NULL,
         x = (SELECT x FROM bodies WHERE id = $2),
         y = (SELECT y FROM bodies WHERE id = $2)
       WHERE id = $1`,
      [rows[0].id, ownerStarter],
    );
    await expect(
      traverseStargate(pool, other, rows[0].id, gateId),
    ).rejects.toThrow(/personal ship can travel only to your own or allied worlds/);
  });
});

/** @verifies docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
describe('a gate whose far world is lost', () => {
  const scopes = { baseSkyPc: 60, telescopePcPerLevel: 200, probePc: 60, shipPc: 60 };
  let lostGate = '';
  let frame = '';

  async function starfall(x: number, y: number, radius: number) {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO bodies (body_type, name, x, y, seed, star_class,
          star_fuel_type, star_fuel_stock, star_fuel_initial,
          star_fuel_rate_u_per_day, star_fuel_as_of, r_nova)
       VALUES ('star', $1, $2, $3, $1, 's', 'cold', 0, 1000, -1, now(), $4)
       RETURNING id`,
      [`sg-star-${randomUUID()}`, x, y, radius],
    );
    await fire(rows[0]!.id);
  }
  async function fire(star: string) {
    const client = await pool.connect();
    try {
      await enqueue(client, 'star_supernova', new Date(), { bodyId: star });
    } finally {
      client.release();
    }
    await processDueEvents(pool, handlers);
    expect((await pool.query('SELECT 1 FROM bodies WHERE id=$1', [star])).rowCount).toBe(0);
  }
  const annihilated = async (id: string) =>
    (await pool.query(`SELECT config->>'annihilated' AS ann FROM bodies WHERE id=$1`, [id])).rows[0].ann;
  const gateRow = async (id: string) =>
    (await pool.query('SELECT * FROM stargates WHERE id=$1', [id])).rows[0];
  async function hover(id: string) {
    await pool.query(
      `UPDATE ships s SET status='hovering', hover_body_id=b.id, docked_body_id=NULL,
         docked_at=NULL, x=b.x, y=b.y FROM bodies b WHERE s.id=$1 AND b.id=$2`,
      [id, ownerStarter],
    );
  }

  it('keeps the finished gate and removes the frame of the same nova', async () => {
    lostGate = (await pool.query(
      `SELECT id FROM stargates WHERE a_body_id=$1 AND b_body_id=$2`, [ownerStarter, secondId],
    )).rows[0].id;
    frame = (await pool.query(
      `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,completes_at)
       VALUES($1,$2,$3,'building',now()+interval '1 day') RETURNING id`,
      [thirdId, secondId, owner],
    )).rows[0].id;
    const client = await pool.connect();
    try {
      await enqueue(client, 'stargate_built', new Date(Date.now() + 86_400_000), { gateId: frame });
    } finally {
      client.release();
    }
    await starfall(secondX + 1, secondY, 40);
    expect(await annihilated(secondId)).toBe('true');
    expect(await gateRow(frame)).toBeUndefined();
    expect((await pool.query(
      `SELECT 1 FROM events WHERE processed_at IS NULL AND payload->>'gateId'=$1`, [frame],
    )).rowCount).toBe(0);
    expect(await gateRow(lostGate)).toMatchObject({ status: 'active', owner_id: owner });
    const seen = (await visibleStargates(pool, owner, scopes)).find((g) => g.id === lostGate);
    expect(seen).toMatchObject({ lostBodyId: secondId, admitted: true, stakeholder: true });
  });

  it('delivers a ship into open space around the lost coordinate', async () => {
    await hover(cargo);
    const res = await traverseStargate(pool, owner, cargo, lostGate, { nowMs: Date.now() + 1_000 });
    const s = await ship(cargo);
    expect(s).toMatchObject({ status: 'idle', docked_body_id: null, hover_body_id: null });
    const d = Math.hypot(Number(s.x) - secondX, Number(s.y) - secondY);
    expect(d).toBeCloseTo(res.scatterPc, 6);
    expect(d).toBeLessThanOrEqual(15);
  });

  it('still collects the toll at the living entry and refuses an empty hold', async () => {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO ships (owner_id,hull_category,hull_size,name,x,y,status,hover_body_id,fuel,cargo)
       SELECT $1,'cargo','s',$2,x,y,'hovering',id,'{"cold": 5}','{}' FROM bodies WHERE id=$3 RETURNING id`,
      [other, `sg-void-${run}`, ownerStarter],
    );
    const guest = rows[0]!.id;
    await readyTestHull(pool, guest);
    const at = { nowMs: Date.now() + 5_000 };
    await expect(traverseStargate(pool, other, guest, lostGate, at)).rejects.toThrow(/Not enough cargo for the toll/);
    await pool.query(`UPDATE ships SET cargo='{"ore": 5}' WHERE id=$1`, [guest]);
    const before = await stock(ownerStarter, 'ore');
    await traverseStargate(pool, other, guest, lostGate, at);
    expect(Number((await ship(guest)).cargo.ore)).toBeCloseTo(3, 6);
    expect(await stock(ownerStarter, 'ore')).toBeCloseTo(before + 2, 3);
  });

  it('keeps the personal craft at port, its owner included', async () => {
    const { rows } = await pool.query(
      `SELECT id FROM ships WHERE owner_id=$1 AND hull_category='personal'`, [owner],
    );
    await hover(rows[0].id);
    await expect(traverseStargate(pool, owner, rows[0].id, lostGate, { nowMs: Date.now() + 9_000 }))
      .rejects.toThrow(/far world is lost/);
    expect((await ship(rows[0].id)).status).toBe('hovering');
  });

  it('spares the gates of a founding world rounded inside its own sun', async () => {
    const { rows: [home] } = await pool.query('SELECT x,y,seed FROM bodies WHERE id=$1', [ownerStarter]);
    const { rows: [sun] } = await pool.query(
      `SELECT id,x,y FROM bodies WHERE body_type='star' AND seed=$1`,
      [String(home.seed).replace(':starter:', ':star:')],
    );
    const span = Math.hypot(home.x - sun.x, home.y - sun.y);
    const radius = span + (Number.EPSILON * (Math.abs(sun.x) + Math.abs(sun.y) + span * 4)) / 2;
    await pool.query(
      `UPDATE bodies SET r_nova=$2, star_fuel_stock=0, star_fuel_rate_u_per_day=-1 WHERE id=$1`,
      [sun.id, radius],
    );
    // The database selects the rim. Without this the case proves nothing.
    expect((await pool.query(
      `SELECT 1 FROM bodies h, bodies s WHERE h.id=$1 AND s.id=$2
         AND sqrt(power(h.x-s.x,2)+power(h.y-s.y,2))<s.r_nova`, [ownerStarter, sun.id],
    )).rowCount).toBe(1);
    const { rows: [works] } = await pool.query(
      `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,completes_at)
       VALUES($1,$2,$3,'building',now()+interval '1 day') RETURNING id`,
      [ownerStarter, otherStarter, owner],
    );
    await fire(sun.id);
    expect(await annihilated(ownerStarter)).toBeNull();
    expect(await gateRow(works.id)).toMatchObject({ status: 'building' });
    expect(await gateRow(lostGate)).toMatchObject({ status: 'active' });
  });

  it('removes the gate once neither world remains', async () => {
    const { rows: [pair] } = await pool.query(
      `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status) VALUES($1,$2,$3,'active') RETURNING id`,
      [secondId, thirdId, owner],
    );
    const { rows: [w] } = await pool.query('SELECT x,y FROM bodies WHERE id=$1', [thirdId]);
    await starfall(w.x + 1, w.y, 40);
    expect(await annihilated(thirdId)).toBe('true');
    expect(await gateRow(pair.id)).toBeUndefined();
    expect(await gateRow(lostGate)).toBeDefined();
  });
});
