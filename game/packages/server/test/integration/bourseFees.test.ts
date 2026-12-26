/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @verifies docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** Each house fee of the Exchange reaches the balance report once. */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bourseRules as rules, type BourseOptionReceipt } from '@atg/shared';
import { config } from '../../src/config.js';
import { evidence, observe, observeAll, transition } from '../../src/observatory/journal.js';
import { encodeReport, measure } from '../../src/observatory/report.js';
import { BourseSite, exchangeLab, world, type Trader } from './bourseFixtures.js';

const fee = (mt: number) => rules.bourseHouseFeeMt(mt, 'visitor', 'owner');
let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
const original = config.TIME_SCALE;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
afterEach(() => { config.TIME_SCALE = original; });

async function client<T>(work: (c: import('pg').PoolClient) => Promise<T>) {
  const c = await lab.pool.connect();
  try {
    return await work(c);
  } finally {
    c.release();
  }
}
async function fees() {
  const { rows } = await lab.pool.query(
    `SELECT source_key,effective_ms::float8 AS at,evidence FROM economic_observations
     WHERE stream='house_fee' ORDER BY sequence`,
  );
  return rows.map((r) => ({ key: r.source_key as string, at: r.at as number, ...r.evidence }));
}
/** The report over everything recorded so far, one tick past the last fact. */
async function report() {
  const data = await client((c) => evidence(c, Date.now() + 1000));
  const times = data.facts.map((f) => f.at);
  return { data, result: measure(data, Math.min(...times), Math.max(...times) + 1, config.TIME_SCALE) };
}
/** One independent exchange that prices a good in fuel cells. */
const price = (give: string, taken: number) => client((c) => observe(c, 'bargain', randomUUID(), Date.now() - 60_000, {
  owner: randomUUID(), trader: randomUUID(), world: randomUUID(), ship: randomUUID(), channel: 'posted',
  give, take: 'fuel_cells', given: 1, taken, fee: 0,
}));
const right = (writer: Trader) => ({
  action: 'write', bodyId: s.place, base: 'ore', quote: 'water', mT: 1000, strike: 2_000_000,
  kind: 'call', days: 7, premium: { resource: 'carbon', mT: 503 }, depot: world(writer.home),
});
const act = (who: Trader, input: object) => s.post<BourseOptionReceipt>(who, 'option', input);
const ref = (r: BourseOptionReceipt) => {
  expect(r.ok, r.refusal ?? '').toBe(true);
  return { bodyId: s.place, optionId: r.optionId!, revision: r.revision! };
};

