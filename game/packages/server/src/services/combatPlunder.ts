/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { divideStock } from './groundSteps.js';
import { burnFreight } from '../bourse/deadlines.js';
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { loseHost } from '../custody/incidents.js';
import {observe} from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { stored,display } from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
import { settleClimate } from '../services/civilEngineering.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1/§5 | docs/DESIGN_GUIDE.md §6/§10.3/§11.5 | docs/MANUAL_PLAN.md §6 */
import { GEAR, LEAFLET, censusValue, plunderSelection, unitBuildCost } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import { followWorks } from './works.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { censusTotals } from './exchangeBase.js';
import { grantExchangeClaim, voidExchangeAtPlanet } from './exchange.js';
import { combatMs } from './combatRules.js';
import { reportCombat } from './combatReports.js';

type Hold = pg.QueryResultRow;

async function plunderStock(c: pg.PoolClient, hold: Hold, nowMs: number) {
  const { rows } = await c.query(
    'SELECT * FROM planet_stock WHERE body_id=$1 ORDER BY resource FOR UPDATE', [hold.body_id],
  );
  const retained:Record<string,number>={}
  let keptT = 0;
  let returnedT = 0;
  for (const stock of rows) {
    const total = evalLazy({
      amount: Number(stock.amount_t), ratePerDay: Number(stock.rate_t_per_day), asOfMs: combatMs(stock.as_of),
    }, nowMs, config.TIME_SCALE, { min: 0 });
    const { kept, returned } = divideStock(total);
    if(kept>0)retained[stock.resource]=kept
    keptT += kept;
    returnedT += returned;
    await c.query(
      `UPDATE planet_stock SET amount_t=$3,as_of=$4 WHERE body_id=$1 AND resource=$2`,
      [hold.body_id, stock.resource, kept, new Date(nowMs)],
    );
    if (returned > 0) {
      await grantExchangeClaim(c, hold.body_id, hold.defender_id,
        { resource: stock.resource, tons: returned }, 'plunder', nowMs);
    }
  }
  return { keptT, returnedT,retained };
}

/** Warehoused units and articles share one census budget. In particular
 * splitting a store into many nearly identical items gives no extra floor.
 * Escrow and withdrawn assets never enter a later invader's selection. */
async function plunderReserves(c: pg.PoolClient, hold: Hold, nowMs: number) {
  const { rows: items } = await c.query(
    'SELECT * FROM planet_items WHERE body_id=$1 ORDER BY id FOR UPDATE', [hold.body_id],
  );
  const { rows: units } = await c.query(
    `SELECT * FROM ground_units WHERE body_id=$1 AND status IN ('stored','installing')
       ORDER BY id FOR UPDATE`, [hold.body_id],
  );
  const totals = await censusTotals(c);
  const seized = plunderSelection([
    ...items.map((item) => ({
      id: item.id, value: censusValue(GEAR[item.item_key]?.fabricationCost ?? {}, totals),
    })),
    ...units.map((unit) => ({
      id: unit.id, value: censusValue(unitBuildCost(unit.unit_key, unit.level), totals),
    })),
  ]);
  for (const item of items) {
    if (seized.has(item.id)) continue;
    await c.query('DELETE FROM planet_items WHERE id=$1', [item.id]);
    await grantExchangeClaim(c, hold.body_id, hold.defender_id,
      { itemKey: item.item_key, itemId: item.id }, 'plunder', nowMs);
  }
  for (const unit of units) {
    const taken = seized.has(unit.id);
    await c.query(
      `UPDATE ground_units SET owner_id=$2,status=$3,warehouse_id=$4,
         transition_at=NULL,posture='respond',priority='focus' WHERE id=$1`,
      [unit.id, taken ? hold.owner_id : unit.owner_id, taken ? 'stored' : 'escrow',
        taken ? unit.warehouse_id : null],
    );
  }
  return { seized: seized.size, protected: items.length + units.length - seized.size };
}

/** Only at cession, after sales close. A reserve is usually uncrewed.
 * The existing guest exit lets its owner prepare and retrieve it without
 * inventing a launch, a berth, supplies or permission to store another. */
async function reserveExit(c: pg.PoolClient, hold: Hold): Promise<string[]> {
  const { rows } = await c.query(
    `UPDATE ships SET guest_parked=true,port_collection=true,warehouse_id=NULL,auto_trade='[]'::jsonb
       WHERE id IN (SELECT id FROM ships WHERE docked_body_id=$1 AND owner_id=$2
         AND status='warehoused' AND hull_category<>'personal' ORDER BY id LIMIT $3)
       RETURNING id`, [hold.body_id,hold.defender_id,LEAFLET.ships]);
  return rows.map(r => r.id);
}

