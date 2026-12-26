/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import { loseHost } from '../custody/incidents.js';
import type { DamageList } from './stellarReports.js';
/** @spec docs/BACKLOG.md#O2-18 | docs/FLIGHT.md §16 | docs/GAME_BOOK.md §16/§21/§22 | docs/EXCHANGE.md §4–6 | docs/OBSERVATORY.md §4 | docs/MANUAL_PLAN.md §10.12 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import { destroyShip } from './combatDamage.js';
/** @spec docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
import { settleWorldNow } from '../sim/lossSettlement.js';
import { deaths } from '../observatory/business.js';
import { article } from '../observatory/materiel.js';
import { annihilate } from '../observatory/clocks.js';

type Position = { x: number; y: number };

/** The primary is the centre of its generated pocket. Its own class S
 * sun is laid out at exactly one radius along a random bearing. Rounding
 * the absolute coordinates may put this one position an ulp inside.
 * No general-purpose tolerance applies to the actual blast. */
export async function foundingBoundary(c: pg.PoolClient, star: pg.QueryResultRow) {
  if (star.star_class !== 's' || typeof star.seed !== 'string') return null;
  const seeds: string[] = [];
  for (let i = star.seed.indexOf(':star:'); i >= 0; i = star.seed.indexOf(':star:', i + 1)) {
    seeds.push(star.seed.slice(0, i) + ':starter:' + star.seed.slice(i + 6));
  }
  if (!seeds.length) return null;
  const { rows } = await c.query<Position & { id: string }>(
    "SELECT x,y,id FROM bodies WHERE is_starter AND body_type='planet' AND seed=ANY($1::text[])",
    [seeds],
  );
  for (const p of rows) {
    const radius = Number(star.r_nova);
    const eps = Number.EPSILON * (Math.abs(star.x) + Math.abs(star.y) + radius * 4);
    if (Math.abs(Math.hypot(p.x - star.x, p.y - star.y) - radius) <= eps) return p;
  }
  return null;
}

/** After interrupted exchanges have returned every unsold object.
 * Settled claims remain in neutral custody and are never in this stock. */
export async function evacuateStores(
  c: pg.PoolClient,
  site: { id: string; x: number; y: number },
  at: number,
  losses: DamageList,
) {
  const { id, x, y } = site;
  await loseHost(c,id,at,'nova');
  const { rows: hulls } = await c.query(
    `SELECT s.* FROM ships s LEFT JOIN ships host ON host.id=s.follow_ship_id
  WHERE s.hull_category<>'personal' AND
  ( (s.docked_body_id=$1 AND s.status IN ('warehoused','docked')) OR
    (host.docked_body_id=$1 AND host.status IN ('warehoused','docked')) )
  ORDER BY s.follow_ship_id NULLS LAST,s.id FOR UPDATE OF s`,
    [id],
  );
  for (const ship of hulls) {
    const lost = await destroyShip(c, ship, { x, y }, at, 'nova');
    losses.add(ship.owner_id, 'ships', lost);
  }
  // Before the port, its staff and its clocks go.
  await settleWorldNow(c, id);
  const { rows: goods } = await c.query(
    'DELETE FROM planet_items WHERE body_id=$1 RETURNING id,item_key',
    [id],
  );
  for (const g of goods) await article(c, at, 'planet:' + g.id, 'destroyed', g.item_key, 1, 'nova');
  const { rows: staff } = await c.query<{ id: string }>(
    `DELETE FROM npcs n USING buildings b
   WHERE b.body_id=$1 AND n.bound_host_type='building' AND n.bound_host_id=b.id RETURNING n.id`,
    [id],
  );
  await deaths(c, at, 'nova', staff);
  await annihilate(c, id, at);
}