describe.each([1, 3600])('O6.45 · house fees in the balance report at ×%i', (scale) => {
  beforeEach(async () => {
    config.TIME_SCALE = scale;
    s = await new BourseSite(lab.pool, lab.server).setup();
    await s.stop(s.pilot, s.place, true);
    await s.stop(s.pilot, s.pilot.home);
    await lab.pool.query('TRUNCATE economic_observations, observation_intervals');
  });

  it('values both sides of a trade between visitors and leaves the trading volumes alone', async () => {
    const { owner, visitor, pilot, place } = s;
    await price('ore', 4);
    await price('water', 2);
    const quiet = (await report()).result;
    await s.cross(visitor, pilot);
    const [base, quote, ...rest] = await fees();
    expect(rest).toEqual([]);
    expect(base).toMatchObject({ world: place, owner: owner.id, trader: pilot.id, resource: 'ore', amount: fee(1000) / 1000 });
    expect(quote).toMatchObject({ world: place, owner: owner.id, trader: visitor.id, resource: 'water', amount: fee(2000) / 1000 });
    const trade = await s.row('SELECT maker_id,taker_id,traded_at FROM bourse_trades WHERE body_id=$1', [place]);
    expect([base!.key, quote!.key]).toEqual(['base', 'quote'].map((leg) => [trade!.taker_id, trade!.maker_id, leg].join('/')));
    expect(base!.at).toBe(trade!.traded_at.getTime());

    const { data, result } = await report();
    expect(result.M8).toMatchObject({ receipts: quiet.M8.receipts + 2, exchangeFees: 2, feesOutsideHubs: 0, unpriced: quiet.M8.unpriced });
    const commissions = result.M8.groups.map((g) => g.commission.amounts.total);
    // 3 mT of ore at 4 and 5 mT of water at 2, in millionths of a cell tonne.
    expect(commissions).toContainEqual({ status: 'known', value: 22_000n });
    expect(result.M11).toEqual(quiet.M11);
    const text = encodeReport(result);
    for (const secret of [place, owner.id, visitor.id, pilot.id, trade!.taker_id, data.universe]) expect(text).not.toContain(secret);
  });

  it('records one fee when the owner trades at home, and none for a preview, a refusal or a resting order', async () => {
    const { owner, visitor, pilot } = s;
    await s.sign(visitor, s.sell(visitor));
    await s.post(owner, 'preview', { ...s.buy(owner), hours: 0 });
    expect((await s.sign(pilot, { ...s.buy(pilot, 1_000_000), hours: 0 })).receipt.ok).toBe(false);
    expect((await s.sign(visitor, { ...s.buy(visitor), hours: 0 })).receipt.refusal).toContain('self_match');
    expect(await fees()).toEqual([]);
    expect((await s.sign(owner, { ...s.buy(owner), hours: 0 })).receipt.feeMt).toBe(0);
    // Only the visitor's receipt of water is charged.
    expect(await fees()).toMatchObject([{ trader: visitor.id, owner: owner.id, resource: 'water', amount: fee(2000) / 1000 }]);
  });

  it('records a dated trade at its execution, not again at maturity', async () => {
    const { owner, visitor, pilot } = s;
    const sale = { ...s.sell(visitor), termDays: 7, hours: 168 };
    expect((await s.sign(visitor, sale)).receipt.ok).toBe(true);
    expect((await s.sign(pilot, { ...s.buy(pilot), termDays: 7, hours: 0 })).receipt.ok).toBe(true);
    const paid = await fees();
    expect(paid.map((f) => [f.resource, f.owner])).toEqual([['ore', owner.id], ['water', owner.id]]);
    const edge = await s.edge('bourse_maturity', { bodyId: s.place }, false);
    await s.apply(edge);
    await s.apply(edge);
    expect(await fees()).toEqual(paid);
  });

  it('records a premium and an exercise once each, however often the exercise event runs', async () => {
    const { owner, visitor, pilot, place } = s;
    const written = await act(visitor, right(visitor));
    expect(await fees()).toEqual([]);
    const bought = await act(pilot, { ...ref(written), action: 'buy', depot: world(pilot.home) });
    expect(await fees()).toMatchObject([{ key: `${written.optionId}/1/premium`, world: place, owner: owner.id,
      trader: visitor.id, resource: 'carbon', amount: fee(503) / 1000 }]);
    expect((await act(pilot, { ...ref(bought), action: 'exercise', depot: world(pilot.home) })).pending).toBe(true);
    expect(await fees()).toHaveLength(1);
    const edge = await s.edge('bourse_exercise', { optionId: written.optionId }, false);
    await s.apply(edge);
    await s.apply(edge);
    const paid = await fees();
    expect(paid.slice(1)).toMatchObject([
      { trader: pilot.id, resource: 'ore', amount: fee(1000) / 1000, at: edge.dueAt.getTime() },
      { trader: visitor.id, resource: 'water', amount: fee(2000) / 1000, at: edge.dueAt.getTime() },
    ]);
    expect(paid).toHaveLength(3);
    // No price is known for these goods, so no income is invented.
    expect((await report()).result.M8).toMatchObject({ receipts: 3, exchangeFees: 3, unpriced: 3 });
  });

  it('keeps apart a fee paid while the place has no Sovereign', async () => {
    const { visitor, pilot, place, owner } = s;
    const start = Date.now() - 1000;
    await client(async (c) => {
      await transition(c, 'empire', place, start, { active: true, empire: owner.id, sites: [] });
      await transition(c, 'empire', place, start + 500, { active: false });
    });
    await s.cross(visitor, pilot);
    expect((await report()).result.M8).toMatchObject({ receipts: 0, exchangeFees: 0, feesOutsideHubs: 2 });
  });

  it('writes nothing when the transaction fails and refuses a conflicting replay', async () => {
    const key = randomUUID();
    const fact = { key, at: Date.now(), data: { resource: 'ore', amount: 0.003 } };
    const other = { ...fact, key: randomUUID() };
    await client(async (c) => {
      await c.query('BEGIN');
      await observeAll(c, 'house_fee', [fact]);
      await c.query('ROLLBACK');
      expect(await fees()).toEqual([]);
      await observeAll(c, 'house_fee', []);
      await observeAll(c, 'house_fee', [fact]);
      await observeAll(c, 'house_fee', [fact, other]);
      expect((await fees()).map((f) => f.key)).toEqual([key, other.key]);
      await expect(observeAll(c, 'house_fee', [{ ...fact, data: { resource: 'ore', amount: 1 } }]))
        .rejects.toThrow('Conflicting economic observation');
    });
  });
});
