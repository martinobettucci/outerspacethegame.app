/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies This test file verifies: docs/BACKLOG.md §P1 “Deterministic sim core”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
/**
 * Intégration file d'événements : vraie base locale, vraies migrations
 * (CLAUDE.md §15). Vérifie : enchaînement enqueue → claim → handler →
 * processed, l'exactement-une-fois sous concurrence (verrou de chronologie), et
 * l'idempotence du handler construction_complete.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;

beforeAll(async () => {
  pool = await createTestPool();
  await pool.query('DELETE FROM events');
});

afterAll(async () => {
  await pool.end();
});

async function makePlanetWithConstruction(completesAt = new Date(Date.now() - 60_000)): Promise<{
  bodyId: string;
  buildingId: string;
}> {
  const seed = `test-${randomUUID()}`;
  const { rows: owner } = await pool.query<{ id: string }>(
    `INSERT INTO players (email, password_hash, display_name, politics) VALUES ($1, 'x', 'Builder', 'industrialist') RETURNING id`,
    [seed + '@test.local'],
  );
  const { rows: bodyRows } = await pool.query<{ id: string }>(
    `INSERT INTO bodies (body_type, name, x, y, seed, size, climate, quality, tiles, owner_id)
     VALUES ('planet', 'Testworld', 100, 100, $1, 's', 'temperate', 'E', 8, $2)
     RETURNING id`,
    [seed, owner[0]!.id],
  );
  const bodyId = bodyRows[0]!.id;
  const { rows: bRows } = await pool.query<{ id: string }>(
    `INSERT INTO buildings (body_id, key, tile_index, status, completes_at)
     VALUES ($1, 'mine', 0, 'constructing', $2)
     RETURNING id`,
    [bodyId, completesAt],
  );
  // @spec docs/BACKLOG.md#O5-28. A free work, finished ten seconds ago.
  await pool.query(
    `INSERT INTO works (body_id, building_id, kind, price, total_ms, state, as_of, started_at)
     VALUES ($1, $2, 'build', '{}', 50000, 'running', now() - interval '1 minute', now() - interval '1 minute')`,
    [bodyId, bRows[0]!.id],
  );
  return { bodyId, buildingId: bRows[0]!.id };
}

describe("file d'événements (DG §1)", () => {
  it('traite un événement échu et le marque processed exactement une fois', async () => {
    // The deadline of the site is that of its event. Any other is stale (O5.35).
    const dueAt = new Date(Date.now() - 1000);
    const { buildingId } = await makePlanetWithConstruction(dueAt);
    await enqueue(pool, 'construction_complete', dueAt, {
      buildingId,
    });

    const r1 = await processDueEvents(pool, baseHandlers());
    expect(r1.processed).toBeGreaterThanOrEqual(1);

    const { rows } = await pool.query(
      'SELECT status, completes_at FROM buildings WHERE id = $1',
      [buildingId],
    );
    expect(rows[0].status).toBe('active');
    expect(rows[0].completes_at).toBeNull();

    // Re-passage : plus rien d'échu.
    const r2 = await processDueEvents(pool, baseHandlers());
    expect(r2.processed).toBe(0);
  });

  it("une échéance qui n'est plus celle du chantier ne l'achève pas", async () => {
    const { buildingId } = await makePlanetWithConstruction(new Date(Date.now() + 3_600_000));
    await enqueue(pool, 'construction_complete', new Date(Date.now() - 1000), { buildingId });
    await processDueEvents(pool, baseHandlers());
    const { rows } = await pool.query('SELECT status FROM buildings WHERE id = $1', [buildingId]);
    expect(rows[0].status).toBe('constructing');
  });

  it("un événement futur n'est pas traité", async () => {
    const { buildingId } = await makePlanetWithConstruction();
    await enqueue(
      pool,
      'construction_complete',
      new Date(Date.now() + 3_600_000),
      { buildingId },
    );
    await processDueEvents(pool, baseHandlers());
    const { rows } = await pool.query(
      'SELECT status FROM buildings WHERE id = $1',
      [buildingId],
    );
    expect(rows[0].status).toBe('constructing');
    await pool.query('DELETE FROM events WHERE processed_at IS NULL');
  });

  it("la garde métier utilise l'échéance réclamée, pas l'horloge SQL légèrement antérieure", async () => {
    const { buildingId } = await makePlanetWithConstruction();
    const dueAt = new Date(Date.now() + 60_000);
    await pool.query(
      `UPDATE buildings SET completes_at = $2 WHERE id = $1`,
      [buildingId, dueAt],
    );
    await enqueue(pool, 'construction_complete', dueAt, { buildingId });

    // Reproduit exactement le worker : son horloge Node a réclamé
    // l'événement, alors que transaction_timestamp() de PostgreSQL peut
    // précéder l'échéance de quelques microsecondes.
    const result = await processDueEvents(pool, baseHandlers(), {
      nowMs: dueAt.getTime(),
    });
    expect(result.processed).toBe(1);
    const { rows } = await pool.query(
      'SELECT status, completes_at FROM buildings WHERE id = $1',
      [buildingId],
    );
    expect(rows[0]).toMatchObject({ status: 'active', completes_at: null });
  });

  it('handler idempotent : rejouer construction_complete ne casse rien', async () => {
    // The deadline of the site is that of its event. Any other is stale (O5.35).
    const dueAt = new Date(Date.now() - 1000);
    const { buildingId } = await makePlanetWithConstruction(dueAt);
    await enqueue(pool, 'construction_complete', dueAt, {
      buildingId,
    });
    await enqueue(pool, 'construction_complete', new Date(Date.now() - 900), {
      buildingId,
    });
    const r = await processDueEvents(pool, baseHandlers());
    expect(r.processed).toBe(2);
    const { rows } = await pool.query(
      'SELECT status FROM buildings WHERE id = $1',
      [buildingId],
    );
    expect(rows[0].status).toBe('active');
  });

  it('deux processeurs concurrents ne traitent jamais deux fois le même événement', async () => {
    const { buildingId } = await makePlanetWithConstruction();
    const ids = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        enqueue(pool, 'noop', new Date(Date.now() - 1000 - i), { buildingId }),
      ),
    );
    const [a, b] = await Promise.all([
      processDueEvents(pool, baseHandlers(), { batchSize: 3 }),
      processDueEvents(pool, baseHandlers(), { batchSize: 3 }),
    ]);
    expect(a.processed + b.processed).toBe(20);
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM events
       WHERE id = ANY($1::bigint[]) AND processed_at IS NOT NULL`,
      [ids],
    );
    expect(rows[0].n).toBe(20);
  });

  it("insère un événement intermédiaire et respecte l'annulation en cours de rattrapage", async () => {
    const start = Date.now() - 3_000;
    const seen: string[] = [];
    await enqueue(pool, 'noop', new Date(start), { name: 'first' });
    const removed = await enqueue(pool, 'noop', new Date(start + 500), { name: 'cancelled' });
    await enqueue(pool, 'noop', new Date(start + 700), { name: 'third' });
    const result = await processDueEvents(pool, {
      noop: async (client, event) => {
        seen.push(String(event.payload.name));
        if (event.payload.name !== 'first') return;
        await client.query('DELETE FROM events WHERE id=$1', [removed]);
        await enqueue(client, 'noop', new Date(start + 100), { name: 'second' });
      },
    }, { nowMs: start + 800, batchSize: 10 });
    expect(result).toEqual({ processed: 3, failed: 0 });
    expect(seen).toEqual(['first', 'second', 'third']);
  });

  it('un kind sans handler reste en file et est signalé en échec', async () => {
    await pool.query('DELETE FROM events WHERE processed_at IS NULL');
    await enqueue(
      pool,
      'unknown_kind' as Parameters<typeof enqueue>[1],
      new Date(Date.now() - 1000),
      {},
    );
    const r = await processDueEvents(pool, baseHandlers());
    expect(r.failed).toBe(1);
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM events WHERE processed_at IS NULL`,
    );
    expect(rows[0].n).toBe(1);
    await pool.query('DELETE FROM events WHERE processed_at IS NULL');
  });
});
