/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { expect } from 'vitest';
import { type ApprovedPoint, type Shuttle, type Passage, type FlightRecord } from '@atg/shared';
import { createTestPool, staffServices, staffTestHull, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { config } from '../../src/config.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { processDueEvents } from '../../src/sim/events.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { fleetProgrammes, signFlight, amendFlight } from '../../src/services/flightProgrammes.js';

export const scale = config.TIME_SCALE;
export const day = gameDaysToRealMs(1, scale);
export class Lane {
  db!: pg.Pool;
  owner!: string;
  foreign!: string;
  now = 0;
  index = 0;
  async start() {
    this.db = await createTestPool();
    const universeSeed = randomUUID();
    for (const key of ['owner', 'foreign'] as const) {
      const player = await registerPlayer(this.db, {
        displayName: 'Captain ' + key,
        politics: 'industrialist',
        universeSeed, luckPepper: LUCK_PEPPER,
        email: randomUUID() + '@test.local',
        password: 'Mission-Tests-123',
      });
      this[key] = player.playerId;
    }
    this.now = Date.now();
  }
  async row(sql: string, ...params: unknown[]) {
    return (await this.db.query(sql, params)).rows[0];
  }
  async body(x: number, y: number, owner = this.owner): Promise<ApprovedPoint> {
    const { id } = await this.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population)
      VALUES('planet',$1,$2,$3,$4,'m','temperate','C',10,$5,200) RETURNING id`,
      'Terra ' + x + '-' + y,
      x,
      y,
      randomUUID(),
      owner,
    );
    await this.row(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
      VALUES($1,'spaceport',3,0,'active',0,'{"landing":"everyone"}')`,
      id,
    );
    await staffServices(this.db, id);
    return { id, x, y };
  }
  async stock(body: ApprovedPoint, good: string, tons: number) {
    await this.row(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,$4)
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=EXCLUDED.as_of`,
      body.id,
      good,
      tons,
      new Date(this.now),
    );
  }
  async quantity(body: ApprovedPoint, good: string) {
    return Number(
      (await this.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', body.id, good))
        ?.amount_t ?? 0,
    );
  }
  async vessel(
    place: ApprovedPoint,
    hull = 'cargo',
    fuel = 60,
    cargo: Record<string, number> = {},
    status = 'docked',
  ) {
    const { id } = await this.row(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,hover_body_id,
       fuel,cargo,survival,flee_armed)
       VALUES($1,$2,'s',$3,$4,$5,$6,$7,$8,$9,$10,'{"food_2":3,"water":3,"oxygen":2}',false) RETURNING id`,
      this.owner,
      hull,
      'Mooring ' + randomUUID().slice(0, 6),
      place.x,
      place.y,
      status,
      status === 'docked' ? place.id : null,
      status === 'hovering' ? place.id : null,
      { cold: fuel },
      cargo,
    );
    await staffTestHull(this.db, id);
    return id as string;
  }
  async pair() {
    this.index++;
    const y = 1000 + this.index * 90;
    const home = await this.body(1000, y),
      away = await this.body(1008, y);
    await this.stock(home, 'ore', 9);
    await this.stock(away, 'carbon', 4);
    const order: Shuttle = {
      kind: 'shuttle',
      start: { x: home.x, y: home.y },
      period: 30,
      home,
      away,
      checks: [],
      out: { resource: 'ore', tons: 1, floor: 3 },
      back: { resource: 'carbon', tons: 0.5, floor: 1 },
    };
    const commerce: Passage = {
      ...order,
      kind: 'trade',
      gate: null,
      refillBelow: 30,
      out: { ...order.out, minimum: 1 },
      back: { resource: 'carbon', tons: 0.5, maximum: 3 },
    };
    return { home, away, order, commerce, y };
  }
  hull(id: string) {
    return this.row('SELECT * FROM ships WHERE id=$1', id);
  }
  async run(now = this.now) {
    const count = await processDueEvents(this.db, baseHandlers(scale), { nowMs: now });
    expect(count.failed).toBe(0);
    this.now = Math.max(now, this.now);
  }
  async read(id: string) {
    return (await fleetProgrammes(this.db, this.owner)).find((r) => r.shipId === id);
  }
  async get(id: string) {
    const r = await this.read(id);
    if (!r) throw Error('Missing programme');
    return r;
  }
  async step(id: string) {
    const r = await this.get(id);
    if (r.due === null) throw Error(r.blocked ?? 'No due step');
    await this.run(r.due);
    return this.get(id);
  }
  async cycle(id: string, laps = 1) {
    let r = await this.get(id);
    for (let i = 0; i < 20 && r.completed < laps && !r.blocked; i++) r = await this.step(id);
    return r;
  }
  action(r: FlightRecord, command: 'resume' | 'stop') {
    return amendFlight(this.db, this.owner, r.shipId, { id: r.id, wake: r.wake, command }, this.now);
  }
  async stop(id: string) {
    const r = await this.get(id);
    await this.action(r, 'stop');
    expect(await this.read(id)).toBeUndefined();
  }
  order(id: string, p: FlightRecord['signature']) {
    return signFlight(this.db, this.owner, id, p, this.now);
  }
}
