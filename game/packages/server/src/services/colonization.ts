/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { gameNow } from '../sim/devClock.js';
import { joinTrades, splitTrades } from '@atg/shared';
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
import { loadFoundingSupplies, passengersOf, unloadFoundingSupplies } from './foundingSupplies.js';
import { orderTransaction } from './orderTransaction.js';
import {thinShifts} from '../sim/shifts.js';
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { guards, notices } from '../messages/catalogue.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
import { hasHold } from '../custody/incidents.js';
import { canSettleStarter, assertOffSiege } from './combatRules.js';
import { validExpedition, expeditionCrew } from './settlement.js';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Settlers & colonization”; docs/GAME_BOOK.md §12/§19; docs/DESIGN_GUIDE.md §3.2-v2/§12. */
/**
 * Colonisation — GB §19/§14/§12, DG §12/§3.2/§10.3.
 *
 * Le Civil M/L embarque un colonisateur portable et le manifeste.
 * Le stock initial accompagne cet item. Les risques de voyage et le
 * règlement à l'échéance sont matérialisés par les handlers.
 */
import {
  AGE_KEYS, addResidents, afterDeparture, apportionPeoples, hasLivingResidents, otherPeoples, PEOPLES, residentsOf, residentTotals,
  type OtherPeoples, type Residents,
  canColonizeBody, hasResidents,
  canSettleWithHull,
  COLONY_ESTABLISH_HOURS,
  COLONY_MIN_SETTLERS,
  hullCarriesColonizer,
  HULLS,
  normalizeDemographicCounters,
  paxMult,
  settlerManifestTotal,
  type HullCategory,
  type HullSize,
  type SettlerManifest,
} from '@atg/shared';
import type pg from 'pg';
import { surfaceStrike } from '../sim/debrisHit.js';
import { enqueue } from '../sim/events.js';
import { extinguishPlanet } from '../sim/extinction.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { CommandError } from './planets.js';
import { requireOpenQuay } from './quay.js';
import { lockStationedShip, requirePortMovement } from './diplomacyPorts.js';

