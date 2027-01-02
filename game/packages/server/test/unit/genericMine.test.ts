/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §6.0 */
import { afterEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { BASIC_RESOURCES, GENERIC_MINE, computeRates, genericMineBlock, newWork, outlook, planetTechAvailability, refusals } from '@atg/shared';
import { evalLazy } from '../../src/sim/lazy.js';
import { storageReading } from '../../src/sim/production.js';
import { loadProductionSnapshot } from '../../src/sim/rebase.js';
import { seamAccounts } from '../../src/db/seamProof.js';
import { rollStarterPlanet } from '../../src/gen/rolls.js';
import { config } from '../../src/config.js';
import { finishSiteRepair } from '../../src/services/structureRepair.js';
import { setBuildingSettings } from '../../src/services/planets.js';
import { frenchReport } from '../../src/messages/combatMail.js';
import { projectSalvo, type SalvoSubject } from '../../src/services/combatReports.js';
import { bringWorks, finishSite, writeWorks, dayMs, type SiteWork } from '../../src/services/works.js';
import { demolitionAccount } from '../../src/services/demolitionAccount.js';

const deployed = config.TIME_SCALE;
afterEach(() => { config.TIME_SCALE = deployed; });

describe('a permanent mine', () => {
  it('draws three short seams for the choice, the two automatic sites', () => {
    expect(seamAccounts).toHaveLength(3);
    const seams = seamAccounts.map(({ email }) => {
      const seed = 'atg-dev-universe-0001:starter:' + email;
      const world = rollStarterPlanet(seed);
      expect(world.tiles).toBeGreaterThanOrEqual(10);
      expect(planetTechAvailability(seed).maxLevel.get('mine')).toBe(GENERIC_MINE.level);
      return world.deposits.find(d => d.resource === 'ore')!.initialT;
    });
    expect(seams).toEqual([1203, 1202, 1201]);
  });

  it('gives both sides of the order the same named refusal', () => {
    const site = { key: 'mine', level: 3, recipe: 'extract:gold', status: 'active' };
    const condition = { hp: 100, abandoned: false, repairDueAt: null };
    expect(genericMineBlock(site, false, false)).toBeNull();
    const reasons = [
      genericMineBlock(site, true, false), genericMineBlock(site, false, true),
      genericMineBlock({ ...site, key: 'farm' }, false, false),
      genericMineBlock({ ...site, level: 2 }, false, false),
      genericMineBlock({ ...site, status: 'constructing' }, false, false),
      genericMineBlock({ ...site, recipe: GENERIC_MINE.recipe }, false, true),
      genericMineBlock({ ...site, condition: { ...condition, hp: 0 } }, false, false),
      genericMineBlock({ ...site, condition: { ...condition, abandoned: true } }, false, false),
      genericMineBlock({ ...site, condition: { ...condition, repairDueAt: 1 } }, false, false),
    ] as const;
    expect(reasons).toEqual(['noDepositsOrTraceExtraction', 'genericMineTaken', 'genericMineOnly',
      'genericMineLevel', 'siteBeActiveFreeStructural', 'alreadyGenericMine', 'genericMineRuined',
      'genericMineRuined', 'repairsAreProgress']);
    for (const reason of reasons) {
      const refusal = refusals.notices[reason!];
      expect(refusal.fr).not.toEqual(refusal.en);
    }
  });

  it.each([1, 3600])('keeps the paid instant when the clock crosses a stop and the end at ×%i', speed => {
    config.TIME_SCALE = speed;
    const day = dayMs();
    const work: SiteWork = { ...newWork(GENERIC_MINE.cost, 3 * day, 'job'), kind: 'generic',
      buildingId: 'site', asOfMs: 0, turnAtMs: 0, wasRunning: false, startedAtMs: 0, toldAtMs: null, endsAtMs: null };
    const stock = { ore: 48, carbon: 24, silicon: 12 };
    const store = { stock, base: { silicon: 2 }, kept: {} };
    const due = outlook([work], store, day).get('job')!.endMs!;
    expect(due).toBe(6 * day);
    const lines = Object.fromEntries(Object.entries(stock).map(([key, amount]) =>
      [key, { amount, ratePerDay: key === 'silicon' ? 2 : 0, asOfMs: 0 }]));
    const [before] = bringWorks([work], lines, {}, {}, due - 1);
    expect(before!.doneMs).toBeLessThan(before!.totalMs);
    const [late] = bringWorks([work], lines, {}, {}, due + day);
    expect(late).toMatchObject({ doneMs: work.totalMs, paidAtMs: due });
  });

  it.each([1, 3600])('reads the new flows at the due instant before the worker runs at ×%i', async speed => {
    config.TIME_SCALE = speed;
    const day = dayMs(), end = 3 * day, epoch = new Date(0);
    let workforce = 175;
    // A read-only snapshot, still holding the concession on disk. A second
    // site needs lithium, supplied only by the mine when it comes on line.
    const order = (id: string, cost: Parameters<typeof newWork>[0], ms: number) => ({
      id, building_id: id, price: newWork(cost, ms).price, total_ms: ms, done_ms: 0,
      as_of: epoch, started_at: epoch, turn_at: new Date(end), told_at: null, prepaid: false,
    });
    const account = [
      { ...order('mine', GENERIC_MINE.cost, end), kind: 'generic', state: 'running', waiting_for: [], completes_at: new Date(end) },
      { ...order('shop', { lithium: 2 }, 2 * day), kind: 'build', state: 'waiting', waiting_for: ['lithium'], completes_at: null },
    ];
    const rows = (sql: string) => {
      if (sql.includes('FROM bodies')) return [{ id: 'W', owner_id: 'P', size: 's', quality: 'B', climate: 'temperate',
        population: 1000, pop_children: 0, pop_seniors: 0, awaiting_founders: false }];
      if (sql.includes('FROM planet_stock')) return Object.entries(GENERIC_MINE.cost).map(([resource, tonnes]) => ({
        resource, amount_t: 90, rate_t_per_day: -tonnes / 3, as_of: epoch,
      }));
      if (sql.includes('FROM deposits')) return [{ resource: 'ore', initial_t: 1000, amount_t: 900, rate_t_per_day: 0, as_of: epoch }];
      if (sql.includes('FROM buildings')) return [{ id: 'mine', key: 'mine', level: 3, status: 'constructing',
        recipe: 'extract:ore', run_pct: 100, workforce, config: { genericMine: true }, staffed_at: epoch }];
      if (sql.includes('FROM works')) return account;
      if (/FROM (sleeping_worlds|ships|npcs|port_receipts)/.test(sql)) return [];
      throw Error('Unexpected query ' + sql);
    };
    const reader = { query: async (sql: string) => ({ rows: rows(sql) }) } as unknown as pg.PoolClient;
    const at = (ms: number) => loadProductionSnapshot(reader, 'W', ms);
    const before = (await at(end - 1))!;
    expect(before.rates.industries).toHaveLength(0);
    expect(before.works.works).toHaveLength(2);
    expect(before.shift?.assigned).toBe(workforce);
    expect(before.buildings[0]?.workforce).toBe(workforce);
    expect(before.idle[0]).toMatchObject({ recipe: GENERIC_MINE.recipe, workforce: 0 });
    const now = (await at(end))!;
    expect(now.buildings[0]).toMatchObject({ status: 'active', recipe: GENERIC_MINE.recipe, workforce: 0 });
    expect(now.shift?.assigned).toBe(0);
    expect(now.shift?.posts[0]?.staffedDays).toBeUndefined();
    expect(now.works.works).toHaveLength(1);
    expect(now.stocks.ore).toBeCloseTo(42, 8);
    expect(now.stocks.lithium ?? 0).toBe(0);
    for (const resource of BASIC_RESOURCES)
      expect(now.rates.flows).toContainEqual({ source: { kind: 'building', id: 'mine' }, resource, made: true, tPerDay: 2 });
    const later = (await at(end + day))!;
    expect(later.stocks.ore).toBeCloseTo(44, 8);
    expect(later.stocks.lithium).toBeCloseTo(1, 8);
    expect(later.stocks.uranium).toBeCloseTo(2, 8);
    expect(later.deposits.ore).toBe(900);
    expect(later.works.works[0]).toMatchObject({ id: 'shop', state: 'running', doneMs: day });

    workforce = 0;
    for (const ms of [end, end + day]) {
      const empty = (await at(ms))!;
      const staffed = ms === end ? now : later;
      expect(empty.buildings[0]).toMatchObject({ workforce: 0, status: 'active', recipe: GENERIC_MINE.recipe });
      expect(empty.rates).toEqual(staffed.rates);
      expect(empty.stocks).toEqual(staffed.stocks);
      expect(empty.deposits).toEqual(staffed.deposits);
      expect(empty.works.works).toEqual(staffed.works.works);
    }
  });

  it('rejects a direct assignment before changing the run setting or reading free adults', async () => {
    const issued: string[] = [];
    const client = {
      on() {}, removeListener() {}, release() {},
      async query(sql: string) {
        issued.push(sql);
        if (sql.includes('FROM bodies') && sql.includes('FOR UPDATE')) return { rows: [{ owner_id: 'P' }] };
        if (sql.includes('FROM buildings')) {
          expect(sql).toContain('recipe');
          return { rows: [{ key: 'mine', recipe: GENERIC_MINE.recipe, workforce: 0, run_pct: 100 }] };
        }
        return { rows: [] };
      },
    };
    const pool = { connect: async () => client } as unknown as pg.Pool;
    await expect(setBuildingSettings(pool, 'P', 'W', 'M', { workforce: 1, runPct: 0 }, 100))
      .rejects.toMatchObject({ code: 'workforce_invalid', refusal: { key: 'notices.autonomousMine' } });
    expect(issued.at(-1)).toBe('ROLLBACK');
    expect(issued.join(' ')).not.toMatch(/UPDATE buildings|FROM planet_stock/i);
  });

  it.each(['generic', 'build', 'level'])('writes the receipt and releases only a completed conversion (%s)', async kind => {
    const writes: string[] = [];
    const client = { async query(sql: string, values: unknown[]) {
      if (sql.includes('DELETE FROM works')) return { rows: [{ id: 'W', kind, price: {} }] };
      if (sql.includes('SELECT key,level,config')) return { rows: [{ key: 'mine', level: 3, config: { investedPaid: {} } }] };
      if (sql.includes('UPDATE buildings')) {
        writes.push(sql);
        expect(values[6]).toBe(kind === 'generic' ? GENERIC_MINE.recipe : null);
      }
      return { rows: [] };
    } } as unknown as pg.PoolClient;
    expect(await finishSite(client, 'M', new Date(0))).toBe('mine');
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatch(/workforce\s*=\s*CASE WHEN \$7::text IS NOT NULL THEN 0 ELSE workforce END/i);
  });

  it.each([1, 3600])('keeps real stops with no posts and lets a damaged site run at ×%i', async speed => {
    config.TIME_SCALE = speed;
    const at = new Date(0);
    const read = async (change: object) => {
      const client = { async query(sql: string) {
        if (sql.includes('FROM bodies')) return { rows: [{ id: 'W', owner_id: 'P', size: 's',
          climate: 'temperate', quality: 'B', population: 1000, awaiting_founders: false }] };
        if (sql.includes('FROM buildings')) return { rows: [{ id: 'M', key: 'mine', level: 3, status: 'active',
          recipe: GENERIC_MINE.recipe, workforce: 0, run_pct: 100, combat_hp: 10, ...change }] };
        return { rows: [] };
      } } as unknown as pg.PoolClient;
      return (await loadProductionSnapshot(client, 'W', 1))!;
    };
    expect((await read({})).rates.industries[0]).toMatchObject({ limiting: 'ok', effBatchesPerDay: 24 });
    for (const stop of [{ combat_hp: 0 }, { abandoned_at: at }, { repair_due_at: at },
      { status: 'demolishing' }, { status: 'occupied' }, { status: 'constructing' }, { run_pct: 0 }]) {
      const snap = await read(stop);
      expect(snap.rates.industries[0]?.effBatchesPerDay ?? 0).toBe(0);
      expect(snap.rates.industries[0]?.limiting).not.toBe('no_team');
    }
  });

  it.each([1, 3600])('restarts every outlet at a saved repair alarm with no work order at ×%i', async speed => {
    config.TIME_SCALE = speed;
    const dueAt = new Date(86_400_000 / speed);
    let repairing = true;
    const stocks = new Map<string, number>();
    const client = {
      async query(sql: string, args: unknown[] = []) {
        if (sql.includes('SELECT 1 FROM bodies')) return { rows: [{}], rowCount: 1 };
        if (sql.includes('UPDATE buildings')) {
          expect(sql).toMatch(/RETURNING key,\s*recipe/);
          if (!repairing) return { rows: [] };
          repairing = false;
          return { rows: [{ key: 'mine', recipe: GENERIC_MINE.recipe }] };
        }
        if (sql.includes('FROM bodies WHERE id = $1 AND body_type')) return { rows: [{
          id: 'W', owner_id: 'P', size: 's', climate: 'temperate', quality: 'B', population: 1000,
          pop_children: 0, pop_seniors: 0, awaiting_founders: false,
        }] };
        if (sql.includes('FROM buildings b LEFT JOIN')) return { rows: [{
          id: 'M', key: 'mine', level: 3, recipe: GENERIC_MINE.recipe, status: 'active', workforce: 0,
          run_pct: 100, repair_due_at: repairing ? dueAt : null,
        }] };
        if (sql.includes('INSERT INTO planet_stock')) {
          expect(args[4]).toBe(dueAt.getTime());
          stocks.set(String(args[1]), Number(args[3]));
        }
        if (sql.includes('INSERT INTO events')) return { rows: [{ id: '1' }] };
        return { rows: [] };
      },
    } as unknown as pg.PoolClient;
    const alarm = { id: '1', kind: 'structure_mended', dueAt,
      payload: { bodyId: 'W', playerId: 'P', buildingId: 'M', revision: 1 } } as const;
    await finishSiteRepair(client, alarm);
    expect(BASIC_RESOURCES.map(good => stocks.get(good))).toEqual(BASIC_RESOURCES.map(() => 2));
    stocks.clear();
    await finishSiteRepair(client, alarm);
    expect(stocks.size).toBe(0);
  });

  it.each([1, 3600])('projects every storage edge of Round 84 from the delivered basket at ×%i', speed => {
    const day = 86_400_000 / speed;
    for (const [storageCapT, first, second, full] of [
      [800, 23.33, 28.33, 36.58], [1000, 29.17, 35.42, 45.72], [1200, 35, 42.5, 54.87],
    ] as const) {
      const reading = (workforce: number, runPct: number, stored: number, ms: number) => {
        const stocks = { ore: stored }, rates = computeRates({
          planetMultiplier: 1, population: 0, storageCapT, stocks, deposits: {},
          industries: [{ key: 'mine', buildingId: 'site', recipe: GENERIC_MINE.recipe, level: 3,
            runPct, workforce, baseBatchesPerDay: 40 }],
        });
        return { next: storageReading({ rates, stocks, storageCapT, pooledT: 0 }, ms, speed).storageNext,
          rate: rates.industries[0]!.effBatchesPerDay };
      };
      expect(reading(0, 0, 0, 0)).toEqual({ rate: 0, next: { u: 0.7, atMs: null } });
      for (const [hands, run, factor] of [[0, 100, 1], [0, 50, 0.5], [87.5, 100, 1]] as const) {
        let amount = 0, asOfMs = 0;
        for (const [u, days] of [[0.7, first], [0.85, second], [1, full]] as const) {
          const { next, rate } = reading(hands, run, amount, asOfMs);
          expect(next?.u).toBe(u);
          const edge = next!.atMs!;
          expect(edge * factor / day).toBeCloseTo(days, 2);
          const line = { amount, ratePerDay: rate, asOfMs };
          expect(evalLazy(line, edge - 1, speed)).toBeLessThan(u * storageCapT);
          amount = evalLazy(line, edge, speed);
          expect(amount).toBeGreaterThanOrEqual(u * storageCapT - 1e-9);
          asOfMs = edge;
        }
        expect(reading(hands, run, amount, asOfMs)).toEqual({ rate: 0, next: null });
      }
    }
  });

  it('demolishes for half the real payment, including the works only once', () => {
    const paid = { ore: 128, carbon: 24, silicon: 24 };
    expect(demolitionAccount('temperate', 'mine', 3, { investedPaid: paid }))
      .toEqual({ paid, returns: { ore: 64, carbon: 12, silicon: 12 } });
    expect(demolitionAccount('temperate', 'mine', 3, { investedPaid: GENERIC_MINE.cost }).returns)
      .toEqual({ ore: 24, carbon: 12, silicon: 12 });
  });
});

it('names the new mine in a stopped conversion mail in both languages', async () => {
  const stopped: SiteWork = { ...newWork(GENERIC_MINE.cost, 3 * dayMs(), 'job'), kind: 'generic',
    buildingId: 'site', asOfMs: 1, turnAtMs: null, wasRunning: true, startedAtMs: 0, toldAtMs: null, endsAtMs: null,
    state: 'waiting', waitingFor: ['ore'] };
  const sent: { title: string; detail: string }[] = [];
  const client = { query: async (sql: string, args: string[]) => {
    if (sql.includes('LEFT JOIN buildings')) return { rows: [{ id: 'site', key: 'mine', name: 'Alba' }] };
    if (sql.includes('INSERT INTO combat_reports')) sent.push({ title: args[4]!, detail: args[5]! });
    return { rows: [] };
  } } as unknown as pg.PoolClient;
  await writeWorks(client, { bodyId: 'world', ownerId: 'captain', sealed: false },
    { works: [stopped], kept: {}, base: {}, nextMs: null }, 1);
  expect(sent).toEqual([{ title: 'Alba · works stopped', detail: 'Autonomous Generic Mine waits for ore.' }]);
  expect(frenchReport(sent[0]!)?.detail).toBe('Mine générique autonome attend : minerai.');
});

it('names a local structure in both languages and keeps its identity from a blind strike', () => {
  const name = 'Autonomous Generic Mine L3';
  const subjects = new Map<string, SalvoSubject>([
    ['gun', { owner: 'guest', shape: { kind: 'ship', category: 'combat', size: 's' }, name: 'Alba' }],
    ['site', { owner: 'home', shape: { kind: 'structure' }, name }],
  ]);
  const view = (who: string) => projectSalvo(who, 'home', subjects, [{ source: 'Alba', target: name, damage: 9 }],
    [{ sourceId: 'gun', targetId: 'site' }], new Set(['site']));
  expect(view('guest').hits[0]!.target).toBe('Surface structure');
  expect(view('guest').losses).toEqual(['Surface structure']);
  const report = view('home');
  expect(report.losses).toEqual([name]);
  expect(frenchReport({ title: 'Destroyed · ' + name, detail: '1 hit · 9.0 HP of fire', hits: report.hits }))
    .toMatchObject({ title: 'Détruit · Mine générique autonome N3', names: { [name]: 'Mine générique autonome N3' } });
});
