/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { MIN_CREW } from '@atg/shared';
import { crewService, type Settlement } from './proofIndustry.js';
import {
  assignCrew, buildShip, dockAtCrusader, fleet, listNpcs, provisionShip, refuelShip,
  transferCargo, undockShip,
} from '../services/ships.js';

/** Last six elapsed days of the local carrier career. A real keel, the first
 * shuttle and just one load of steel. The captain still places the first order. */
export async function prepareDeck(story: Settlement, shuttle: string) {
  const { host, pool } = story, { playerId, bodyId } = host;
  const name = 'Northlight';
  const freight = { resource: 'steel_l', tons: 3 };
  await transferCargo(pool, playerId, shuttle, { ...freight, direction: 'load' }, story.opts);
  await crewService(pool, host, 'shipyard');
  const keel = await buildShip(pool, playerId, bodyId, { category: 'combat', size: 'l', name }, story.opts);
  await host.tick(+keel.completesAt);
  await host.tick(Date.now());
  const ship = (await fleet(pool, playerId, host.nowMs)).find((v) => v.name === name && v.crusader);
  if (!ship) throw Error('The flagship has not left the yard.');
  const free = (await listNpcs(pool, playerId)).filter((person) => !person.boundHostId);
  for (const person of free.slice(0, MIN_CREW.l)) {
    await assignCrew(pool, playerId, ship.id, person.id, story.opts);
  }
  await provisionShip(pool, playerId, ship.id, story.opts);
  await refuelShip(pool, playerId, shuttle, story.opts);
  await undockShip(pool, playerId, shuttle);
  await dockAtCrusader(pool, playerId, shuttle, ship.id);
  await transferCargo(pool, playerId, shuttle, { ...freight, direction: 'unload', carrierId: ship.id });
  const ready = (await fleet(pool, playerId, Date.now())).find((v) => v.id === ship.id);
  if (ready?.status !== 'hovering' || ready.crewCount !== MIN_CREW.l || ready.crusader?.docks.s !== 1 ||
      ready.crusader.stock.steel_l !== freight.tons || ready.crusader.orders.length) {
    throw Error('The captain needs a crewed flagship, one guest and its delivery of steel.');
  }
  console.log(JSON.stringify({ name, crew: ready.crewCount, docks: ready.crusader.docks, freight }));
}
