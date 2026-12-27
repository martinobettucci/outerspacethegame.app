/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Fresh local commerce career. The flight, landing and departure are real.
 * We stage the damage, the change of pilot, the supplies of both ships and
 * the second arrival. The owner uses normal access, rate and price orders. */
import type pg from 'pg';
import { starterStores, type PortService } from '@atg/shared';
import { config } from '../config.js';
import { configureAccess } from '../services/diplomacyAccess.js';
import { exchangeTransaction } from '../services/exchangeBase.js';
import { setFuelRates } from '../services/fuelRates.js';
import { lockGround } from '../services/hullLocks.js';
import { registerPlayer } from '../services/players.js';
import { portBoard, setPortTerms } from '../services/portPrices.js';
import { undockShip } from '../services/ships.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { seedCommerce } from './commerceProof.js';
import { crewService, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

export async function seedPortServices(pool: pg.Pool) {
  if (config.TIME_SCALE !== 1) throw Error('Use calendar time for the service counter.');
  const { host, guest } = await seedCommerce(pool);
  const { playerId: owner, bodyId: body } = host;
  const ship = guest.spawn.cargoShipId;
  await crewService(pool, host, 'spaceport');
  const storage = (await host.detail()).buildings.find(b => b.key === 'warehouse' && b.status === 'active');
  if (!storage) throw Error('The port needs guest storage.');
  await configureAccess(pool, owner, body, { kind: 'facilities',
    settings: { parking: true, garrison: false, repairs: 'everyone' } });
  await configureAccess(pool, owner, body, { kind: 'warehouse', id: storage.id, accepts: true });
  await configureAccess(pool, owner, body, { kind: 'permit', guestId: guest.playerId,
    settings: { ally: true, banned: false, combat: false } });

  const other = await registerPlayer(pool, {
    email: 'drifter-61@atg.local', displayName: 'Drifter', password: LOCAL_CAREER_PASSWORD,
    politics: 'civic', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  });
  const poor = other.spawn.cargoShipId, home = other.spawn.starterPlanetId;
  await exchangeTransaction(pool, async c => {
    await lockGround(c, { ports: [body, home], hulls: [ship, poor] });
    const now = Date.now();
    const forged = starterStores({ human: 0, forged: 1, vess: 0 }, 3);
    await c.query("UPDATE npcs SET people='forged' WHERE bound_host_type='ship' AND bound_host_id=$1", [ship]);
    await c.query(`UPDATE ships SET fuel='{"hot":20}',engine_type='hot',survival=$2,hull_hp=45,
      fuel_as_of=$3,survival_as_of=$3,hull_as_of=$3 WHERE id=$1`, [ship, forged, new Date(now)]);
    const { rows } = await c.query(
      `UPDATE ships s SET status='hovering',x=b.x,y=b.y,docked_body_id=NULL,docked_at=NULL,
        hover_body_id=b.id,engine_type='hot',fuel='{"hot":0.02}',cargo='{}',fuel_as_of=$3
       FROM bodies b WHERE s.id=$1 AND b.id=$2 RETURNING s.*`, [poor, body, new Date(now)]);
    await rebaseShipDrain(c, rows[0], now, 'tank');
    for (const [resource, tons] of [['steel_l', 25], ['fuel_hot', 55], ['fuel_cells', 25], ['water', 40]] as const) {
      await c.query(
        `INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of) VALUES($1,$2,$3,0,$4)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=GREATEST(planet_stock.amount_t,$3),as_of=$4`,
        [body, resource, tons, new Date(now)]);
    }
    await recomputePlanetRates(c, home, now);
    await recomputePlanetRates(c, body, now);
  });
  await undockShip(pool, guest.playerId, ship);
  await setFuelRates(pool, owner, body, { resource: 'ore', rates: { fuel_hot: 0.25 } });
  const lines: [PortService, number][] = [
    ['landing', 1], ['berth', 1], ['parking', 2], ['repair', 0.5], ['fuel_hot', 0.5],
    ['water', 10], ['fuel_cells', 20],
  ];
  for (const [service, unitT] of lines) {
    await setPortTerms(pool, owner, body, { service, mode: 'fixed', resource: 'ore', unitT,
      ally: service === 'parking' ? 'half' : 'same' });
  }
  await setPortTerms(pool, owner, body, { reserve: 'steel_l', tons: 1 });
  const paying = await portBoard(pool, guest.playerId, body);
  const short = await portBoard(pool, other.playerId, body);
  if (!paying.rates || !paying.canRepair || !paying.parking || !short.rates || short.ally ||
      paying.prices.parking.unitT !== 1 || short.prices.parking.unitT !== 2) throw Error('Check the two visitor tariffs.');
  console.info(JSON.stringify({ counter: paying.name, owner, ship, poor }));
}
