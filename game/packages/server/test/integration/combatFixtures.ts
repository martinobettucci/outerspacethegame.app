/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §6–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/MANUAL_PLAN.md §6 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { staffServices } from './helpers.js';
import {
  AMMUNITION, shotCost, type CombatHull, type CombatOrder, type HullSize, type UnitKey, unitStats,
} from '@atg/shared';
import { combatTransaction } from '../../src/services/combatRules.js';
import { combatCommand } from '../../src/services/combatOrders.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import type { GameEvent } from '../../src/sim/events.js';
import { config } from '../../src/config.js';

/** Independent technical sites. These fixtures never enter the dev game.
 * Public journeys operate exclusively through the rendered cockpit. */
let nextSite = 100_000;
export class CombatSite {
  readonly x = nextSite += 2_000;
  readonly y = 110_000;
  readonly now = Date.now();

  constructor(readonly pool: pg.Pool) {}

  async row(sql: string, values: unknown[] = []) {
    const { rows } = await this.pool.query(sql, values);
    return rows[0] as pg.QueryResultRow | undefined;
  }

  async count(sql: string, values: unknown[]) {
    const { rowCount } = await this.pool.query(sql, values);
    return rowCount;
  }

  async player(name = 'Captain'): Promise<string> {
    const row = await this.row(
      `INSERT INTO players(email,password_hash,display_name,politics,created_at)
         VALUES ($1,'disabled-test-account',$2,'militarist',$3) RETURNING id`,
      [`${randomUUID()}@test.local`, name, new Date(this.now)],
    );
    return row!.id;
  }

  async planet(ownerId: string, opts: { starter?: boolean; dx?: number; size?: 's'|'m'|'l' } = {}): Promise<string> {
    const row = await this.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,is_starter,
            population,pop_children,pop_seniors,pop_as_of)
       VALUES ('planet','Frosthaven',$1,$2,$3,$4,'temperate','B',12,$5,$6,5000,350,120,$7)
       RETURNING id`,
      [this.x + (opts.dx ?? 0), this.y, randomUUID(), opts.size ?? 'm', ownerId, !!opts.starter, new Date(this.now)],
    );
    return row!.id;
  }

  async npc(ownerId: string, host: string, kind = 'planet', role = 'soldier'): Promise<string> {
    const row = await this.row(
      `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id)
         VALUES ('she',1,$1,'human',$2,'common',$3,$4) RETURNING id`, [ownerId, role, kind, host],
    );
    return row!.id;
  }

  async ship(ownerId: string, name: string, opts: {
    size?: HullSize; category?: CombatHull; crew?: number; hp?: number; fuel?: number;
    hover?: string; dock?: string; dx?: number; status?: string; cargo?: Record<string, number>;
    /** For a test which needs one identifier below another. */
    id?: string;
  } = {}): Promise<string> {
    const category = opts.category ?? 'combat';
    const sized = !['personal','probe'].includes(category);
    const size = sized ? opts.size ?? 'm' : null;
    const status = opts.status ?? (opts.hover ? 'hovering' : opts.dock ? 'docked' : 'idle');
    const row = await this.row(
      `INSERT INTO ships(id,owner_id,hull_category,hull_size,name,x,y,status,hover_body_id,docked_body_id,
          fuel,engine_type,hull_hp,survival,cargo)
        VALUES ($14,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'{"water":60,"food_2":60}',$13)
        RETURNING id`,
      [ownerId, category, size, name, this.x + (opts.dx ?? 0), this.y, status, opts.hover ?? null, opts.dock ?? null,
        JSON.stringify({ cold: opts.fuel ?? 50 }), sized ? 'cold' : null, opts.hp ?? null, JSON.stringify(opts.cargo ?? {}),
        opts.id ?? randomUUID()],
    );
    const id = String(row!.id);
    const n = opts.crew ?? (category === 'combat' ? (size === 'l' ? 8 : size === 'm' ? 3 : 1) : 0);
    for (let i = 0; i < n; i++) await this.npc(ownerId, id, 'ship');
    return id;
  }

  async building(bodyId: string, key: string, level = 1): Promise<string> {
    const row = await this.row(
      `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
       VALUES ($1,$2,$3,'active',CASE WHEN $2::text='artificial_land' THEN 0 ELSE 50 END,
         CASE WHEN $2::text NOT IN ('probe_pad','artificial_land') THEN
         (SELECT coalesce(max(tile_index),-1)+1 FROM buildings WHERE body_id=$1) END)
       RETURNING id`, [bodyId, key, level],
    );
    await staffServices(this.pool, bodyId);
    return row!.id;
  }

  async stock(bodyId: string, resource: string, tons: number) {
    await this.pool.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES ($1,$2,$3,$4)
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,as_of=$4,rate_t_per_day=0`,
      [bodyId, resource, tons, new Date(this.now)],
    );
  }

  /** An active unit finds twenty shots at full power in the store of its
   * world, unless the test sets that store itself. */
  async unit(owner: string, world: string, key: UnitKey, level = 1, active = false, supplied = active): Promise<string> {
    if (supplied) {
      const cost = shotCost(key, level);
      for (const [resource, tons] of [['ore', cost.ore], [AMMUNITION[key].full, cost.other]] as const) {
        await this.pool.query(
          `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES ($1,$2,$3,$4)
           ON CONFLICT(body_id,resource) DO NOTHING`, [world, resource, tons * 20, new Date(this.now)],
        );
      }
    }
    const row = await this.row(
      `INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,powered)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [world, owner, key, level, unitStats(key, level).hp, active ? 'installed' : 'stored', active],
    );
    return row!.id;
  }

  order(owner: string, order: CombatOrder, at: number | (() => number) = this.now) {
    return combatCommand(this.pool, owner, order, at);
  }

  async edge(kind: GameEvent['kind'], filter: Record<string, unknown>, run = true) {
    const row = await this.row(
      `SELECT * FROM events WHERE kind=$1 AND payload @> $2::jsonb AND processed_at IS NULL
          ORDER BY due_at,id LIMIT 1`, [kind, JSON.stringify(filter)],
    );
    if (!row) throw new Error(`Missing ${kind} edge ${JSON.stringify(filter)}`);
    const event: GameEvent = { id: String(row.id), kind, dueAt: row.due_at, payload: row.payload };
    if (run) await this.apply(event);
    return event;
  }

  async apply(event: GameEvent) {
    await combatTransaction(this.pool, async (c) => {
      const handler = baseHandlers(config.TIME_SCALE)[event.kind];
      if (!handler) throw new Error(`Unregistered handler ${event.kind}`);
      await handler(c, event);
      await c.query('UPDATE events SET processed_at=now() WHERE id=$1', [event.id]);
    });
  }

  async nextRound(shipId: string) {
    const row = await this.row('SELECT engagement_id FROM combat_participants WHERE ship_id=$1', [shipId]);
    if (!row) throw new Error('Uncommitted combatant.');
    return this.edge('combat_round', { id: row.engagement_id });
  }
}
