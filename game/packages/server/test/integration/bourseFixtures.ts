/** @verifies docs/BACKLOG.md#O6-33 | docs/OVERHAUL.md §O6.33 | docs/DESIGN_GUIDE.md §11.5 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { expect } from 'vitest';
import type { BourseDesk, BourseReceipt, BourseBook } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { collectCensus } from '../../src/observatory/census.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { createSession } from '../../src/services/sessions.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

export type Trader = { id: string; home: string; ship: string; cookie: string };
export type Signed = { orderId: string | null; receipt: BourseReceipt };
export type Result = { ok: boolean; tripId?: string; mT?: number; error?: string };
export const world = (bodyId: string) => ({ kind: 'world', bodyId });

export async function exchangeLab() {
  const pool = await createTestPool();
  const server = await buildServer({ pool, config });
  return { pool, server, close: async () => { await server.close(); await pool.end(); } };
}

/** Real authenticated requests, real occupied worlds and real crew records.
 * Only physical setup and deliberate disruptions are fixture operations. */
export class BourseSite extends CombatSite {
  owner!: Trader;
  visitor!: Trader;
  pilot!: Trader;
  place!: string;

  constructor(pool: pg.Pool, private readonly server: FastifyInstance) { super(pool); }

  async person(name: string, dx: number) {
    const id = await this.player(name);
    const home = await this.planet(id, { dx });
    const ship = await this.ship(id, name, { category: 'cargo', size: 's', crew: 1, dock: home, dx });
    await this.stock(home, 'ore', 20);
    await this.stock(home, 'water', 500);
    await this.stock(home, 'food_1', 500);
    await this.stock(home, 'carbon', 20);
    const cookie = 'atg_session=' + (await createSession(this.pool, id)).token;
    return { id, home, ship, cookie };
  }

  async setup() {
    this.owner = await this.person('Merchant', 0);
    this.visitor = await this.person('Voyager', 40);
    this.pilot = await this.person('Freighter', 80);
    this.place = this.owner.home;
    await this.npc(this.owner.id, this.place, 'planet', 'merchant');
    await this.post(this.owner, 'place', { bodyId: this.place, open: true });
    await this.stop(this.visitor, this.place, true);
    await this.stop(this.visitor, this.visitor.home);
    return this;
  }

  async stop(trader: Trader, body: string, hover = false) {
    await this.pool.query(
      `UPDATE ships s SET status=CASE WHEN $3 THEN 'hovering' ELSE 'docked' END,
         docked_body_id=CASE WHEN $3 THEN NULL ELSE b.id END,hover_body_id=CASE WHEN $3 THEN b.id ELSE NULL END,
         docked_at=CASE WHEN $3 THEN NULL ELSE now() END,x=b.x,y=b.y
       FROM bodies b WHERE b.id=$2 AND s.id=$1`, [trader.ship, body, hover],
    );
  }

  async check() {
    const { rows } = await this.pool.query(
      `WITH net AS (SELECT body_id,resource,coalesce(maturity_at,'infinity') AS date_key,sum(amount_mt) AS balance
                    FROM bourse_positions GROUP BY 1,2,3),
            vault AS (SELECT body_id,resource,coalesce(maturity_at,'infinity') AS date_key,amount_mt FROM bourse_vault)
       SELECT * FROM net FULL JOIN vault USING(body_id,resource,date_key)
       WHERE coalesce(balance,0)<>coalesce(amount_mt,0)`,
    );
    expect(rows).toEqual([]);
    const { rows: crossed } = await this.pool.query(
      `SELECT l.id FROM bourse_trips l JOIN bourse_titles p USING(body_id,resource,player_id)
       WHERE l.owed_mt>0 AND p.maturity_at IS NULL
       UNION ALL SELECT l.id FROM bourse_forward_liens l JOIN bourse_titles p
         USING(body_id,resource,player_id,maturity_at)`,
    );
    expect(crossed).toEqual([]);
    const { rows: uncovered } = await this.pool.query(
      `WITH held AS (SELECT body_id,player_id,CASE side WHEN 'sell' THEN base ELSE quote END AS resource,
                      maturity_at,sum(locked_mt) AS pledged FROM bourse_orders WHERE depot_body_id IS NULL GROUP BY 1,2,3,4)
       SELECT * FROM held h LEFT JOIN bourse_positions p ON p.body_id=h.body_id AND p.resource=h.resource
         AND p.player_id=h.player_id AND p.maturity_at IS NOT DISTINCT FROM h.maturity_at
       WHERE coalesce(p.amount_mt,0)<h.pledged`,
    );
    expect(uncovered).toEqual([]);
  }

