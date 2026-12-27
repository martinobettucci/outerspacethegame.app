/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/SCHEMA.md §113 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refusalText, type ExchangeAsset, type RaidWorld, type RefusalDetail } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { CombatSite } from './combatFixtures.js';
import { Lane } from './flightLab.js';
import { LOCAL_STACK_MARK } from './reservation.js';

/**
 * One real refusal of the server for each family of sentences, read over HTTP. The same order is
 * sent in both languages. The client must be able to write both sentences from either reply.
 */
const lab = new Lane();
let pool: pg.Pool;
let app: FastifyInstance;
let pilot: { id: string; cookie: string; home: string };
let site: CombatSite;
let world: string;

beforeAll(async () => {
  await lab.start();
  pool = lab.db;
  app = await buildServer({
    pool,
    config: { ...config, ATG_LOCAL_REGISTRY: true, UNIVERSE_SEED: randomUUID(), DATABASE_URL: LOCAL_STACK_MARK },
  });
  const made = await register({});
  expect(made.statusCode).toBe(201);
  const session = made.cookies[0]!;
  pilot = {
    id: made.json().playerId,
    cookie: session.name + '=' + session.value,
    home: made.json().starterPlanetId,
  };
  site = new CombatSite(pool);
  world = await site.planet(pilot.id);
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const email = randomUUID() + '@test.local';
function register(change: Record<string, string>, language?: string) {
  return app.inject({
    method: 'POST',
    url: '/auth/register',
    headers: language ? { 'x-atg-language': language } : {},
    payload: { email, password: 'Refusal-Tests-123', displayName: 'Quarrier', politics: 'industrialist', ...change },
  });
}
function send(url: string, payload: object, language?: string) {
  return app.inject({
    method: 'POST',
    url,
    headers: {
      cookie: pilot.cookie,
      origin: config.CLIENT_ORIGIN,
      'x-atg-viewer': pilot.id,
      ...(language && { 'x-atg-language': language }),
    },
    payload,
  });
}

type Reply = Awaited<ReturnType<typeof send>>;
/** The page of a French player can turn English, and the reverse, without a new request. */
async function refusal(request: (language?: string) => Promise<Reply>, key: string) {
  const [older, en, fr] = [await request(), await request('en'), await request('fr')];
  for (const reply of [older, en, fr]) {
    expect(reply.statusCode).toBeGreaterThanOrEqual(400);
    expect(reply.statusCode).toBeLessThan(500);
    const { detail, message, error } = reply.json();
    expect(error).toMatch(/^[a-z_]+$/);
    expect(detail.key).toBe(key);
    expect(refusalText(detail, 'en')).toBe(en.json().message);
    expect(refusalText(detail, 'fr')).toBe(fr.json().message);
    // The logs and a page older than the key still read the English sentence.
    expect(detail.en).toBe(en.json().message);
    expect([en.json().message, fr.json().message]).toContain(message);
  }
  expect(older.json()).toEqual(en.json());
  expect(fr.json().message).not.toBe(en.json().message);
  return { detail: en.json().detail as RefusalDetail, en: en.json().message, fr: fr.json().message };
}

const custody = (id: string) => ({ hostId: id, subjectId: id, kind: 'world', requestId: randomUUID() });
const old = (table: string, column: string, id: string, days: number) =>
  pool.query(`UPDATE ${table} SET ${column}=now()-$2*interval '1 day' WHERE id=$1`, [id, days]);

describe('refusals sent with their arguments', () => {
  it('a quantity: what the first hour of the works takes and what the world holds', async () => {
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'spaceport')", [world]);
    const r = await refusal((l) => send(`/planets/${world}/build`, { building: 'spaceport', tileIndex: 5 }, l), 'notices.missingFirstHour');
    const [resource, held, needed] = r.detail.args as [string, string, string];
    expect([resource, held]).toEqual(['ore', '0.00']);
    expect(Number(needed)).toBeGreaterThan(0);
    expect(r.en).toBe(`Not enough ore for the first hour of the works (0.00/${needed} T). Bring some, then order again.`);
    expect(r.fr).toBe(`Pas assez pour la première heure des travaux · Minerai (0,00/${String(needed).replace('.', ',')} T). Apportez-en, puis redonnez l’ordre.`);
  });

  it('a shared rule of the exchange', async () => {
    const same = { getResource: 'ore', getTons: 1, giveResource: 'ore', giveTons: 1 };
    const r = await refusal((l) => send(`/planets/${world}/manual-offers`, same, l), 'checks.requestDifferent');
    expect(r.detail).not.toHaveProperty('args');
  });

  it('a reason inside a reason: the bays of a hull are full', async () => {
    const id = await site.ship(pilot.id, 'Tern', { category: 'cargo', size: 's', dock: world });
    await pool.query(`UPDATE ships SET status='warehoused',accessories='["cargo_netting"]' WHERE id=$1`, [id]);
    const r = await refusal((l) => send(`/ships/${id}/install`, { itemKey: 'cargo_l2' }, l), 'notices.fittingReason');
    expect(r.detail.args).toEqual([{ key: 'fittings.slotsFull', args: ['cargo', 1, 1] }]);
    expect(r.fr).toBe('Impossible d’installer cet article. Emplacements occupés · soute (1/1)');
  });

  it('a name: the ship of the group that lacks fuel', async () => {
    const id = await site.ship(pilot.id, 'Osprey', { hover: world, fuel: 0.001 });
    const draft = { wing: { solo: id }, goal: { kind: 'point', x: site.x + 900, y: site.y } };
    const r = await refusal((l) => send('/fleets/orders', { action: 'review', draft }, l), 'notices.fleetFuel');
    expect(r.detail.args).toEqual(['Osprey']);
    expect(r.fr).toBe('Osprey manque de carburant pour le trajet et la réserve demandée.');
  });

  it('a name before a reason with its own quantities: a ship of the fleet has no crew', async () => {
    const id = await site.ship(pilot.id, 'Gold', { hover: world, crew: 0 });
    const draft = { wing: { solo: id }, goal: { kind: 'point', x: site.x + 1, y: site.y } };
    const r = await refusal((l) => send('/fleets/orders', { action: 'review', draft }, l), 'flights.fleetMember');
    // The ship bears the name of a resource. It stays a name in both languages.
    expect(r.detail.args).toEqual(['Gold', { key: 'notices.launchCrewRequired', args: [0, 3] }]);
    expect(r.en).toBe('Gold · Crew aboard 0/3. Assign crew in the fleet before launch.');
    expect(r.fr).toBe('Gold · Équipage à bord · 0/3. Complétez-le dans Flotte avant le lancement.');
  });

  it('a raid and an occupation: the target panel and the order give the same reason', async () => {
    const host = await site.player('Host');
    const target = await site.planet(host, { starter: true });
    const id = await site.ship(pilot.id, 'Merlin', { hover: target });
    const locks = async () => {
      const read = await app.inject({ method: 'GET', url: '/combat', headers: { cookie: pilot.cookie } });
      return (read.json().targets as RaidWorld[]).find((t) => t.id === target)!;
    };
    const order = (action: 'raid' | 'occupy') => (l?: string) =>
      send('/combat/orders', { action, bodyId: target, ...(action === 'raid' ? { shipIds: [id] } : { shipId: id }) }, l);

    const bond = await refusal(order('occupy'), 'guards.initialBond');
    // A new account is protected as a whole. The panel says so before anything else.
    const covered = await locks();
    expect(covered).toMatchObject({ raidDetail: { key: 'guards.protectedColony' }, occupyDetail: { key: 'guards.protectedColony' } });
    expect(covered.raidLock).toBe(refusalText(covered.raidDetail, 'en'));

    await old('players', 'created_at', host, 400);
    expect(await locks()).toMatchObject({
      raidLock: null, raidDetail: null, occupyLock: bond.en, occupyDetail: { key: 'guards.initialBond' },
    });

    await old('bodies', 'colonized_at', target, 0);
    const grace = await refusal(order('raid'), 'guards.settlementGrace');
    const seen = await locks();
    expect(seen).toMatchObject({ raidLock: grace.en, occupyLock: grace.en });
    for (const detail of [seen.raidDetail, seen.occupyDetail]) expect(refusalText(detail, 'fr')).toBe(grace.fr);
  });

  it('a malformed order names no received value', async () => {
    const r = await refusal((l) => send('/combat/orders', { action: 'raid', bodyId: 'Zeta' }, l), 'validation.combat');
    expect(JSON.stringify(r)).not.toContain('Zeta');
  });

  it('no session', async () => {
    const r = await refusal(
      (l) => app.inject({ method: 'GET', url: '/me', headers: l ? { 'x-atg-language': l } : {} }),
      'validation.identity',
    );
    expect(r.fr).toBe('Connectez-vous pour continuer.');
  });

  it('an account that already exists', async () => {
    const r = await refusal((l) => register({}, l), 'registration.emailTaken');
    expect(JSON.stringify(r)).not.toContain(email);
  });

  it('an asset that cannot be sold: the board and the refused sale', async () => {
    const marketId = await site.building(world, 'market', 3);
    const id = await site.ship(pilot.id, 'Tern', { category: 'cargo', size: 's', dock: world, status: 'warehoused' });
    const read = await app.inject({
      method: 'GET', url: '/exchange?bodyId=' + world, headers: { cookie: pilot.cookie },
    });
    const asset = (read.json().selected.assets as ExchangeAsset[]).find((a) => a.id === id)!;
    expect(asset).toMatchObject({ kind: 'ship', blockedDetail: { key: 'notices.reserveNotPublic' } });
    const sale = {
      bodyId: world, marketId, slotIndex: 0, assetId: id, kind: 'ship', resource: 'ore', reserveT: 10, bond: 1,
    };
    const r = await refusal((l) => send('/exchange/list', sale, l), 'notices.reserveNotPublic');
    expect(asset.blocked).toBe(r.en);
  });

  it('a world that cannot hibernate, then a service closed by the hibernation', async () => {
    await old('players', 'created_at', pilot.id, 400);
    await old('bodies', 'colonized_at', world, 300);
    const pack = (id: string, l?: string) => send('/registry/custody/pack', custody(id), l);
    await refusal((l) => pack(pilot.home, l), 'worlds.home');
    const receipt = await pack(world);
    expect(receipt.statusCode).toBe(200);
    await lab.run(receipt.json().dueMs);
    const r = await refusal(
      (l) => send(`/planets/${world}/items`, { itemKey: 'cargo_l1' }, l),
      'services.production',
    );
    expect(r.fr).toBe('La production n’est pas disponible ici.');
  });

  it('a flight programme keeps the reason of its suspension', async () => {
    const { order, home } = await lab.pair();
    const id = await lab.vessel(home);
    await lab.order(id, { ...order, out: { ...order.out, floor: 9 } });
    const { blocked, blockedDetail } = await lab.step(id);
    expect(blockedDetail).toEqual({ key: 'manifest.stock', args: ['ore', 9, 1, 9] });
    expect(blocked).toBe(refusalText(blockedDetail, 'en'));
    expect(refusalText(blockedDetail, 'fr')).toBe(
      'Minerai · 9\u00a0T au port. Il faut 1\u00a0T et 9\u00a0T supplémentaires à conserver.',
    );
    await lab.stock(home, 'ore', 40);
    await lab.action(await lab.get(id), 'resume');
    expect(await lab.get(id)).toMatchObject({ blocked: null, blockedDetail: null });
  });

  it('a flight programme names the condition that is not met and its reading', async () => {
    const { order, home } = await lab.pair();
    const id = await lab.vessel(home);
    await lab.stock(home, 'ore', 40);
    await lab.order(id, { ...order, checks: [{ kind: 'stock', port: 'home', resource: 'ore', floor: 90 }] });
    const { blocked, blockedDetail } = await lab.step(id);
    expect(blockedDetail).toEqual({
      key: 'flights.unmetCheck',
      args: [{ kind: 'stock', port: 'home', resource: 'ore', floor: 90 }, { read: 'value', value: 40 }],
    });
    expect(blocked).toBe(refusalText(blockedDetail, 'en'));
    expect(blocked).toContain('at least 90');
    expect(refusalText(blockedDetail, 'fr')).toBe('Stock au port d’attache\u00a0: au moins 90 (Minerai) · 40');
  });

  it('the table refuses a detail without its key or without its sentence', async () => {
    const { rows: [row] } = await pool.query('SELECT ship_id FROM ship_programmes LIMIT 1');
    const write = (blocked: string | null, detail: unknown) =>
      pool.query('UPDATE ship_programmes SET blocked=$2,due_at=NULL,blocked_detail=$3 WHERE ship_id=$1', [
        row.ship_id, blocked, JSON.stringify(detail),
      ]);
    for (const detail of [{}, [], { key: 4 }, 'manifest.stock']) {
      await expect(write('Held', detail)).rejects.toMatchObject({ code: '23514' });
    }
    await expect(write(null, { key: 'manifest.stock' })).rejects.toMatchObject({ code: '23514' });
  });
});
