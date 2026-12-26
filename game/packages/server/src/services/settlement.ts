/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {chronicleGovernors} from './chronicle.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–7 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1 | docs/SCHEMA.md §071_exchange_manifest */
import {
  COLONIZER_ITEM_KEY, COLONY_MIN_SETTLERS, GOVERNORS_MAX, HULLS, MIN_CREW,
  RARITY_TIER_INDEX, STARTER_PRE_UNLOCKED, canSettleWithHull, openingCrews, hullCarriesColonizer,
  isGovernorGrade, paxMult, type HullSize, type PlanetSize, type Rarity,
} from '@atg/shared';
import type pg from 'pg';
import { landFreightHulls } from './vehicleFreight.js';
import { freeGroundPosition } from './combatStorage.js';
import { groundItemDestination, storeItem } from './itemStorage.js';
import { cargoItemIds } from './exchangeManifest.js';
import { evalShipFuel, evalShipSurvival } from '../sim/shipDrain.js';

type Row = pg.QueryResultRow;

/** Orders and their delayed resolution check the same manifest and crew.
 * No numeric field projected by the client is authoritative. */
export function validExpedition(ship: Row) {
  if (!canSettleWithHull({ category:ship.hull_category, size:ship.hull_size }) ||
      !hullCarriesColonizer(ship.item_cargo) || ship.settlers < COLONY_MIN_SETTLERS) return false;
  const counts = [ship.settlers_children, ship.settlers_actives, ship.settlers_seniors];
  const hull = HULLS[ship.hull_size==='l'?'civil_l':'civil_m'];
  return counts.every(n=>Number.isSafeInteger(n) && n>=0) &&
    counts.reduce((x,y)=>x+y,0)===ship.settlers &&
    ship.settlers<=Math.floor((hull.pax ?? 0) * paxMult(ship.accessories??[]));
}

interface Crew { id:string; owner_id:string; rarity:Rarity }
export async function expeditionCrew(client:pg.PoolClient,ship:Row) {
  const { rows }=await client.query<Crew>(
    `SELECT id,owner_id,rarity FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1
      ORDER BY id FOR UPDATE`, [ship.id],
  );
  return rows.length>=MIN_CREW[ship.hull_size as HullSize] && rows.every(n=>n.owner_id===ship.owner_id)
    ? rows:null;
}

/** Never evict a standing structure. Reserve the port first on a
 * congested inherited world. On an empty world the canonical sites are
 * the first tile for the depot and the second for the landing facility. */