async function transferHosts(c: pg.PoolClient, hold: Hold, exits: string[]) {
  const bodyId = hold.body_id;
  const winner = hold.owner_id;
  const { rows: stored } = await c.query(
    `SELECT id,owner_id FROM ships WHERE docked_body_id=$1 AND status='warehoused'
        AND hull_category<>'personal' ORDER BY id FOR UPDATE`, [bodyId],
  );
  const ids = stored.map((s) => s.id).filter(id => !exits.includes(id));
  await c.query(
    `DELETE FROM events WHERE kind IN ('ship_retrieved','auto_trade_check') AND processed_at IS NULL
       AND lower(payload->>'shipId')=ANY($1::text[])`, [[...ids,...exits]],
  );
  await c.query(
    `UPDATE ships SET owner_id=$1,guest_parked=false,auto_trade='[]'::jsonb WHERE id=ANY($2::uuid[])`, [winner, ids],
  );
  // Host attachments transfer with their existing personal binding and
  // rarity, including visiting crews aboard captured reserve spacecraft.
  // Building holders move with the title of the world (§143).
  await c.query(
    `UPDATE npcs SET owner_id=$1 WHERE
          (bound_host_type='planet' AND bound_host_id=$2)
       OR (bound_host_type='ship' AND bound_host_id=ANY($3::uuid[]))`, [winner, bodyId, ids],
  );
  await c.query(
    `UPDATE ground_units SET owner_id=$2,status='installed',posture='respond',priority='focus',
       transition_at=NULL,warehouse_id=NULL WHERE body_id=$1 AND status IN ('installed','returning','impounded')`,
    [bodyId, winner],
  );
  return ids.length;
}

export async function conquer(c: pg.PoolClient, hold: Hold, worldName: string, nowMs: number, ceded = false) {
  await settleClimate(c,hold.body_id,nowMs);
  const { rows: guests } = ceded ? {rows:[]} : await c.query(
    `SELECT owner_id FROM ground_units WHERE body_id=$1 AND status<>'escrow'
     UNION SELECT owner_id FROM ships WHERE docked_body_id=$1 AND status='warehoused'`,
    [hold.body_id],
  );
  // Settle the defenders' works before dividing a store. A sealed world
  // stays stopped through this calculation and wakes in loseHost.
  if ((await c.query('SELECT 1 FROM works WHERE body_id=$1 AND closed_at IS NULL LIMIT 1', [hold.body_id])).rowCount)
    await recomputePlanetRates(c, hold.body_id, nowMs);
  await loseHost(c,hold.body_id,nowMs,'capture');
  await voidExchangeAtPlanet(c, hold.body_id, nowMs, { nextOwner: hold.owner_id, plunder:true });
  const exits = ceded ? await reserveExit(c,hold) : [];
  // Burn sealed freight before the captured stock is split. Neither a
  // parcel nor its replacement is available to the plunder calculation.
  const { rows: freighters } = await c.query(
    `SELECT s.id FROM ships s WHERE s.docked_body_id=$1 AND s.status='warehoused'
       AND s.owner_id IS DISTINCT FROM $2 AND NOT (s.id=ANY($3::uuid[]))
       AND EXISTS (SELECT FROM bourse_parcels p WHERE p.ship_id=s.id)
     ORDER BY s.id FOR UPDATE`, [hold.body_id, hold.owner_id, exits],
  );
  for (const { id } of freighters) await burnFreight(c, id, nowMs);
  // A class may have stopped before this reading. Split only what was left.
  await followWorks(c, hold.body_id, nowMs);
  const stock = await plunderStock(c, hold, nowMs);
  const articles = await plunderReserves(c, hold, nowMs);
  const captured = await transferHosts(c, hold, exits);
  await observe(c,'piracy','award:'+hold.id,nowMs,{kind:'conquest',operation:hold.id,ship:hold.actor_id,world:hold.body_id,
    owner:hold.owner_id,collected:stock.retained,items:articles.seized,hulls:captured})
  // Preserve demographics, colony grants, starter origin, technology,
  // deposits and production queues. Diplomacy revokes the old mandates.
  await c.query(
    `UPDATE bodies SET owner_id=$2,config=coalesce(config,'{}'::jsonb)-'innateOffers'
       WHERE id=$1 AND owner_id=$3`, [hold.body_id, hold.owner_id, hold.defender_id],
  );
  const { rows: displaced } = await c.query(
    `SELECT * FROM ships WHERE owner_id=$1 AND hover_body_id=$2 AND status='hovering'
       ORDER BY id FOR UPDATE`, [hold.defender_id, hold.body_id],
  );
  for (const ship of displaced) await rebaseShipDrain(c, ship, nowMs, 'tank');
  await stored(c,nowMs,{world:hold.body_id})
  await display(c,hold.body_id,nowMs)
  await recomputePlanetRates(c, hold.body_id, nowMs);
  await reportCombat(c, [hold.owner_id, hold.defender_id], {
    incident: hold.id, when: nowMs, kind: 'occupy', title: `Control transferred · ${worldName}`,
    detail: `${stock.keptT.toFixed(2)} T, ${articles.seized} article${articles.seized === 1 ? '' : 's'} and `
      + `${captured} reserve hull${captured === 1 ? '' : 's'} captured. `
      + `${stock.returnedT.toFixed(2)} T and ${articles.protected} article${articles.protected === 1 ? '' : 's'} held for local collection.`,
  });
  const visitors = guests.map((g) => g.owner_id).filter((id) => ![hold.owner_id, hold.defender_id].includes(id));
  await reportCombat(c, visitors, {
    incident: hold.id, when: nowMs, kind: 'occupy', title: `Host world lost · ${worldName}`,
    detail: 'Deployed units and reserve hulls changed hands. Check Defense for surviving collection rights.',
  });
}