  async get<T>(who: Trader | null, path = '', status = 200): Promise<T> {
    const response = await this.server.inject({
      method: 'GET', url: '/bourse' + path, headers: who ? { cookie: who.cookie } : {},
    });
    expect(response.statusCode, response.body).toBe(status);
    expect(response.headers['cache-control']).toBe('private, no-store');
    return response.json();
  }

  async post<T = Result>(who: Trader | null, path: string, data: object, status = 200): Promise<T> {
    const response = await this.server.inject({
      method: 'POST', url: '/bourse/' + path, headers: who ? { cookie: who.cookie } : {}, payload: data,
    });
    expect(response.statusCode, response.body).toBe(status);
    expect(response.headers['cache-control']).toBe('private, no-store');
    await this.check();
    return response.json();
  }

  desk(who: Trader) { return this.get<BourseDesk>(who); }
  book(who: Trader, days?: 7 | 14 | 28) {
    const term = days ? '&termDays=' + days : '';
    return this.get<BourseBook>(who, `/${this.place}/book?base=ore&quote=water${term}`);
  }
  sell(who: Trader, mT = 1000, price = 2_000_000) {
    return { bodyId: this.place, give: 'ore', get: 'water', mT, price, hours: 24, depot: world(who.home) };
  }
  buy(who: Trader, mT = 1000, price = 2_000_000) {
    return { ...this.sell(who, mT, price), give: 'water', get: 'ore' };
  }
  async sign(who: Trader, data: object) {
    // Reproduce the explicit series read performed by a player. Keep a supplied
    // date intact so a racing or expired signature is exercised as submitted.
    if ('termDays' in data && !('expectedMaturityAt' in data)) {
      const book = await this.book(who, data.termDays as 7 | 14 | 28);
      data = { ...data, expectedMaturityAt: book.maturityAt };
    }
    return this.post<Signed>(who, 'order', data);
  }

  async cross(seller = this.visitor, buyer = this.owner, mT = 1000) {
    const maker = await this.sign(seller, this.sell(seller, mT));
    expect(maker.receipt).toMatchObject({ ok: true, restingMt: mT });
    const taker = await this.sign(buyer, { ...this.buy(buyer, mT), hours: 0 });
    expect(taker.receipt).toMatchObject({ ok: true, restingMt: 0, fills: [{ price: 2_000_000, mT }] });
    return { maker, taker };
  }

  async shipment(who: Trader, resource = 'ore') {
    const trip = (await this.desk(who)).trips.find((t) => t.mine && t.resource === resource && t.status !== 'aboard');
    if (!trip) throw new Error('Shipment missing');
    return trip;
  }

  async tons(body: string, resource = 'ore') {
    return Number((await this.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [body, resource]))?.amount_t);
  }

  async claims(who: Trader, body: string, resource: string, reason: string) {
    return Number((await this.row(
      `SELECT coalesce(sum(tons),0) AS total FROM exchange_claims
       WHERE player_id=$1 AND body_id=$2 AND resource=$3 AND reason=$4 AND collected_at IS NULL`,
      [who.id, body, resource, reason],
    ))!.total);
  }

  /** Observe the real balance without publishing a future price reference
   * when a test runs at a signed contract deadline. Discard its other
   * observation writes along with the snapshot, leaving the ledger intact. */
  async measureBalances() {
    return exchangeTransaction(this.pool, async (client) => {
      await client.query('SAVEPOINT balance_probe');
      const reading = await collectCensus(client, Date.now());
      await client.query('ROLLBACK TO SAVEPOINT balance_probe');
      await client.query('RELEASE SAVEPOINT balance_probe');
      return reading;
    });
  }

  async oreCensus() {
    const census = await this.measureBalances();
    return census.totals.ore.totalT;
  }
}