export async function convertExpedition(client:pg.PoolClient,body:Row,ship:Row,crew:Crew[],nowMs:number) {
  const { rows:sites }=await client.query(
    'SELECT id,key,level,status,tile_index,workforce FROM buildings WHERE body_id=$1 ORDER BY tile_index,id FOR UPDATE',
    [body.id],
  );
  const occupied=new Set(sites.map(s=>s.tile_index));
  const free=Array.from({length:body.tiles},(_,i)=>i).filter(i=>!occupied.has(i));
  // @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1. The settlers take
  // their posts on arrival: a new colony does not start with a slow port. The
  // port first. One left standing, ruined or abandoned, is taken over and staffed.
  const kit=([['spaceport',1],['depot',0]] as const).flatMap(([key,preferred])=>{
    const standing=sites.filter(s=>s.key===key && s.status==='active');
    return (standing.length?standing:[undefined]).map(site=>({key,preferred,site}));
  });
  const elsewhere=sites.filter(s=>!kit.some(k=>k.site===s));
  const crews=openingCrews(kit.map(k=>k.key), ship.settlers,
    ship.settlers_actives-elsewhere.reduce((sum,s)=>sum+Number(s.workforce),0),
    kit.map(k=>k.site?.level ?? 1));
  for (const [i,{key,preferred,site}] of kit.entries()) {
    if (site) {
      await client.query('UPDATE buildings SET workforce=$2,staffed_at=$3 WHERE id=$1',
        [site.id,crews[i],new Date(nowMs)]);
      continue;
    }
    if (!free.length) continue;
    const [tile]=free.splice(Math.max(0,free.indexOf(preferred)),1);
    await client.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,staffed_at,config)
        VALUES ($1,$2,1,$3,'active',$4,$5,'{"investedPaid":{}}')`,
      [body.id,key,tile,crews[i],new Date(nowMs)],
    );
  }
  await client.query(
    `INSERT INTO tech_unlocks(body_id,node_key)
       SELECT $1,unnest($2::text[]) ON CONFLICT DO NOTHING`, [body.id,STARTER_PRE_UNLOCKED],
  );

  const manifest: string[]=ship.item_cargo;
  const ids=cargoItemIds(ship);
  const spent=manifest.indexOf(COLONIZER_ITEM_KEY);
  if(spent<0) throw new Error('Locked expedition lost its colonizer');
  const unload=async(key:string,id?:string|null)=>{
    // A founding vessel is consumed. Retain all of its freight even if
    // inherited storage is saturated, just as on an empty world.
    const { place } = await groundItemDestination(client, body.id);
    await storeItem(client, body.id, key, place?.id ?? null, id);
  };
  for (const [i,key] of manifest.entries()) if(i!==spent) await unload(key,ids[i]);
  for (const key of ship.accessories??[]) await unload(key,ship.accessory_ids?.[key]);
  const { rows: carried } = await client.query(
    "SELECT id,size FROM ground_units WHERE ship_id=$1 AND status='cargo' ORDER BY id FOR UPDATE", [ship.id],
  );
  for (const unit of carried) {
    const place = await freeGroundPosition(client, body.id, unit.size);
    await client.query(
      `UPDATE ground_units SET status='stored',ship_id=NULL,body_id=$2,warehouse_id=$3,
         powered=false,service_at=NULL,transition_at=NULL,posture='hold' WHERE id=$1`,
      [unit.id, body.id, place?.id ?? null],
    );
  }

  await landFreightHulls(client, ship.id, ship.owner_id, body.id, nowMs);

  const {rows:[used]}=await client.query(
    "SELECT count(*)::int AS n FROM npcs WHERE bound_host_type='planet' AND bound_host_id=$1",
    [body.id],
  );
  const places=Math.max(0,(GOVERNORS_MAX[body.size as PlanetSize]??0)-used.n);
  // Stable sort preserves query order (ID) at equal grade.
  const governors=crew.filter(n=>isGovernorGrade(n.rarity))
    .sort((a,b)=>RARITY_TIER_INDEX[b.rarity]-RARITY_TIER_INDEX[a.rarity])
    .slice(0,places);
  if(governors.length) {
    await client.query(
      "UPDATE npcs SET bound_host_type='planet',bound_host_id=$1 WHERE id=ANY($2::uuid[])",
      [body.id,governors.map(n=>n.id)],
    );
    await chronicleGovernors(client,body.id,governors.map(n=>n.id),nowMs);
  }
  await client.query(
    `UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL
       WHERE bound_host_type='ship' AND bound_host_id=$1`, [ship.id],
  );

  const stock:Record<string,number>={...ship.cargo};
  const add=(resource:string,n:number)=>{ if(n>0) stock[resource]=(stock[resource]??0)+n; };
  const supplies=evalShipSurvival(ship,nowMs);
  add('food_1',supplies.food);
  add('water',supplies.water);
  add('oxygen',supplies.oxygen??0);
  add('food_3',supplies.cultured);
  add('fuel_cells',supplies.cells);
  add('silicon',supplies.silicon);
  // Only what the settlers brought. Nothing is created on arrival.
  for(const [resource,tons] of Object.entries((ship.founding_supplies??{}) as Record<string,number>)) add(resource,tons);
  const tank=evalShipFuel(ship,nowMs);
  for(const [type,raw] of Object.entries({...ship.fuel,[tank.type]:tank.units})) {
    if(['hot','cold','gas'].includes(type)) add('fuel_'+type,Number(raw));
  }
  return stock;
}