/** Le monde à quai, possédé par le joueur (FOR UPDATE). */
async function lockDockedOwnedWorld(
  client: pg.PoolClient,
  playerId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ship: Record<string, any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<Record<string, any>> {
  if (ship.status !== 'docked' || !ship.docked_body_id) {
    throw new CommandError('not_available', notices.dockShipTransferringSettlers);
  }
  const { rows } = await client.query(
    `SELECT * FROM bodies WHERE id = $1 FOR UPDATE`,
    [ship.docked_body_id],
  );
  if (!rows[0] || rows[0].owner_id !== playerId) {
    throw new CommandError('forbidden', notices.doNotOwnWorld);
  }
  await requireWorldService(client,ship.docked_body_id,'staff',true);
  return rows[0];
}

/** Who travels. The order names the Forged and the Vess, everyone else being
 * human. Without that choice each people leaves in its own share. */
function chosenPeoples(source: Residents, manifest: SettlerManifest, chosen: OtherPeoples | undefined): Residents {
  if (!chosen) return apportionPeoples(source, manifest);
  const travellers = residentsOf(manifest, chosen);
  const named = residentTotals(travellers);
  for (const age of AGE_KEYS) {
    if (named[age] !== manifest[age] || PEOPLES.some((people) => travellers[people][age] > source[people][age] + 1e-9)) {
      throw new CommandError('not_available', notices.tooFewOfPeople);
    }
  }
  return travellers;
}

/**
 * Embarque/débarque explicitement les trois catégories de settlers — la
 * population ne voyage QUE par coque Civil, et sa manutention exige un
 * spaceport actif sur le monde habité (DG §3.2-v2 j). AUCUNE garde morale :
 * retirer les actifs réduit simplement le staff dans la même proportion.
 */
export async function transferSettlers(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  input: SettlerManifest & { direction: 'embark' | 'disembark'; abandon?:string; peoples?: OtherPeoples },
  opts: { nowMs?: number } = {},
): Promise<{ settlers: number; manifest: SettlerManifest }> {
  const manifest: SettlerManifest = {
    children: Number(input.children),
    actives: Number(input.actives),
    seniors: Number(input.seniors),
  };
  if (
    Object.values(manifest).some(
      (count) => !Number.isFinite(count) || !Number.isInteger(count) || count < 0,
    )
  ) {
    throw new CommandError('not_available', notices.enterZeroOrMoreSettlers);
  }
  const count = settlerManifestTotal(manifest);
  if (count <= 0) throw new CommandError('not_available', notices.selectLeastOneSettlerTransfer);
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const ship = await lockStationedShip(client, playerId, shipId);
    await requirePortMovement(client, ship, nowMs);
    if (ship.ground_party) throw new CommandError('not_available', guards.groundReturn);
    if (ship.hull_category !== 'civil') {
      throw new CommandError(
        'not_available',
        notices.civilShipsCarrySettlers,
      );
    }
    const world = await lockDockedOwnedWorld(client, playerId, ship);
    const { rows: port } = await client.query(
      `SELECT 1 FROM buildings
       WHERE body_id = $1 AND key = 'spaceport' AND status = 'active'`,
      [world.id],
    );
    if (!port[0]) {
      throw new CommandError(
        'not_available',
        notices.needActiveSpaceportHereTransfer,
      );
    }

    // Matérialise la population à l'instant t (pop_daily la fait vivre).
    const snap = await recomputePlanetRates(client, world.id, nowMs);
    if (!snap) throw new CommandError('not_found', notices.planetNotFound);
    await requireOpenQuay(client, ship, nowMs);

    if (input.direction === 'embark') {
      const hull =
        HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`];
      const pax = Math.floor((hull?.pax ?? 0) * paxMult(ship.accessories ?? []));
      if (ship.settlers + count > pax) {
        throw new CommandError(
          'not_available',
          notices.notEnoughSeats(ship.settlers + count, pax),
        );
      }
      if (ship.settlers > 0 && ship.settlers_origin_body_id !== world.id) {
        throw new CommandError(
          'not_available',
          notices.settlersAnotherWorldAreAboard,
        );
      }
      if (
        manifest.children > snap.pyramid.children + 1e-9 ||
        manifest.actives > snap.pyramid.actives + 1e-9 ||
        manifest.seniors > snap.pyramid.seniors + 1e-9
      ) {
        throw new CommandError(
          'not_available',
          notices.tooFewResidentsLeastOne,
        );
      }
      const remainingPyramid = {
        children: snap.pyramid.children - manifest.children,
        actives: snap.pyramid.actives - manifest.actives,
        seniors: snap.pyramid.seniors - manifest.seniors,
      };
      const remaining =
        remainingPyramid.children + remainingPyramid.actives + remainingPyramid.seniors;
      const travellers = chosenPeoples(snap.residents, manifest, input.peoples);
      const skills=splitTrades(snap.trades,snap.pyramid,manifest);
      const leaving=!hasResidents(remaining)
      if(leaving ? input.abandon!==world.id : input.abandon!==undefined)
        throw new CommandError('not_available',notices.reviewPopulationConfirmWhetherAbandon)
      // A voluntary departure cannot abandon people posted outside this census.
      if (leaving && (await client.query(
        "SELECT FROM ground_operations WHERE body_id=$1 AND phase='fighting'",[world.id])).rowCount)
        throw new CommandError('not_available',guards.groundResidents);
      if(leaving && await hasHold(client,world.id))
        throw new CommandError('not_available',notices.resolveAllCustodyReceiptsPlanet);
      const counters = normalizeDemographicCounters(snap.demoCounters);
      counters.exodus.children += manifest.children;
      counters.exodus.actives += manifest.actives;
      counters.exodus.seniors += manifest.seniors;
      await client.query(
        `UPDATE bodies SET population = $2, pop_children = $3, pop_seniors = $4,
             demo_counters = $5, pop_as_of = to_timestamp($6 / 1000.0), peoples = $7, trades = $8
         WHERE id = $1`,
        [
          world.id,
          remaining,
          remainingPyramid.children,
          remainingPyramid.seniors,
          JSON.stringify(counters),
          nowMs,
          otherPeoples(afterDeparture(snap.residents, travellers)), skills.left,
        ],
      );
      await client.query(
        `UPDATE ships SET settlers = settlers + $2,
             settlers_children = settlers_children + $3,
             settlers_actives = settlers_actives + $4,
             settlers_seniors = settlers_seniors + $5,
             settlers_origin_body_id = $6,
             settlers_peoples = $7, settlers_trades = $8
         WHERE id = $1`,
        [
          shipId,
          count,
          manifest.children,
          manifest.actives,
          manifest.seniors,
          world.id,
          otherPeoples(addResidents(passengersOf(ship), travellers)), joinTrades(ship.settlers_trades,skills.moved),
        ],
      );

      if (manifest.actives > 0 && !leaving) {
        await thinShifts(client,world.id,snap.pyramid.actives,remainingPyramid.actives);
      }
      if (leaving) {
        // This boarding is the last order the world can carry out for them.
        const { rows: boarded } = await client.query('SELECT * FROM ships WHERE id=$1', [shipId]);
        await loadFoundingSupplies(client, world.id, boarded, nowMs, 'ifStocked');
        await extinguishPlanet(
          client,
          { bodyId: world.id, pyramid: remainingPyramid, demoCounters: counters },
          nowMs,
          { countRemainingAsDeaths: remaining > 1e-9 },
        );
      } else {
        await recomputePlanetRates(client, world.id, nowMs);
      }
    } else {
      if (
        Number(ship.settlers_children ?? 0) < manifest.children ||
        Number(ship.settlers_actives ?? 0) < manifest.actives ||
        Number(ship.settlers_seniors ?? 0) < manifest.seniors
      ) {
        throw new CommandError(
          'not_available',
          notices.tooFewSettlersAboardOne,
        );
      }
      const travellers = chosenPeoples(passengersOf(ship), manifest, input.peoples);
      const skills=splitTrades(ship.settlers_trades,{actives:ship.settlers_actives,seniors:ship.settlers_seniors},manifest);
      // Débordement de popCap permis : la cloche (§3.4) punit, pas nous.
      await client.query(
        `UPDATE bodies SET population = $2, pop_children = $3, pop_seniors = $4,
           pop_as_of = to_timestamp($5 / 1000.0), peoples = $6, trades = $7
         WHERE id = $1`,
        [
          world.id,
          snap.population + count,
          snap.pyramid.children + manifest.children,
          snap.pyramid.seniors + manifest.seniors,
          nowMs,
          otherPeoples(addResidents(snap.residents, travellers)),joinTrades(snap.trades,skills.moved),
        ],
      );
      if (count === ship.settlers) await unloadFoundingSupplies(client, world.id, ship, nowMs);
      await client.query(
        `UPDATE ships SET settlers = settlers - $2,
           settlers_children = settlers_children - $3,
           settlers_actives = settlers_actives - $4,
           settlers_seniors = settlers_seniors - $5,
           settlers_peoples = $6, settlers_trades = $7,
           settlers_origin_body_id = CASE WHEN settlers - $2 = 0 THEN NULL
                                          ELSE settlers_origin_body_id END
         WHERE id = $1`,
        [shipId, count, manifest.children, manifest.actives, manifest.seniors,
          otherPeoples(afterDeparture(passengersOf(ship), travellers)),skills.left],
      );
      await recomputePlanetRates(client, world.id, nowMs);
    }
    const { rows: after } = await client.query(
      `SELECT settlers, settlers_children, settlers_actives, settlers_seniors
       FROM ships WHERE id = $1`,
      [shipId],
    );
    return {
      settlers: after[0].settlers,
      manifest: {
        children: after[0].settlers_children,
        actives: after[0].settlers_actives,
        seniors: after[0].settlers_seniors,
      },
    };
  });
}

/**
 * Colonise le monde sauvage sous la coque : 72 h d'établissement via
 * événement. Réservation anti-course : refus transactionnel si un
 * colony_established non traité vise déjà ce corps.
 */
export async function colonizeShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date; bodyId: string }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const ship = await lockStationedShip(client, playerId, shipId);
    if (ship.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
    await requirePortMovement(client, ship, nowMs);
    if (ship.ground_party) throw new CommandError('not_available', guards.groundReturn);
    if (ship.status !== 'hovering' || !ship.hover_body_id) {
      throw new CommandError('not_available', notices.hoverOverWorldWantColonize);
    }
    if (!canSettleWithHull({ category: ship.hull_category, size: ship.hull_size })) {
      throw new CommandError('not_available', notices.useCivilMOrL);
    }
    if (!hullCarriesColonizer(ship.item_cargo)) {
      throw new CommandError(
        'not_available',
        notices.loadColonizerIntoHoldSpaceport,
      );
    }
    if (ship.settlers < COLONY_MIN_SETTLERS) {
      throw new CommandError(
        'not_available',
        notices.colonyManifestShort(COLONY_MIN_SETTLERS, ship.settlers),
      );
    }
    if ((await client.query('SELECT FROM bourse_parcels WHERE ship_id=$1', [ship.id])).rowCount) {
      throw new CommandError('not_available', notices.deliverSealedFreightFoundingColony);
    }
    if (!validExpedition(ship)) {
      throw new CommandError('not_available', notices.checkNumberSeatsAgeGroups);
    }
    if (!ship.founding_supplies) {
      throw new CommandError('not_available', hasLivingResidents(passengersOf(ship))
        ? notices.foundingSuppliesAbsent : notices.foundingCoolantAbsent);
    }
    if (!await expeditionCrew(client, ship)) {
      throw new CommandError('not_available', notices.assignFullCrewFoundingColony);
    }
    const { rows: attached } = await client.query(
      'SELECT 1 FROM ships WHERE transfer_target_id = $1 LIMIT 1', [ship.id],
    );
    if (ship.transfer_target_id || attached.length || ship.claiming_target_id || ship.harvesting_star_id) {
      throw new CommandError('not_available', notices.finishCurrentOperationFoundingColony);
    }
    await assertOffSiege(client, ship.hover_body_id);
    const { rows: bodies } = await client.query(
      `SELECT * FROM bodies WHERE id = $1 FOR UPDATE`,
      [ship.hover_body_id],
    );
    const body = bodies[0];
    if (!body) throw new CommandError('not_found', notices.worldNotFound);
    if (!(await canSettleStarter(client, body.id, playerId, nowMs))) {
      throw new CommandError('forbidden', notices.foundingAccountResettleProtectedWorld);
    }
    const eligible = canColonizeBody({
      bodyType: body.body_type,
      ownerId: body.owner_id,
      climate: body.climate,
      annihilated: Boolean(body.config?.annihilated),
    });
    if (!eligible.ok) {
      const unbuildable = ['poison_unbuildable', 'annihilated'].includes(
        eligible.reason ?? '',
      );
      throw new CommandError(
        unbuildable ? 'unbuildable' : 'not_available',
        eligible.reason === 'annihilated'
          ? notices.worldWasAnnihilatedNeverBe
          : eligible.reason === 'poison_unbuildable'
            ? notices.poisonWorldsCannotSupportColony
          : notices.chooseUnclaimedPlanetColonize,
      );
    }
    const { rows: pending } = await client.query(
      `SELECT 1 FROM events
       WHERE kind = 'colony_established' AND processed_at IS NULL
         AND payload->>'bodyId' = $1`,
      [body.id],
    );
    if (pending[0]) {
      throw new CommandError('not_available', notices.colonyAlreadyBeingEstablishedHere);
    }
    const completesAt = new Date(
      nowMs + (COLONY_ESTABLISH_HOURS * 3600 * 1000) / timeScale,
    );
    await surfaceStrike(client, ship, 'landing', nowMs);
    // Le colonisateur autorise l'atterrissage sur un monde libre.
    // Le drain de survol se désarme (statut colonizing exempt, GB §7).
    await client.query(
      `UPDATE ships SET status = 'colonizing', docked_body_id = $2,
         hover_body_id = NULL, docked_at = to_timestamp($3 / 1000.0) WHERE id = $1`,
      [shipId, body.id, nowMs],
    );
    const landed = { ...ship, status: 'colonizing', docked_body_id: body.id, hover_body_id: null };
    await rebaseShipDrain(client, landed, nowMs, 'none');
    await enqueue(client, 'colony_established', completesAt, {
      shipId,
      bodyId: body.id,
      playerId,
      startedAt: nowMs,
    });
    return { completesAt, bodyId: body.id };
  });
}
