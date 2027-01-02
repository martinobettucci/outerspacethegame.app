/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { gameNow } from '../sim/devClock.js';
import { joinTrades, type Trades } from '@atg/shared';
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
import {manifest} from '../messages/catalogue.js';
import { passengersOf, unloadFoundingSupplies } from './foundingSupplies.js';
import { notices, worlds } from '../messages/catalogue.js';
import type pg from 'pg';
import {
  CHARTER_HULL_LIMIT,
  COLONY_MIN_SETTLERS,
  HULLS,
  paxMult,
  settlerManifestTotal,
  breathesFromStock,
  addResidents,
  emptyResidents,
  otherPeoples,
  residentNeeds,
  type FoundingHulls,
  type HullSize,
  type Pyramid,
} from '@atg/shared';
import { combatTransaction } from './combatRules.js';
import { lockGround } from './hullLocks.js';
import { requirePortMovement } from './diplomacyPorts.js';
import { expeditionCrew } from './settlement.js';
import { missing, unavailable, insufficient } from './exchangeBase.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { chronicleColony } from './chronicle.js';

const invalid = () => unavailable(notices.passengersCrewOrBerthChanged);
export async function foundHolding(pool: pg.Pool, owner: string, bodyId: string, request: FoundingHulls) {
  if (!Array.isArray(request) || !request.length || request.length > CHARTER_HULL_LIMIT) invalid();
  const desired = new Map(request.map(({ shipId, manifest }) => [shipId, manifest]));
  if (desired.size !== request.length) invalid();
  return combatTransaction(pool, async (c) => {
    // The place, the transports and the hulls whose accounts follow.
    await lockGround(c, { ports: [bodyId], hulls: [...desired.keys()], owner });
    const {
      rows: [world],
    } = await c.query(
      `SELECT * FROM bodies WHERE id=$1 AND owner_id=$2
      AND body_type='planet' FOR UPDATE`,
      [bodyId, owner],
    );
    if (!world) missing(notices.noHolding);
    if (
      !world.charter_id ||
      !world.awaiting_founders ||
      world.population > 0 ||
      world.colonized_at ||
      world.climate === 'poison' ||
      world.tiles < 1 ||
      world.config?.annihilated
    )
      unavailable(notices.noFoundingPartyLandHolding);
    if (
      (
        await c.query(
          "SELECT 1 FROM exchange_listings WHERE status='open' AND asset_kind='planet' AND asset_id=$1",
          [bodyId],
        )
      ).rowCount
    )
      unavailable(notices.withdrawListedTitleSettling);
    const ids = [...desired.keys()];
    const { rows: ships } = await c.query(
      `SELECT * FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2
      AND docked_body_id=$3 AND status='docked' AND hull_category='civil' AND follow_ship_id IS NULL AND ground_party IS NULL ORDER BY id FOR UPDATE`,
      [ids, owner, bodyId],
    );
    if (ships.length !== ids.length) invalid();
    const now = gameNow();
    if ((await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=ANY($1::uuid[])', [ids])).rowCount)
      unavailable(notices.stopAutomaticInstructionsAboardTransports);
    const group: Pyramid = { children: 0, actives: 0, seniors: 0 };
    let founders = emptyResidents();
    for (const ship of ships) {
      await requirePortMovement(c, ship, now);
      const manifest = desired.get(ship.id);
      if (!manifest || !ship.settlers_origin_body_id || !(await expeditionCrew(c, ship))) invalid();
      const seats = Math.floor(
        (HULLS[`civil_${ship.hull_size as HullSize}`].pax ?? 0) * paxMult(ship.accessories ?? []),
      );
      if (
        !manifest ||
        !Number.isSafeInteger(ship.settlers) ||
        ship.settlers < 1 ||
        ship.settlers > seats ||
        ship.settlers !== settlerManifestTotal(manifest)
      )
        unavailable(notices.checkPassengerTotal);
      for (const key of ['children', 'actives', 'seniors'] as const) {
        const n = manifest[key];
        if (!Number.isSafeInteger(n) || n < 0 || ship['settlers_' + key] !== n) invalid();
        group[key] += n;
      }
      founders = addResidents(founders, passengersOf(ship));
    }
    const residents = settlerManifestTotal(group);
    if (residents < COLONY_MIN_SETTLERS)
      unavailable(manifest.settlers(COLONY_MIN_SETTLERS));
    const before = await recomputePlanetRates(c, bodyId, now);
    if (!before?.awaitingFounders) unavailable(notices.foundingSiteChanged);
    if (breathesFromStock(world.climate)) {
      const day = residentNeeds(founders, true, 0).oxygen + (before.hoverOxygenT ?? 0);
      if ((before.stocks.oxygen ?? 0) + 1e-10 < day)
        insufficient(
          manifest.air(Math.ceil(day * 10000) / 10),
        );
    }
    for (const ship of ships) await unloadFoundingSupplies(c, bodyId, ship, now);
    await c.query(
      `UPDATE ships SET settlers=0,settlers_children=0,settlers_actives=0,
     settlers_seniors=0,settlers_peoples='{}',settlers_trades='{}',settlers_origin_body_id=NULL WHERE id=ANY($1::uuid[])`,
      [ids],
    );
    await c.query(
      `UPDATE bodies SET awaiting_founders=false,population=$2,pop_children=$3,pop_seniors=$4,
     peoples=$6,trades=$7,colonized_at=$5,pop_as_of=$5 WHERE id=$1`,
      [bodyId, residents, group.children, group.seniors, new Date(now), otherPeoples(founders),
        ships.reduce((t:Trades,s)=>joinTrades(t,s.settlers_trades),{})],
    );
    await chronicleColony(c, bodyId, owner, now);
    await recomputePlanetRates(c, bodyId, now);
    return { id: bodyId, people: group, residents };
  }, worlds.pending);
}
