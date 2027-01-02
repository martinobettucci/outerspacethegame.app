/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §14/19 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/8 | docs/DESIGN_GUIDE.md §6 | docs/MASTER_PLAN.md §W9a */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W6; docs/BACKLOG.md §P3 “Ship hulls”; docs/GAME_BOOK.md §14; docs/DESIGN_GUIDE.md §8.2/§8.8. */
/**
 * Intégration W6 : pipeline accessoires & upgrades-items (MASTER_PLAN
 * W6, JOURNAL 2026-07-21) sur vraie base — fabrication (bâtiment hôte
 * actif, balance d'items des warehouses AD réveillée, coût payé, bord),
 * installation sur coque ENTREPOSÉE (pièce mise de côté à la commande,
 * immobilisation, retrieve refusé pendant), effets : 2 ancrages
 * (accessoire W3), réservoir ×1,5, armure ×1,6, remplacement L2→L3
 * (jamais l'inverse), autorisation §10.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { GEAR } from '@atg/shared';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { abandonWork } from '../../src/services/planets.js';
import { disassembleGear, fabricateGear, installGear, listPlanetGear, uninstallGear } from '../../src/services/gear.js';
import {
  anchorTransferFuel,
  buildProbe,
  fleet,
  refuelShip,
  retrieveShip,
  warehouseShip,
  morphShield,
} from '../../src/services/ships.js';
import { createTestPool, staffServices, studied, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let intruder = '';
let starter = '';
let haulerId = '';
let natal = 'cold';

const FAST = { timeScale: 1_000_000 };

async function drainGear(): Promise<void> {
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 60));
    await processDueEvents(pool, baseHandlers());
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM events
       WHERE processed_at IS NULL
         AND kind IN ('item_fabricated', 'item_installed', 'item_uninstalled')`,
    );
    if (rows[0].n === 0) return;
  }
  throw new Error('événements d\'items jamais tous traités');
}

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `gear-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Outfitter',
    politics: 'scientific',
    universeSeed: `gear-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  const b = await registerPlayer(pool, {
    email: `gear-x-${run}@test.local`,
    password: 'motdepasse-solide-2',
    displayName: 'Intruder',
    politics: 'militarist',
    universeSeed: `gear-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  intruder = b.playerId;
  starter = a.spawn.starterPlanetId;
  haulerId = a.spawn.cargoShipId;
  const { rows: h } = await pool.query(
    `SELECT engine_type FROM ships WHERE id = $1`,
    [haulerId],
  );
  natal = h[0].engine_type;
  // Ateliers hôtes + trésorerie (on teste les COMMANDES, pas la rareté).
  // The port gives the redeployed hull a berth.
  for (const [index, [key, level]] of ([['workshop', 2], ['shipyard', 1], ['spaceport', 1]] as const).entries()) {
    await pool.query(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       VALUES ($1, $2, $4, $3, 'active', 0)`,
      [starter, key, [0, 1, 4][index], level],
    );
  }
  await staffServices(pool, starter);
  for (const [res, qty] of [
    ['steel_l', 500],
    ['steel_h', 300],
    ['silicon', 200],
    ['gold', 60],
    ['fuel_cells', 120],
    ['ore', 400],
    [`fuel_${natal}`, 200],
  ] as const) {
    await pool.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = $3, rate_t_per_day = 0, as_of = now()`,
      [starter, res, qty],
    );
  }
  await studied(pool, starter, 'advanced_refueling_system', 'claim_rig');
});

afterAll(async () => {
  await pool.end();
});

describe('W6 — fabrication d\'items (balance AD réveillée)', () => {
  it('ten slots without a warehouse and no extra manufacturing when full', async () => {
    const inv = await listPlanetGear(pool, owner, starter);
    expect(inv.capacity).toBe(10);
    await pool.query(
      "INSERT INTO planet_items(body_id,item_key) SELECT $1,'hull_patch_kit' FROM generate_series(1,10)",
      [starter],
    );
    await expect(
      fabricateGear(pool, owner, starter, 'advanced_refueling_system', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    await pool.query("DELETE FROM planet_items WHERE body_id=$1 AND item_key='hull_patch_kit'", [starter]);
  });

  it('bâtiment hôte absent : refus (weapon_foundry pour les armes)', async () => {
    await pool.query(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       VALUES ($1, 'warehouse', 1, 2, 'active', 0)`,
      [starter],
    );
    await expect(
      fabricateGear(pool, owner, starter, 'weapon_l2', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    await expect(
      fabricateGear(pool, owner, starter, 'inconnu', FAST),
    ).rejects.toMatchObject({ code: 'not_found' });
    await expect(
      fabricateGear(pool, intruder, starter, 'advanced_refueling_system', FAST),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('atelier L1 : refus qui nomme le niveau 2 en anglais et en français (DG §5.1)', async () => {
    await pool.query(`UPDATE buildings SET level = 1 WHERE body_id = $1 AND key = 'workshop'`, [starter]);
    await expect(
      fabricateGear(pool, owner, starter, 'advanced_refueling_system', FAST),
    ).rejects.toMatchObject({
      code: 'not_available',
      refusal: { en: expect.stringContaining('workshop L2+'), fr: expect.stringContaining('N2+') },
    });
    await pool.query(`UPDATE buildings SET level = 2 WHERE body_id = $1 AND key = 'workshop'`, [starter]);
  });

  it('nominal : coût payé, bord → ligne non-fongible, inventaire honnête', async () => {
    const { rows: before } = await pool.query(
      `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'steel_l'`,
      [starter],
    );
    const r = await fabricateGear(pool, owner, starter, 'advanced_refueling_system', FAST);
    expect(r.completesAt).toBeTruthy();
    const { rows: after } = await pool.query(
      `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'steel_l'`,
      [starter],
    );
    expect(Number(after[0].amount_t)).toBeCloseTo(Number(before[0].amount_t), 6);
    await drainGear();
    const bill = await pool.query("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [starter]);
    expect(Number(before[0].amount_t) - Number(bill.rows[0].amount_t)).toBeCloseTo(30, 3);
    const inv = await listPlanetGear(pool, owner, starter);
    expect(inv.capacity).toBe(60);
    expect(inv.items).toEqual([{ itemKey: 'advanced_refueling_system', count: 1 }]);
  });
});

describe('W6 — installation sur coque ENTREPOSÉE', () => {
  it('refus hors entrepôt ; monté après warehouse + immobilisation (retrieve refusé pendant)', async () => {
    await expect(
      installGear(pool, owner, haulerId, 'advanced_refueling_system', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    await warehouseShip(pool, owner, haulerId);
    // W9a : le cargo_s naît avec la MÉTAMORPHOSE d'office sur son unique
    // slot — on ARBITRE (démontage) avant de monter le refueling system.
    await uninstallGear(pool, owner, haulerId, 'metamorphic_hull', FAST);
    await drainGear();
    // timeScale 1 : l'installation dure 12 h réelles — on observe l'état.
    await installGear(pool, owner, haulerId, 'advanced_refueling_system', {
      timeScale: 1,
    });
    const s = await ship(haulerId);
    expect(s.installing_item).toBe('advanced_refueling_system');
    // La pièce est mise de côté à la commande (la métamorphose DÉMONTÉE, elle,
    // siège en balance — on l'ignore ici).
    const inv = await listPlanetGear(pool, owner, starter);
    expect(inv.items.filter((i) => i.itemKey !== 'metamorphic_hull')).toEqual([]);
    // Immobilisée : pas de redéploiement pendant l'installation.
    await expect(retrieveShip(pool, owner, haulerId, FAST)).rejects.toMatchObject({
      code: 'not_available',
    });
    const { rows: [work] } = await pool.query(
      "SELECT id FROM works WHERE target_ship_id=$1 AND kind='install' AND closed_at IS NULL", [haulerId]);
    await abandonWork(pool, owner, starter, work.id);
    expect((await listPlanetGear(pool, owner, starter)).items).toContainEqual({ itemKey: 'advanced_refueling_system', count: 1 });
    await installGear(pool, owner, haulerId, 'advanced_refueling_system', FAST);
    await drainGear();
    const done = await ship(haulerId);
    expect(done.accessories).toEqual(['advanced_refueling_system']);
    expect(done.installing_item).toBeNull();
    // Doublon d'accessoire : refusé (slots de la coque, pas de rnd).
    await fabricateGear(pool, owner, starter, 'advanced_refueling_system', FAST);
    await drainGear();
    await expect(
      installGear(pool, owner, haulerId, 'advanced_refueling_system', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
  });

  it('upgrades : réservoir ×1,5 servi au refuel, armure ×1,6, L3 remplace L2 (jamais l\'inverse)', async () => {
    for (const key of ['fuel_l2', 'armor_l3', 'engine_l2'] as const) {
      await fabricateGear(pool, owner, starter, key, FAST);
    }
    await drainGear();
    for (const key of ['fuel_l2', 'armor_l3', 'engine_l2'] as const) {
      await installGear(pool, owner, haulerId, key, FAST);
      await drainGear();
    }
    const s = await ship(haulerId);
    expect(s.upgrades).toEqual({ fuel: 2, armor: 3, engine: 2 });
    // Même niveau / niveau inférieur : refusés.
    await fabricateGear(pool, owner, starter, 'fuel_l2', FAST);
    await drainGear();
    await expect(
      installGear(pool, owner, haulerId, 'fuel_l2', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    // Retour au quai : réservoir EFFECTIF 90 u (60 × 1,5) servi au refuel.
    await retrieveShip(pool, owner, haulerId, FAST);
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 50));
      await processDueEvents(pool, baseHandlers());
      const st = await ship(haulerId);
      if (st.status === 'docked') break;
    }
    const r = await refuelShip(pool, owner, haulerId);
    expect(r.units).toBeCloseTo(90, 1);
    const view = (await fleet(pool, owner)).find((v) => v.id === haulerId)!;
    expect(view.tankU).toBeCloseTo(90, 6);
    expect(view.hull.maxHp).toBeCloseTo(128, 6); // 80 × 1,6
    expect(view.upgrades).toEqual({ fuel: 2, armor: 3, engine: 2 });
  });

  it('erratum 2026-07-22 : un RIG installé par le pipeline écrit le booléen d\'effet et occupe un slot', async () => {
    // Le hauler (cargo_s, 1 slot accessoire) porte déjà l'advanced
    // refueling system : un rig de plus DÉBORDE les slots — refus.
    await fabricateGear(pool, owner, starter, 'claim_rig', FAST);
    await drainGear();
    await warehouseShip(pool, owner, haulerId).catch(() => undefined);
    await expect(
      installGear(pool, owner, haulerId, 'claim_rig', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    // Sur une coque L (4 slots) : l'installation écrit claim_rig = true.
    await pool.query(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
          status, docked_body_id, fuel, engine_type)
       VALUES ($1, 'cargo', 'l', 'Big Rigger',
          (SELECT x FROM bodies WHERE id = $2),
          (SELECT y FROM bodies WHERE id = $2),
          'warehoused', $2, '{"cold": 0}', 'cold')`,
      [owner, starter],
    );
    const { rows: big } = await pool.query(
      `SELECT id FROM ships WHERE name = 'Big Rigger'`,
    );
    await installGear(pool, owner, big[0].id, 'claim_rig', FAST);
    await drainGear();
    const { rows: rigged } = await pool.query(
      `SELECT claim_rig, accessories FROM ships WHERE id = $1`,
      [big[0].id],
    );
    expect(rigged[0].claim_rig).toBe(true);
    expect(rigged[0].accessories).toContain('claim_rig');
  });

  it('effet accessoire : DEUX sondes L3 ancrées (au lieu d\'une)', async () => {
    await pool.query(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
       VALUES ($1, 'probe_pad', 3, NULL, 'active', 0)`,
      [starter],
    );
    await staffServices(pool, starter);
    const { rows: pos } = await pool.query(
      `SELECT x, y FROM bodies WHERE id = $1`,
      [starter],
    );
    const x = Number(pos[0].x) + 3.3;
    const y = Number(pos[0].y) + 2.1;
    // Le hauler équipé, à l'arrêt au vide, réservoir entamé.
    await pool.query(
      `UPDATE ships SET status = 'idle', x = $2, y = $3, fuel = $4,
         docked_body_id = NULL, docked_at = NULL, hover_body_id = NULL,
         fuel_rate_u_per_day = 0, fuel_as_of = now()
       WHERE id = $1`,
      [haulerId, x, y, JSON.stringify({ [natal]: 5 })],
    );
    const probes: string[] = [];
    for (let i = 0; i < 3; i++) {
      const p = await buildProbe(pool, owner, starter, {});
      expect(p.level).toBe(3);
      await pool.query(
        `UPDATE ships SET status = 'idle', x = $2, y = $3, fuel = $4,
           docked_body_id = NULL, docked_at = NULL, hover_body_id = NULL,
           fuel_rate_u_per_day = 0, fuel_as_of = now()
         WHERE id = $1`,
        [p.probeId, x + 0.1 * (i + 1), y, JSON.stringify({ [natal]: 30 })],
      );
      probes.push(p.probeId);
    }
    // timeScale 1 : les deux premiers transferts restent EN COURS.
    await anchorTransferFuel(pool, owner, probes[0]!, {
      toShipId: haulerId,
      units: 20,
      timeScale: 1,
    });
    await anchorTransferFuel(pool, owner, probes[1]!, {
      toShipId: haulerId,
      units: 20,
      timeScale: 1,
    });
    // La 3e ancre sature (2 max avec l'accessoire).
    await expect(
      anchorTransferFuel(pool, owner, probes[2]!, {
        toShipId: haulerId,
        units: 5,
        timeScale: 1,
      }),
    ).rejects.toMatchObject({ code: 'not_available' });
  });
});

describe('W9a — métamorphose d\'office, démontage, désassemblage', () => {
  it("une coque SPAWNÉE porte la métamorphose d'office (slot occupé)", async () => {
    const c = await registerPlayer(pool, {
      email: `gear-w9-${run}@test.local`,
      password: 'motdepasse-solide-3',
      displayName: 'Fresh',
      politics: 'scientific',
      universeSeed: `gear-universe-w9-${run}`, luckPepper: LUCK_PEPPER,
    });
    const { rows } = await pool.query(
      `SELECT accessories FROM ships WHERE id = $1`,
      [c.spawn.cargoShipId],
    );
    expect(rows[0].accessories).toContain('metamorphic_hull');
  });

  it("démontage sur le Big Rigger : l'item retourne à la balance, l'adaptation s'efface, la morphose se re-gate", async () => {
    const { rows: big } = await pool.query(
      `SELECT id FROM ships WHERE name = 'Big Rigger'`,
    );
    const bigId = big[0].id;
    // Fixture : le Big Rigger (INSERT direct) reçoit la métamorphose +
    // une adaptation active.
    await pool.query(
      `UPDATE ships SET accessories = accessories || '["metamorphic_hull"]'::jsonb,
         shield_hot = true
       WHERE id = $1`,
      [bigId],
    );
    await uninstallGear(pool, owner, bigId, 'metamorphic_hull', FAST);
    await drainGear();
    const { rows: after } = await pool.query(
      `SELECT accessories, shield_hot FROM ships WHERE id = $1`,
      [bigId],
    );
    expect(after[0].accessories).not.toContain('metamorphic_hull');
    expect(after[0].shield_hot).toBe(false);
    const inv = await listPlanetGear(pool, owner, starter);
    expect(inv.items.some((i) => i.itemKey === 'metamorphic_hull')).toBe(true);
    // Sans la coque métamorphose : morphose REFUSÉE (gate W5) — la
    // coque reste entreposée, la morphose exige l'arrêt : re-docked.
    await pool.query(`UPDATE ships SET status = 'docked' WHERE id = $1`, [bigId]);
    await expect(
      morphShield(pool, owner, bigId, 'cold', FAST),
    ).rejects.toThrow(/metamorphic hull/);
  });

  it("désassemblage : l'item entreposé est détruit, 50 % du coût revient au stock", async () => {
    const { rows: before } = await pool.query(
      `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'steel_l'`,
      [starter],
    );
    const r = await disassembleGear(pool, owner, starter, 'metamorphic_hull');
    expect(r.refunded.steel_l).toBeCloseTo(10, 6); // 20 × 0,5
    const { rows: after } = await pool.query(
      `SELECT amount_t FROM planet_stock WHERE body_id = $1 AND resource = 'steel_l'`,
      [starter],
    );
    expect(Number(after[0].amount_t) - Number(before[0].amount_t)).toBeCloseTo(10, 3);
    // Plusieurs exemplaires démontés peuvent siéger : on vide, puis refus.
    for (let guard = 0; guard < 10; guard++) {
      const inv = await listPlanetGear(pool, owner, starter);
      const left = inv.items.find((i) => i.itemKey === 'metamorphic_hull');
      if (!left) break;
      await disassembleGear(pool, owner, starter, 'metamorphic_hull');
    }
    const inv = await listPlanetGear(pool, owner, starter);
    expect(inv.items.some((i) => i.itemKey === 'metamorphic_hull')).toBe(false);
    await expect(
      disassembleGear(pool, owner, starter, 'metamorphic_hull'),
    ).rejects.toMatchObject({ code: 'insufficient_resources' });
  });
});
