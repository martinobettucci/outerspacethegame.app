/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/SCHEMA.md §167 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 */
/** @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { clearRepairs, heldAtPort, settlePort, timeWorkshop } from '../services/portLedger.js';
import { items } from '../services/portAccounting.js';
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { freeWorkers } from '@atg/shared';
import { bringWorks, dayMs, finishSite, openWorks, paceSites, serveSites, workQueue, writeWorks,
  type SchoolClock, type ServedWorks, type SiteWork } from '../services/works.js';
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { GENERIC_MINE, schoolWork, tradeFactor, tradesForResidents, tradeTotal, workDone, type PacedWork, type Trades } from '@atg/shared';
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O5-22 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { workingWorld,display } from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Industry”/“Efficiency engine” and §P2.pop; docs/GAME_BOOK.md §9/§10; docs/DESIGN_GUIDE.md §3.2-v2/§3.3/§3.3b/§3.4/§6. */
/**
 * Rebase d'une planète : matérialise stocks & gisements, recalcule les
 * débits (production.ts, pur), écrit les nouveaux taux et replanifie les
 * événements de bord. S'exécute DANS la transaction appelante ; le
 * verrou FOR UPDATE du corps sérialise les rebases d'une même planète.
 */
import {
  BASE_STORAGE_ALLOWANCE_T,
  buildingBonus, buildingPostSupply, postRecoveryDays, type BuildingHolder,
  depotStorageT,
  breathesFromStock,
  type BuildingKey,
  BUILDINGS,
  type Climate,
  type FarmLine,
  governanceMultiplier,
  crewNeeds,
  emptyResidents,
  emptyWatch,
  residentNeeds,
  residentsOf,
  type ClockFamily,
  type Residents,
  keptForPeople,
  nextTeamDay,
  teamMix,
  isService,
  lineCrew,
  SERVICE_EFFECTS,
  settleShift,
  type ShiftInput,
  settlingDays,
  type ServiceKey,
  type ServicePost,
  type ServiceCrew,
  type ServiceRates,
  standbyShare,
  type StandbyLack,
  type TeamMix,
  isAmmSlot,
  landPlots,
  landPower,
  landUpkeep,
  type PlanetSize,
  type Quality,
  type Rarity,
  RARITY_TIER_INDEX,
  REPAIR_STEEL_T_PER_HP,
  repairHpPerDay,
  type ResourceId,
  type Watch,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { generationAt } from './skyGeneration.js';
import { darkenPlots, landRow, switchPlots, type LandRow } from './landPower.js';
import { enqueue } from './events.js';
import { crossingTime, evalLazy, gameDaysToRealMs, type LazyQuantity, whenReaches } from './lazy.js';
import {
  computeRates,
  storageReading,
  type IndustryState,
  type RatesInput,
  type RatesResult,
} from './production.js';
import { refreshTracking } from '../services/pursuitWatch.js';
import { keepOpenQuays } from '../services/serviceRates.js';
import { settleDeathClocks } from './survival.js';
import { evalShipHull, rebaseShipDrain, evalShipFuel, spentProbe, readCrews, shipRation, hoverFuelDue, survivalOverdue } from './shipDrain.js';

/** Coque du propriétaire en survol — candidate au drain planétaire (GB §7).
 * Ligne `ships` COMPLÈTE : le rebase en cascade touche aussi la SURVIE —
 * une ligne partielle écraserait les provisions (régression corrigée,
 * chunk AE). */
interface HoverShip extends Record<string, unknown> {
  id: string;
  hull_category: string;
  hull_size: string | null;
  /** fuel_<type> consommé par cette coque. */
  resource: ResourceId;
  needPerDay: number;
  /** Qui se nourrit ici, économies de bord comprises (DG §4.2). */
  watch: Watch;
}

export interface ProductionSnapshot {
  readonly sealedMs?: number;
  readonly nextSkyMs?: number | null;
  artificial:boolean;
  bodyId: string;
  ownerId: string | null;
  awaitingFounders?:boolean;
  hoverOxygenT?:number;
  size: PlanetSize;
  quality: Quality;
  climate: Climate;
  population: number;
  /** Pyramide v2 (actives dérivés : population − enfants − seniors). */
  pyramid: { children: number; actives: number; seniors: number };
  /** The same residents, people by people. */
  residents: Residents;
  /** Actives able to work now: a Forged on standby holds no post. */
  workforce: number;
  /** Share of the posts really held: 1, less when Forged are on standby. */
  hands: number;
  /** What `rates` was computed from, for the estimates of the owner. */
  rateInput: RatesInput;
  trades: Trades;
  /** Former clock to discard if the last pupil has left. */
  hadSchool?: boolean;
  /** Chassis the owner still wants built. */
  chassisOrder: number;
  /** Forged still to take apart (DAT §14.191). */
  chassisRecycle: number;
  /** Échéances FIXES des horloges de mort en cours (ISO), par famille. */
  clockDeadlines: Partial<Record<ClockFamily, string>>;
  /** Compteurs cumulés morts/exodés par catégorie (intel, BD). */
  demoCounters: unknown;
  /** Jours consécutifs au-dessus de la tolérance de chômage (§g). */
  unempOverDays: number;
  /** Date de colonisation (grâce 14 j — chômage inerte). */
  colonizedAtMs: number | null;
  illness: number;
  popAsOfMs: number | null;
  /** Rounding credit for the next apportionment of crews. */
  workforceRemainder?: number;
  storageCapT: number;
  /** Only the owner may see the identities. */
  holders: Record<string, BuildingHolder>;
  /** Crew rates by kind and the active benefits by service or site. */
  serviceRates: ServiceRates;
  /** Share of the posts that the Forged on standby leave empty, and what they lack. */
  standby: { share: number; lacks: StandbyLack[] };
  /** The last benefit seen by the owner and the borrowers of a telescope. */
  formerSight: number;
  /** The port as the world had it written before this computation. */
  formerPort: { rate: number; openQuays: Record<string, number> | undefined };
  /** The crew behind the service of each active building, by its id. */
  serviceCrews: Record<string, ServiceCrew>;
  stocks: Partial<Record<ResourceId, number>>;
  /** Réserves AMM par ressource (stock physique, hors `stocks`). */
  pooled: Partial<Record<ResourceId, number>>;
  pooledT: number;
  deposits: Partial<Record<ResourceId, number>>;
  depositInitial: Partial<Record<ResourceId, number>>;
  industries: IndustryState[];
  buildings: {
    id: string;
    key: BuildingKey;
    level: 1 | 2 | 3;
    status: string;
    workforce: number;
    runPct: number;
    recipe: string | null;
    lines: FarmLine[] | null;
  }[];
  hoverShips: HoverShip[];
  /** Coques du propriétaire À QUAI en réparation (hp < max, atelier actif). */
  repairShips: (Record<string, unknown> & {
    id: string;
    repairHpPerDay: number;
    portHpPerDay: number;
    portUntilMs: number | null;
  })[];
  /** Game days before a short service gains from a team that has settled. */
  serviceSettles: number | null;
  rates: RatesResult;
  /** What the rates were settled from. Absent for a sealed world. */
  shift: ShiftInput | null;
  /** Industries under works, as they will run once the works end. */
  idle: IndustryState[];
  /** The artificial land, its open plots and whether they have power now. */
  land: { id: string; plots: number; powered: boolean; since: Date | null } | null;
  /** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143. The works of the world.
   * Their takes are already in `rates`. */
  works: ServedWorks;
  /** A conversion paid in this interval. Read-only views project the same
   * end as the writer, which also closes this account under the body lock. */
  deliveredMine?: SiteWork;
}

const toMs = (d: Date | string) => new Date(d).getTime();

/** Old rations and teaching are already settled at the change of control.
 * Until the next count the same pupils may resume at the same place. */
export function schoolDuringOccupation(lesson: PacedWork, closed: boolean): PacedWork {
  if (workDone(lesson)) return lesson;
  if (closed) return { ...lesson, state:'suspended', waitingFor:[] };
  return lesson.state === 'suspended' ? { ...lesson, state:'waiting' } : lesson;
}

/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140. The team of
 * a new building starts at the end of its works; the others keep their time. */
function idlePosts(
  rows: { id: string; key: string; level: number; status: string; recipe: string | null; lines: FarmLine[] | null;
    workforce: number; run_pct: number; config: Record<string, unknown> | null; staffed_at: Date | null }[],
  trades: Trades, adults: number, teamDays: (staffedAt: Date | null) => number | undefined,
  holders: ProductionSnapshot['holders'],
): IndustryState[] {
  return rows.flatMap<IndustryState>((b) => {
    const perDay = BUILDINGS[b.key as BuildingKey]?.batchesPerDayByLevel;
    if (b.status !== 'constructing' || !perDay || !b.recipe) return [];
    const level = Number(b.config?.upgradeTo ?? b.level) as 1 | 2 | 3;
    // Its first works still go on: nobody has settled yet.
    const recipe = b.config?.genericMine ? GENERIC_MINE.recipe : b.recipe;
    if (recipe === GENERIC_MINE.recipe) return [{ buildingId: b.id, key: b.key, level, recipe,
      baseBatchesPerDay: GENERIC_MINE.totalPerDay, workforce: 0, runPct: b.run_pct }];
    const days = b.config?.upgradeTo ? teamDays(b.staffed_at) : 0;
    return [{ buildingId: b.id, key: b.key, level, recipe, lines: b.lines,
      baseBatchesPerDay: perDay[level - 1]! * tradeFactor(recipe, trades.active, adults),
      ...(holders[b.id] && { postBonus: buildingBonus(b.key as BuildingKey, holders[b.id], holders[b.id]!.supplied) }),
      workforce: b.workforce, runPct: b.run_pct,
      ...(days !== undefined && { staffedDays: Math.max(0, days) }) }];
  });
}

/** Recreate the lazy lines at the paid instant. All consumers, including
 * other works, can use the new materials from this instant alone. */
function afterDelivery(
  paid: ProductionSnapshot, at: number, nowMs: number,
  stocks: ProductionSnapshot['stocks'], deposits: ProductionSnapshot['deposits'],
) {
  const lines: Partial<Record<ResourceId, LazyQuantity>> = {};
  const resources = new Set([...Object.keys(paid.stocks), ...Object.keys(paid.rates.stockRates)] as ResourceId[]);
  for (const r of resources) {
    const line = { amount: paid.stocks[r] ?? 0, ratePerDay: paid.rates.stockRates[r] ?? 0, asOfMs: at };
    lines[r] = line;
    stocks[r] = evalLazy(line, nowMs, config.TIME_SCALE, { min: 0 });
  }
  const veins: Partial<Record<ResourceId, LazyQuantity>> = {};
  for (const r of Object.keys(paid.deposits) as ResourceId[]) {
    const line = { amount: paid.deposits[r]!, ratePerDay: paid.rates.depositRates[r] ?? 0, asOfMs: at };
    veins[r] = line;
    deposits[r] = evalLazy(line, nowMs, config.TIME_SCALE, { min: 0 });
  }
  const turnAtMs = paid.works.nextMs === null ? null : at + paid.works.nextMs;
  const open = workQueue(paid.works.works, paid.works.school).map(w => ({ ...w, turnAtMs }));
  return bringWorks(open, lines, stocks, paid.works.kept, nowMs, { lines: veins, amounts: deposits });
}

/**
 * Charge et matérialise l'état de production d'une planète à `nowMs`.
 * `forUpdate` verrouille les lignes (chemin d'écriture).
 */
export async function loadProductionSnapshot(
  client: pg.PoolClient,
  bodyId: string,
  nowMs: number,
  opts: { forUpdate?: boolean; settleServices?: boolean; landOn?: boolean } = {},
): Promise<ProductionSnapshot | null> {
  const lock = opts.forUpdate ? ' FOR UPDATE' : '';
  const { rows: bodyRows } = await client.query(
    `SELECT id, owner_id, seed, size, quality, climate, tiles, population, awaiting_founders,
            pop_children, pop_seniors, peoples, trades, illness, pop_as_of, clock_deadlines,
            demo_counters, unemp_over_days, colonized_at, config, chassis_order, chassis_recycle, service_rates, workforce_remainder
     FROM bodies WHERE id = $1 AND body_type = 'planet'${lock}`,
    [bodyId],
  );
  const body = bodyRows[0];
  if (!body) return null;

  // A separate statement observes a seal committed while the body
  // lock was waiting. Physical stock remains on its original rows.
  const { rows: [stopped] } = await client.query(
    'SELECT sealed_ms FROM sleeping_worlds WHERE body_id=$1', [bodyId],
  );
  // Only a full rebase changes the previous rate. A preview, even a
  // locked one, must leave the order and its original clock together.
  const ended = new Set<string>();
  const jobs = opts.settleServices ? await settlePort(client, bodyId, nowMs, false, ended) : undefined;
  const { rows: stockRows } = await client.query(
    `SELECT resource, amount_t, rate_t_per_day, as_of FROM planet_stock
     WHERE body_id = $1${lock}`,
    [bodyId],
  );
  const stocks: Partial<Record<ResourceId, number>> = {};
  const stockLines: Partial<Record<ResourceId, LazyQuantity>> = {};
  for (const r of stockRows) {
    const line = { amount: r.amount_t, ratePerDay: r.rate_t_per_day, asOfMs: toMs(r.as_of) };
    stockLines[r.resource as ResourceId] = line;
    stocks[r.resource as ResourceId] = evalLazy(line, nowMs, config.TIME_SCALE, { min: 0 });
  }

  const { rows: depositRows } = await client.query(
    `SELECT resource, initial_t, amount_t, rate_t_per_day, as_of FROM deposits
     WHERE body_id = $1${lock}`,
    [bodyId],
  );
  const deposits: Partial<Record<ResourceId, number>> = {};
  const veins: Partial<Record<ResourceId, LazyQuantity>> = {};
  const depositInitial: Partial<Record<ResourceId, number>> = {};
  for (const r of depositRows) {
    const line = { amount: r.amount_t, ratePerDay: r.rate_t_per_day, asOfMs: toMs(r.as_of) };
    veins[r.resource as ResourceId] = line;
    deposits[r.resource as ResourceId] = evalLazy(line, nowMs, config.TIME_SCALE, { min: 0 });
    depositInitial[r.resource as ResourceId] = r.initial_t;
  }

  const { rows: buildingRows } = await client.query(
    `SELECT b.id,b.key,b.level,b.status,b.tile_index,b.workforce,b.run_pct,b.recipe,b.lines,b.config,b.staffed_at,
            (to_jsonb(b)->>'power_cut_at')::timestamptz AS power_cut_at,b.combat_hp,b.abandoned_at,b.repair_due_at,n.id AS holder_id,n.people,n.role,n.rarity,n.gender,n.face,n.stat_rolls
       FROM buildings b LEFT JOIN npcs n ON n.building_id=b.id AND n.owner_id=$2
      WHERE b.body_id=$1 ORDER BY b.created_at,b.id`,
    [bodyId, body.owner_id],
  );
  // The plots of the artificial land take the state of their structure before
  // anything reads them. A site that ended its works in the dark stays dark.
  const structure: LandRow | undefined = landRow(buildingRows);
  const plots = landPlots(structure && { ...structure, upgradeTo: structure.config?.upgradeTo });
  const landOn = opts.landOn ?? structure?.power_cut_at == null;
  if (structure) darkenPlots(buildingRows, body.tiles, landOn);

  // Réserves des pools AMM (marchés ACTIFS) : stock PHYSIQUE de la planète
  // — elles comptent dans le cap de stockage (DG §3.3b) et le census.
  const pooled: Partial<Record<ResourceId, number>> = {};
  let pooledT = 0;
  const advances = await client.query(
    "SELECT * FROM port_receipts WHERE body_id=$1 AND state='open'", [bodyId]);
  for (const receipt of advances.rows) {
    for (const [resource, tonnes] of items(heldAtPort(receipt, nowMs))) {
      pooled[resource] = (pooled[resource] ?? 0) + tonnes;
      pooledT += tonnes;
    }
  }
  for (const b of buildingRows) {
    if (b.key !== 'market' || !['active','occupied','unpowered'].includes(b.status)) continue;
    const slots = Array.isArray(b.config?.slots) ? b.config.slots : [];
    for (const slot of slots) {
      if (!isAmmSlot(slot)) continue;
      pooled[slot.pool.x as ResourceId] =
        (pooled[slot.pool.x as ResourceId] ?? 0) + slot.pool.rx;
      pooled[slot.pool.y as ResourceId] =
        (pooled[slot.pool.y as ResourceId] ?? 0) + slot.pool.ry;
      pooledT += slot.pool.rx + slot.pool.ry;
    }
  }

  // Coques du PROPRIÉTAIRE en survol : leur drain de loitering frappe le
  // stock planétaire (GB §7 — resupply round-trips). Les coques d'autrui
  // en survol paient leur propre réservoir (jamais le stock d'ici).
  const hoverShips: HoverShip[] = [];
  const hoverFuelNeeds: Partial<Record<ResourceId, number>> = {};
  const hoverCrews: { watch: Watch; air: boolean }[] = [];
  const bestWorkshop = buildingRows
    .filter((b) => b.key === 'workshop' && b.status === 'active')
    .reduce((best, b) => Math.max(best, Number(b.level)), 0);
  // @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134. The hulls above and at the
  // quay are read apart, so they are first taken together, by identifier.
  if (body.owner_id && opts.forUpdate) {
    await client.query(
      `SELECT id FROM ships
       WHERE (hover_body_id=$1 AND owner_id=$2 AND status='hovering')
          OR (docked_body_id=$1 AND status='docked'
              AND ($3::int > 0 OR hull_wear_hp_per_day > 0 OR hull_repair_hp_per_day > 0 OR port_repair_until_ms IS NOT NULL))
       ORDER BY id FOR UPDATE`, [bodyId, body.owner_id, bestWorkshop]);
  }
  if (body.owner_id) {
    const { rows: shipRows } = await client.query(
      `SELECT * FROM ships
       WHERE hover_body_id = $1 AND owner_id = $2 AND status = 'hovering'
       ORDER BY id${lock}`,
      [bodyId, body.owner_id],
    );
    const crews = await readCrews(client, shipRows.map((s) => s.id));
    for (const s of shipRows) {
      if(survivalOverdue(s,nowMs)||spentProbe(s,nowMs))continue;
      const needPerDay=await hoverFuelDue(client,s);
      const watch=shipRation(s,crews.get(s.id)??emptyWatch(),nowMs)??emptyWatch();
      // Even if stasis reduces both bills to zero, clear any old charge.
      const resource = `fuel_${evalShipFuel(s,nowMs).type}` as ResourceId;
      hoverShips.push({ ...s, resource, needPerDay, watch });
      if (needPerDay > 0) {
        hoverFuelNeeds[resource] = (hoverFuelNeeds[resource] ?? 0) + needPerDay;
      }
      hoverCrews.push({ watch, air: s.survival?.oxygen!=null&&breathesFromStock(body.climate) });
    }
  }

  // @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §8.7.
  // Only the owner draws automatic steel. A visitor needs the signed
  // work of the port, or the paid bin on a prior receipt.
  const repairs: { ship: { id: string } & Record<string, unknown>; full: boolean; wear: number; top: number }[] = [];
  if (body.owner_id) {
    const { rows: dockedRows } = await client.query(
      `SELECT * FROM ships
       WHERE docked_body_id=$1 AND status='docked'
         AND ($2::int > 0 OR hull_wear_hp_per_day > 0 OR hull_repair_hp_per_day > 0 OR port_repair_until_ms IS NOT NULL)
       ORDER BY id${lock}`,
      [bodyId, bestWorkshop],
    );
    for (const r of dockedRows) {
      const { hp, maxHp, net } = evalShipHull(r, nowMs);
      if (maxHp <= 0) continue;
      const allowed = r.owner_id === body.owner_id;
      // @spec docs/BACKLOG.md#O4-20 | docs/DESIGN_GUIDE.md §8.7. A full hull in a
      // place that wears it is held at full, for the steel of that wear alone.
      const full = hp >= maxHp - 1e-9;
      const wear = Math.max(0, Number(r.hull_repair_hp_per_day ?? 0) - net);
      const top = allowed && bestWorkshop > 0 ? repairHpPerDay(maxHp, bestWorkshop) : 0;
      if (r.port_repair_until_ms == null && !jobs?.has(r.id) && (full ? Math.min(top, wear) : top) <= 0 &&
          Number(r.hull_wear_hp_per_day) <= 0 && !(r.hull_repair_hp_per_day > 0)) continue;
      repairs.push({ ship: r, full, wear, top });
    }
  }

  const size = body.size as PlanetSize;
  const quality = body.quality as Quality;
  const population = body.population ?? 0;
  // Pyramide v2 (DG §3.2-v2 a) : population = TOTAL, actives = dérivés.
  const pyramid = {
    children: Number(body.pop_children ?? 0),
    actives: Math.max(
      0,
      population - Number(body.pop_children ?? 0) - Number(body.pop_seniors ?? 0),
    ),
    seniors: Number(body.pop_seniors ?? 0),
  };
  const residents = residentsOf(pyramid, body.peoples);
  const climate = body.climate as Climate;
  const artificial = body.config?.artificial===true;
  // @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143. The works reach this
  // instant first: they have their part in the store that the rates read.
  const domesticMs = stopped ? Number(stopped.sealed_ms) : nowMs;
  const kept = keptForPeople(residentNeeds(residents, breathesFromStock(climate), 0));
  const savedTrades: Trades = body.trades ?? {};
  const old: SchoolClock | undefined = body.config?.school;
  const queue = workQueue(await openWorks(client, bodyId, opts.forUpdate),
    old && { ...old, wasRunning: old.state === 'running' });
  let sites = bringWorks(queue, stockLines, stocks, kept, domesticMs, { lines: veins, amounts: deposits });
  // The old stock line includes these jobs. Settle its last grams
  // before releasing them and setting the next rate.
  if (ended.size) {
    sites = sites.filter(w => !ended.has(w.id));
    await clearRepairs(client, [...ended]);
  }
  const deliveredMine = !stopped
    ? sites.find((w): w is SiteWork => w.kind === 'generic' && w.paidAtMs !== undefined) : undefined;
  if (deliveredMine?.paidAtMs !== undefined) {
    // Update the in-memory rows only. Even a GET just ahead of the event
    // sees the free hands and the former concession open again.
    const building = buildingRows.find(b => b.id === deliveredMine.buildingId)!;
    building.recipe = GENERIC_MINE.recipe;
    building.workforce = 0;
    building.staffed_at = null;
    building.status = 'active';
    sites = sites.filter(w => w.id !== deliveredMine.id);
    if (deliveredMine.paidAtMs < domesticMs) {
      // Only one conversion can be open. Its exact end takes the branch
      // above without another split, including after a shortage.
      const paid = await loadProductionSnapshot(client, bodyId, deliveredMine.paidAtMs, opts);
      if (paid?.deliveredMine?.id !== deliveredMine.id) throw new Error('Inconsistent time of mine delivery.');
      sites = afterDelivery(paid, deliveredMine.paidAtMs, domesticMs, stocks, deposits);
    }
  }

  let depotBonus = 0;
  const industries: IndustryState[] = [];
  for (const b of buildingRows) {
    // Occupied and unpowered posts still have their physical storage and reserved jobs.
    // They contribute no industrial output while the fighting closes them.
    if (b.key === 'depot' && ['active','occupied','unpowered'].includes(b.status)) {
      depotBonus += depotStorageT(b.level);
    }
    // An automatic separator has no crew whose absence would stop a ruin.
    if (b.recipe === GENERIC_MINE.recipe && (b.abandoned_at || (b.combat_hp ?? 1) <= 0 || b.repair_due_at)) continue;
    const def = BUILDINGS[b.key as BuildingKey];
    if (
      b.status === 'active' &&
      def?.batchesPerDayByLevel &&
      typeof b.recipe === 'string' &&
      b.recipe.length > 0
    ) {
      industries.push({
        buildingId: b.id,
        key: b.key,
        level: b.level as 1 | 2 | 3,
        recipe: b.recipe,
        lines: b.lines,
        baseBatchesPerDay: def.batchesPerDayByLevel[b.level - 1]!,
        workforce: b.workforce,
        runPct: b.run_pct,
        ...(b.staffed_at && { staffedDays: ((nowMs - toMs(b.staffed_at)) * config.TIME_SCALE) / 86_400_000 }),
      });
    }
  }

  // @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192
  // A smelter with a burning open burns instead of smelting, until its end.
  sites = sites.map((w) => {
    if (w.kind !== 'burn' || workDone(w)) return w;
    const smelter = industries.find((i) => i.buildingId === w.order!.hostId);
    if (smelter) smelter.burning = true;
    return { ...w, burnLevel: smelter?.level };
  });

  const teamDays = (staffedAt: Date | null) =>
    staffedAt ? ((nowMs - toMs(staffedAt)) * config.TIME_SCALE) / 86_400_000 : undefined;
  // @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1. The crews of the
  // services are the hands that the industries have: a depot short of people
  // brakes production sooner, a workshop repairs less and takes less steel.
  const services: (ServicePost & { id: string })[] = buildingRows
    .filter((b) => b.status === 'active' && isService(b.key))
    .map((b) => ({ id: b.id, key: b.key, level: b.level, workforce: Number(b.workforce ?? 0), staffedDays: teamDays(b.staffed_at) }));
  // No second reading of the stores: use what the works have left at this
  // instant. Only an active site contributes. Keep the person through a refit.
  const holders: ProductionSnapshot['holders'] = {};
  for (const b of buildingRows) {
    if (!b.holder_id) continue;
    const person = { role: b.role, statRolls: b.stat_rolls };
    const supplied = buildingPostSupply(b.people, stocks, breathesFromStock(climate));
    const working = supplied && !stopped && !body.awaiting_founders && b.status === 'active'
      && b.recipe !== GENERIC_MINE.recipe
      && !b.abandoned_at && (b.combat_hp ?? 1) > 0;
    holders[b.id] = {
      ...person, id: b.holder_id, people: b.people, rarity: b.rarity, gender: b.gender, face: b.face,
      supplied, bonus: buildingBonus(b.key, person, working),
    };
  }
  for (const industry of industries) {
    const holder = holders[industry.buildingId];
    if (holder) industry.postBonus = holder.bonus;
  }
  for (const service of services) {
    const holder = holders[service.id];
    if (holder) service.postBonus = holder.bonus;
  }
  // G — gouvernance (GB §11, DG §4.1, chunk W) : sous l'exigence de
  // gouverneurs, le monde perd la part fixée par sa taille ; le vaisseau
  // personnel du propriétaire À QUAI compte comme un gouverneur temporaire.
  let governance = { g: 1 };
  if (body.owner_id) {
    const { rows: govRows } = await client.query(
      `SELECT rarity FROM npcs
       WHERE bound_host_type = 'planet' AND bound_host_id = $1`,
      [bodyId],
    );
    const { rows: parked } = await client.query(
      `SELECT 1 FROM ships
       WHERE hull_category = 'personal' AND owner_id = $1
         AND status = 'docked' AND docked_body_id = $2 LIMIT 1`,
      [body.owner_id, bodyId],
    );
    governance = governanceMultiplier({
      size,
      installedTiers: govRows.map(
        (r) => RARITY_TIER_INDEX[r.rarity as Rarity] ?? 0,
      ),
      personalShipParked: parked.length > 0,
    });
  }
  // v2 (chunk BB, DG §3.2-v2 f) : E_planet est SUPPRIMÉ — son rôle
  // d'échelle vit dans popScale (optimums par bâtiment), son rôle
  // anti-surpeuplement dans la parabole du pop_daily. Reste G.
  // Un monde sauvage ne produit jamais, même s'il conserve bâtiments et
  // données industrielles après extinction (BD). La propriété est le verrou
  // physique ; G ne vaut que pour un monde habité/administré.
  const planetMultiplier = body.owner_id && !body.awaiting_founders ? governance.g : 0;

  // Settling comes before a possible departure or transfer of title. The
  // former class has paid up to this instant, never for the following one.
  // Every trade order, boarding and loss comes through this same locked rebase.
  // Read-only previews see the same roll without writing it or changing the old course.
  const trades = body.owner_id && !body.awaiting_founders && !stopped
    ? tradesForResidents(savedTrades, residents) : savedTrades;
  if (opts.settleServices && trades !== savedTrades)
    await client.query('UPDATE bodies SET trades=$2 WHERE id=$1', [bodyId, trades]);
  const pupils = tradeTotal(trades.training);
  const homes = buildingRows.filter(b => b.key === 'residential').map(b => b.status);
  const closedSchool = homes.includes('occupied') || (homes.includes('unpowered') && !homes.includes('active'));
  const course = sites.find((w): w is SchoolClock => w.kind === 'school');
  if (course) {
    if (!pupils || !body.owner_id) sites = sites.filter(w => w !== course);
    else if (!workDone(course)) Object.assign(course, schoolDuringOccupation(schoolWork(residents, pupils, dayMs(), course), closedSchool));
  }
  const skilled = industries.map(b=>({...b, baseBatchesPerDay:b.baseBatchesPerDay *
    tradeFactor(b.recipe,trades.active,pyramid.actives)}));
  // What the rule reads. The owner is served it too: the panel of a team
  // forecasts with the same function (`shared/src/shiftRule.ts`).
  const assigned = buildingRows.reduce((sum, b) => sum + Number(b.workforce ?? 0), 0);
  const { generation, nextSkyMs } = generationAt(
    { id: body.id, seed: body.seed, climate, artificial }, buildingRows,
    stopped ? 'sealed' : planetMultiplier > 0 ? null : 'stopped', domesticMs, config,
  );
  const open = !stopped && !!body.owner_id && !body.awaiting_founders;
  const shift: ShiftInput = {
    world: {
      ...(generation && { generation }),
      ...(structure && plots > 0 && body.owner_id && { land: { buildingId: structure.id, cells: landUpkeep(plots), on: landOn } }),
      artificial,
      planetMultiplier,
      population,
      // Each people draws its own needs. Oxygen is only taken from the stock on
      // a hostile climate (temperate = ambient).
      residents,
      breathesOxygen: breathesFromStock(climate),
      stocks,
      pooledT,
      deposits,
      hoverFuelNeeds,
      hoverCrews,
    },
    // Les ruines conservent leurs bâtiments mais n'exécutent AUCUNE
    // industrie. C'est nécessaire aussi pour le minage de trace, exempté
    // d'efficacité et qui contournerait donc un simple multiplicateur G=0.
    posts: body.owner_id ? skilled : [],
    services,
    repairs: repairs.map(({ ship, full, wear, top }) =>
      ({ full, wear, top, guest: ship.owner_id !== body.owner_id })),
    storageBaseT: BASE_STORAGE_ALLOWANCE_T[size],
    depotBonusT: depotBonus,
    actives: pyramid.actives,
    assigned,
    attending: open && !closedSchool && !course ? pupils : 0, // A class without a clock has already paid.
  };
  const normal = settleShift(shift);
  // The answer changes what works on the plots, so the whole world is read
  // again with it. A single turn settles it: an empty store cannot restart,
  // and a restart needs a store that serves at once.
  const lit = normal.rates.landPowered;
  if (!stopped && !opts.settleServices && opts.landOn === undefined && lit !== null && lit !== landOn)
    return loadProductionSnapshot(client, bodyId, nowMs, { ...opts, landOn: lit });
  const lesson = open && !closedSchool && pupils && course && !workDone(course)
    ? settleShift({ ...shift, attending: pupils }) : undefined;
  // The crews never count on pupils, even while the class waits for food:
  // a delivery must not take workers off a site.
  sites = paceSites(sites, {
    available: stopped ? Infinity : open ? freeWorkers(normal.workforce, assigned, pupils, 0) : 0,
    engineers: trades.active?.engineer ?? 0, adults: pyramid.actives,
  });
  const works = serveSites(sites, stocks, kept, normal.rates, open, lesson?.rates);
  const attending = lesson && works.school?.state === 'running' ? lesson : undefined;
  if (attending) shift.attending = pupils;
  const { rates: live, rateInput, crewed, workforce, hands, awake, lacks } = attending ?? normal;
  const repairShips: ProductionSnapshot['repairShips'] = [];
  for (const [i, { ship }] of repairs.entries()) {
    const job = jobs?.get(ship.id);
    const work = job?.work_id && works.works.find(w => w.id === job.work_id);
    const fitting = work && work.state === 'running' && work.doneMs < work.totalMs;
    const rate = !job ? 0 : job.work_id
      ? fitting ? job.line.quantity * job.day_ms / work.totalMs : 0
      : repairHpPerDay(evalShipHull(ship, nowMs).maxHp, bestWorkshop) * (crewed.rates.workshop ?? 1);
    const turn = fitting ? nowMs + Math.min(work.totalMs - work.doneMs, works.nextMs ?? Infinity) : null;
    const until = job ? await timeWorkshop(client, job, rate, turn) : null;
    repairShips.push({ ...ship, repairHpPerDay: crewed.repairHp[i]!, portHpPerDay: rate, portUntilMs: until });
  }

  const rates: RatesResult = !stopped ? live : {
    storageU: live.storageU, stockRates: {}, flows: [], depositRates: {}, industries: [],
    popNeeds: residentNeeds(emptyResidents(), false, 0),
    popConsumption: residentNeeds(emptyResidents(), false, 0),
    forgedAwake: 1, forgedLacks: [], maintained: 1, eaten: { human: {}, vess: {} },
    hoverConsumption: {}, hoverSurvivalConsumption: { food:0, water:0, oxygen:0 },
    hoverFed: [], repairSteelConsumption: 0, landPowered: null,
  };
  return {
    works, deliveredMine, nextSkyMs, hadSchool: !!old,
    land: structure ? { id: structure.id, plots, powered: stopped ? landOn : live.landPowered ?? landOn,
      since: structure.power_cut_at } : null,
    ...(stopped ? {sealedMs:Number(stopped.sealed_ms)} : {}),
    bodyId,
    ownerId: body.owner_id,
    awaitingFounders:body.awaiting_founders,
    hoverOxygenT:hoverCrews.reduce((t,c)=>t+(c.air?crewNeeds(c.watch).oxygen:0),0),
    artificial,
    size,
    quality,
    climate,
    population,
    pyramid,
    residents,
    workforce,
    hands,
    rateInput,
    trades,
    chassisOrder: Number(body.chassis_order ?? 0),
    chassisRecycle: Number(body.chassis_recycle ?? 0),
    clockDeadlines: (body.clock_deadlines ?? {}) as Partial<Record<ClockFamily, string>>,
    demoCounters: body.demo_counters ?? {},
    unempOverDays: Number(body.unemp_over_days ?? 0),
    colonizedAtMs: body.colonized_at ? toMs(body.colonized_at) : null,
    illness: body.illness ?? 0,
    workforceRemainder: Number(body.workforce_remainder ?? 0),
    popAsOfMs: body.pop_as_of ? toMs(body.pop_as_of) : null,
    storageCapT: crewed.storageCapT,
    holders,
    serviceRates: crewed.rates,
    standby: { share: awake < 1 ? standbyShare(assigned, pyramid.actives, hands) : 0, lacks: awake < 1 ? lacks : [] },
    formerSight: body.service_rates?.posts?.sight ?? 0,
    formerPort: { rate: body.service_rates?.spaceport ?? 1, openQuays: body.config?.open_quays },
    serviceCrews: Object.fromEntries(services.flatMap((s) => {
      const crew = SERVICE_EFFECTS[s.key as ServiceKey] === 'clock' ? lineCrew(s, crewed.team) : crewed.crews[s.key as ServiceKey];
      return crew ? [[s.id, crew]] : [];
    })),
    stocks,
    pooled,
    pooledT,
    deposits,
    depositInitial,
    industries,
    buildings: buildingRows.map((b) => ({
      id: b.id,
      key: b.key,
      level: b.level,
      status: b.status,
      workforce: b.workforce,
      runPct: b.run_pct,
      recipe: b.recipe,
      lines: b.lines,
    })),
    hoverShips,
    repairShips,
    serviceSettles: services.reduce<number | null>((first, s) => {
      const left = crewed.rates[s.key as ServiceKey] === undefined ? null : settlingDays(s.staffedDays);
      return left === null ? first : Math.min(first ?? Infinity, left);
    }, null),
    rates,
    shift: stopped ? null : shift,
    idle: idlePosts(buildingRows, trades, pyramid.actives, teamDays, holders),
  };
}

/**
 * Rebase complet : matérialise, recalcule, écrit les taux, replanifie les
 * bords. Retourne le snapshot (utile aux appelants).
 */
export async function recomputePlanetRates(
  client: pg.PoolClient,
  bodyId: string,
  nowMs: number,
  options: { beforeIndustryIndex?: boolean } = {},
): Promise<ProductionSnapshot | null> {
  if (!options.beforeIndustryIndex) await switchPlots(client, bodyId, nowMs,
    () => loadProductionSnapshot(client, bodyId, nowMs, { forUpdate: true }));
  const snap = await loadProductionSnapshot(client, bodyId, nowMs, {
    forUpdate: true, settleServices: true,
  });
  if (!snap) return null;

  // Écrit stocks matérialisés + nouveaux taux (lignes manquantes créées).
  // A visitor can leave while the colony sleeps. Only the ship runs on
  // wall time. Recomputing its drain must not advance any planetary clock.
  const domesticMs = snap.sealedMs ?? nowMs;
  const resources = new Set<ResourceId>([
    ...(Object.keys(snap.stocks) as ResourceId[]),
    ...(Object.keys(snap.rates.stockRates) as ResourceId[]),
  ]);
  for (const res of resources) {
    const amount = snap.stocks[res] ?? 0;
    const rate = snap.rates.stockRates[res] ?? 0;
    await client.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, rate_t_per_day, as_of)
       VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = $3, rate_t_per_day = $4, as_of = to_timestamp($5 / 1000.0)`,
      [bodyId, res, amount, rate, domesticMs],
    );
  }
  // The row of the world is already held: nothing else is locked for this.
  // A port about to lose hands first keeps the quays it has opened.
  await keepOpenQuays(client, bodyId, {
    formerRate: snap.formerPort.rate,
    nextRate: snap.serviceRates.spaceport ?? 1,
    record: snap.formerPort.openQuays,
  }, nowMs);
  if (options.beforeIndustryIndex) {
    // The port settlement in migration 146 precedes the index column.
    await client.query('UPDATE bodies SET service_rates = $2::jsonb WHERE id = $1 AND service_rates <> $2::jsonb',
      [bodyId, JSON.stringify(snap.serviceRates)]);
  } else {
    // Several empty farms produce one warning. Occupied or sealed sites
    // have no active recipe.
    const empty = new Set(snap.rates.industries.filter(r => r.limiting === 'no_team').map(r => r.buildingId));
    const kinds = [...new Set(snap.buildings.filter(b => empty.has(b.id) && b.recipe !== GENERIC_MINE.recipe)
      .map(b => b.key))].sort();
    await client.query(
      `UPDATE bodies SET service_rates = $2::jsonb, uncrewed_industries = $3::text[]
         WHERE id = $1 AND (service_rates <> $2::jsonb OR uncrewed_industries <> $3::text[])`,
      [bodyId, JSON.stringify(snap.serviceRates), kinds],
    );
  }
  for (const [res, remaining] of Object.entries(snap.deposits)) {
    const rate = snap.rates.depositRates[res as ResourceId] ?? 0;
    await client.query(
      `UPDATE deposits SET amount_t = $3, rate_t_per_day = $4,
              as_of = to_timestamp($5 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [bodyId, res, remaining, rate, domesticMs],
    );
  }

  const delivery = snap.deliveredMine;
  const served = delivery ? { ...snap.works, works: [...snap.works.works, delivery] } : snap.works;
  await writeWorks(client, { bodyId, ownerId: snap.ownerId, sealed: snap.sealedMs != null, hadSchool: snap.hadSchool }, served, domesticMs);
  if (delivery && !await finishSite(client, delivery.buildingId, new Date(delivery.paidAtMs!)))
    throw new Error('The paid mine could not be delivered.');

  // Drains de loitering (GB §7) : chaque coque en survol du propriétaire
  // est rebasée — servie par le stock ⇒ réservoir figé ; non servie
  // (fuel_x à sec sans arrivage) ⇒ le réservoir paie. Tout-ou-rien par
  // ressource [TUNE-v1, JOURNAL] ; le bord de stock à 0 déclenchera la
  // bascule planète→réservoir au prochain recompute.
  const hoverNeedByRes: Partial<Record<ResourceId, number>> = {};
  for (const s of snap.hoverShips) {
    hoverNeedByRes[s.resource] = (hoverNeedByRes[s.resource] ?? 0) + s.needPerDay;
  }
  // Survie : le monde nourrit chaque peuple entièrement ou pas du tout. Les
  // autres vivent sur la réserve de leur coque (DG §4.2, DAT §14.90).
  for (const [i, s] of snap.hoverShips.entries()) {
    const served = snap.sealedMs == null && (
      s.needPerDay <= 1e-9 ||
      (snap.rates.hoverConsumption[s.resource] ?? 0) >=
        (hoverNeedByRes[s.resource] ?? 0) - 1e-9);
    await rebaseShipDrain(client, s, nowMs, served ? 'none' : 'tank', {
      survivalServed: snap.sealedMs == null && (snap.rates.hoverFed[i] ?? []),
    });
  }
  // Réparation (DG §8.7) : tout-ou-rien sur la famille steel_l [TUNE-v1] —
  // servie ⇒ chaque coque à quai regagne son taux d'atelier ; à sec ⇒ la
  // réparation s'arrête au prochain recompute (patron fuel/survie).
  const repairNeedTotal = snap.repairShips.reduce(
    (t, r) => t + r.repairHpPerDay * REPAIR_STEEL_T_PER_HP,
    0,
  );
  const repairServed =
    repairNeedTotal <= 1e-9 ||
    snap.rates.repairSteelConsumption >= repairNeedTotal - 1e-9;
  for (const r of snap.repairShips) {
    await rebaseShipDrain(client, r, nowMs, 'none', {
      repairHpPerDay: r.portHpPerDay || (snap.sealedMs == null && repairServed ? r.repairHpPerDay : 0),
      portUntilMs: r.portUntilMs,
    });
  }

  // Replanifie les bords : on purge les bords futurs de CETTE planète puis
  // on programme le plus proche (le handler rebasera et replanifiera).
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL
       AND kind IN ('stock_edge', 'deposit_dry', 'sky_change')
       AND lower(payload->>'bodyId') = lower($1)`,
    [bodyId],
  );

  // A pursuit is timed against the current sight circles. Re-arm it on
  // appointment, loss of a supply, recovery and suspension of this post.
  if (snap.formerSight !== (snap.serviceRates.posts?.sight ?? 0)) {
    const { rows } = await client.query(
      `SELECT guest_id AS player FROM planet_shares WHERE body_id=$1 AND kind='telescope'
       UNION SELECT owner_id FROM bodies WHERE id=$1 ORDER BY player`, [bodyId]);
    for (const { player } of rows) await refreshTracking(client, player, nowMs);
  }
  if (snap.sealedMs != null) return snap;
  // The due instant ends the old rate. A delayed worker reads the same
  // sequence, one spell per pass, even across a full day of the same sky.
  if (snap.nextSkyMs != null) {
    await enqueue(client, 'sky_change', crossingTime(snap.nextSkyMs, nowMs), { bodyId });
  }
  await settleDeathClocks(client, snap, nowMs);
  let earliestStockEdge: number | null = null;
  // Bords à la baisse : un stock atteint 0.
  for (const res of resources) {
    const rate = snap.rates.stockRates[res] ?? 0;
    if (rate < -1e-9 && (snap.stocks[res] ?? 0) > 0) {
      const at = whenReaches(
        { amount: snap.stocks[res] ?? 0, ratePerDay: rate, asOfMs: nowMs },
        0,
        config.TIME_SCALE,
      );
      if (at !== null && (earliestStockEdge === null || at < earliestStockEdge)) {
        earliestStockEdge = at;
      }
    }
  }
  // A holder can wake on a delivery or as a dry store starts filling.
  // Only schedule that edge if the missing supplies can all return.
  for (const holder of Object.values(snap.holders)) {
    if (holder.supplied) continue;
    const days = postRecoveryDays(holder.people, snap.stocks, snap.rates.stockRates, breathesFromStock(snap.climate));
    if (days === null) continue;
    // At the threshold the store still counts as empty.
    const at = nowMs + Math.floor(gameDaysToRealMs(days, config.TIME_SCALE)) + 1;
    earliestStockEdge = Math.min(earliestStockEdge ?? Infinity, at);
  }
  // @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4. The dark plots
  // light up at the instant the store holds one game hour of upkeep.
  if (snap.land && !snap.land.powered && snap.land.plots > 0) {
    const cells = snap.stocks.fuel_cells ?? 0, rate = snap.rates.stockRates.fuel_cells ?? 0;
    const { restartT } = landPower({ cells: landUpkeep(snap.land.plots), on: false }, cells);
    const at = rate > 1e-9
      ? whenReaches({ amount: cells, ratePerDay: rate, asOfMs: nowMs }, restartT, config.TIME_SCALE) : null;
    if (at !== null) earliestStockEdge = Math.min(earliestStockEdge ?? Infinity, at + 1);
  }
  // Bords à la hausse : le stockage TOTAL franchit un seuil du frein.
  const storageAt = storageReading(snap, nowMs, config.TIME_SCALE).storageNext?.atMs;
  if (storageAt != null && (earliestStockEdge === null || storageAt < earliestStockEdge)) {
    earliestStockEdge = storageAt;
  }
  // The works: an end, a good that runs short, a good that is back.
  if (snap.works.nextMs !== null) {
    const at = nowMs + snap.works.nextMs;
    if (earliestStockEdge === null || at < earliestStockEdge) earliestStockEdge = at;
  }
  // A changed team settles, then saves: its rate moves on that day.
  if ((snap.rateInput.team?.forged ?? 0) + (snap.rateInput.team?.vess ?? 0) > 0) {
    for (const { staffedDays } of snap.rateInput.industries) {
      const day = staffedDays === undefined ? null : nextTeamDay(staffedDays);
      if (day === null) continue;
      const at = nowMs + gameDaysToRealMs(day - staffedDays!, config.TIME_SCALE);
      if (earliestStockEdge === null || at < earliestStockEdge) earliestStockEdge = at;
    }
    if (snap.serviceSettles !== null) {
      const at = nowMs + gameDaysToRealMs(snap.serviceSettles, config.TIME_SCALE);
      if (earliestStockEdge === null || at < earliestStockEdge) earliestStockEdge = at;
    }
  }
  if (earliestStockEdge !== null) {
    await enqueue(client, 'stock_edge', crossingTime(earliestStockEdge, nowMs), { bodyId });
  }

  // Gisement le plus proche du tarissement.
  let earliestDry: { at: number; resource: string } | null = null;
  for (const [res, remaining] of Object.entries(snap.deposits)) {
    const rate = snap.rates.depositRates[res as ResourceId] ?? 0;
    if (rate < -1e-9 && (remaining ?? 0) > 0) {
      const at = whenReaches(
        { amount: remaining ?? 0, ratePerDay: rate, asOfMs: nowMs },
        0,
        config.TIME_SCALE,
      );
      if (at !== null && (earliestDry === null || at < earliestDry.at)) {
        earliestDry = { at, resource: res };
      }
    }
  }
  if (earliestDry) {
    await enqueue(client, 'deposit_dry', crossingTime(earliestDry.at, nowMs), {
      bodyId,
      resource: earliestDry.resource,
    });
  }

  // Un pop_daily en attente doit exister pour toute planète habitée.
  if (snap.ownerId && snap.population > 0) {
    const { rows } = await client.query(
      `SELECT 1 FROM events
       WHERE processed_at IS NULL AND kind = 'pop_daily'
         AND lower(payload->>'bodyId') = lower($1) LIMIT 1`,
      [bodyId],
    );
    if (!rows[0]) {
      const base = snap.popAsOfMs ?? nowMs;
      await enqueue(
        client,
        'pop_daily',
        new Date(base + gameDaysToRealMs(1, config.TIME_SCALE)),
        { bodyId },
      );
    }
  }

  await workingWorld(client,snap,nowMs)
  if(snap.buildings.some(b=>b.key==='warehouse'))await display(client,bodyId,nowMs)
  return snap;
}
