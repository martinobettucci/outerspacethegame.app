/** @spec docs/BACKLOG.md#O6-35 | docs/COMBAT.md §§15–17 | docs/FLIGHT.md §§23–25 | docs/DAT.md §14.40 */
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { combatBoard } from '../services/combatIntel.js';
import { combatCommand } from '../services/combatOrders.js';
import { demolishBuilding } from '../services/planets.js';
import { openPod, podPricing } from '../services/pods.js';
import {
  assignCrew,
  buildShip,
  fleet,
  moveShip,
  provisionShip,
  refuelShip,
  warehouseShip,
} from '../services/ships.js';
import { dualCareer } from './damageProof.js';

/** One witness outside all planetary scopes, one paid escape. The history
 * terminates before the owner can issue a pursuit. The ordinary event
 * queue must have actually removed the freighter by then. */
export async function seedAftermath(pool: pg.Pool) {
  const timeScale = config.TIME_SCALE;
  const day = gameDaysToRealMs(1, timeScale);
  const { local: home, buyer: visitor } = await dualCareer(pool, Date.now() - Math.round(11 * day));
  const opts = () => ({ nowMs: home.nowMs, timeScale });
  const [ours, theirs] = await Promise.all([home.detail(), visitor.detail()]);
  const dx = theirs.x - ours.x,
    dy = theirs.y - ours.y;
  const distance = Math.hypot(dx, dy);
  const point = (d: number) => ({ x: theirs.x + (d * dx) / distance, y: theirs.y + (d * dy) / distance });
  const post = ours.buildings.find((b) => b.key === 'telescope' && b.status === 'active');
  if (!post) throw Error('Missing local instrument.');
  await demolishBuilding(pool, home.playerId, home.bodyId, post.id, opts());
  const target = home.spawn.cargoShipId;
  await warehouseShip(pool, visitor.playerId, visitor.spawn.cargoShipId, opts());
  const guard = await buildShip(
    pool,
    home.playerId,
    home.bodyId,
    { category: 'combat', size: 'm', name: 'Comet Watch' },
    opts(),
  );
  const enemy = await buildShip(
    pool,
    visitor.playerId,
    visitor.bodyId,
    { category: 'combat', size: 's', name: 'Polar Guard' },
    opts(),
  );
  await home.tick(Math.max(+guard.completesAt, +enemy.completesAt));
  const hunter = (await fleet(pool, home.playerId, home.nowMs)).find((s) => s.name === 'Comet Watch');
  const bomber = (await fleet(pool, visitor.playerId, home.nowMs)).find((s) => s.name === 'Polar Guard');
  if (!hunter || !bomber) throw Error('Shipyard deliveries missing.');
  for (let i = 0; i < 3; i++) {
    const quote = await podPricing(pool);
    const port = await home.detail();
    const resource = (['ore', 'carbon', 'silicon', 'steel_l', 'steel_h'] as const).find(
      (k) => (port.stock[k]?.amount ?? 0) >= quote.prices[k],
    );
    if (!resource) throw Error('Insufficient supplies for the reserve crew.');
    const { npc } = await openPod(
      pool,
      home.playerId,
      { planetId: home.bodyId, resource },
      { universeSeed: config.UNIVERSE_SEED, nowMs: home.nowMs },
    );
    await assignCrew(pool, home.playerId, hunter.id, npc.id, opts());
  }
  await assignCrew(pool, visitor.playerId, bomber.id, visitor.spawn.pilotNpcId, opts());
  await combatCommand(
    pool,
    home.playerId,
    {
      action: 'policy',
      shipId: target,
      posture: 'hold',
      priority: 'weakest',
      retaliate: false,
      evade: false,
    },
    home.nowMs,
  );
  const launch = Date.now() - Math.round(day * 7.7);
  if (launch < home.nowMs) throw Error('Ships not ready for the long flight.');
  await home.tick(launch);
  const cargo = await moveShip(pool, home.playerId, target, point(-16), opts());
  await refuelShip(pool, home.playerId, hunter.id, opts());
  await provisionShip(pool, home.playerId, hunter.id, opts());
  const escort = await moveShip(pool, home.playerId, hunter.id, point(-30), opts());
  await home.tick(Math.max(+cargo.arrivesAt, +escort.arrivesAt));
  const scramble = Date.now() - Math.round(day * 0.64);
  if (scramble < home.nowMs) throw Error('Relief left too late.');
  await home.tick(scramble);
  await refuelShip(pool, visitor.playerId, bomber.id, opts());
  await provisionShip(pool, visitor.playerId, bomber.id, opts());
  const strike = await moveShip(pool, visitor.playerId, bomber.id, point(-16), opts());
  await home.tick(+strike.arrivesAt);
  await combatCommand(
    pool,
    visitor.playerId,
    { action: 'attack', shipIds: [bomber.id], targetId: target },
    home.nowMs,
  );
  await home.tick(Date.now());
  const board = await combatBoard(pool, home.playerId, home.nowMs);
  const threat = board.contacts.find((s) => s.id === bomber.id);
  if (
    !threat?.hostile ||
    board.ships.some((s) => s.id === target) ||
    board.battles?.length ||
    !board.ships.find((s) => s.id === hunter.id)?.stats.canFire
  )
    throw Error(
      'Incomplete loss. ' +
        JSON.stringify({
          hostile: !!threat?.hostile,
          present: board.ships.map((s) => [s.name, s.status, s.stats.canFire]),
          battles: board.battles?.length,
        }),
    );
  const departure = await moveShip(pool, visitor.playerId, bomber.id, point(11), opts());
  console.info(
    JSON.stringify({
      witness: hunter.name,
      lost: threat.hostile.victim,
      attacker: threat.name,
      firstDistance: 14,
      observedTier: threat.tier,
      spent: [cargo, escort, strike, departure].map((t) => t.fuelBurned),
      escapeEnds: departure.arrivesAt,
    }),
  );
}
