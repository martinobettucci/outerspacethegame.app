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
  breathesFromStock,
  type BuildingKey,
  BUILDINGS,
  type Climate,
  efficiency,
  GAME_DAY_SECONDS,
  governanceMultiplier,
  OXYGEN_RATION_RATIO,
  isAmmSlot,
  medicineWeightedHeads,
  type PlanetSize,
  type Quality,
  type Rarity,
  RARITY_TIER_INDEX,
  REPAIR_STEEL_T_PER_HP,
  repairHpPerDay,
  type ResourceId,
  weightedHeads,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from './events.js';
import { crossingTime, evalLazy, gameDaysToRealMs, whenReaches } from './lazy.js';
import {
  computeRates,
  STORAGE_EDGE_FRACTIONS,
  type IndustryState,
  type RatesResult,
} from './production.js';
import { settleDeathClocks } from './survival.js';
import { evalShipHull, rebaseShipDrain, evalShipFuel, spentProbe, shipRation, hoverFuelDue, survivalOverdue } from './shipDrain.js';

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
  /** Équipage à bord (drain de survie 0.01 T/j/tête — DG §3.5). */
  crew: number;
  survivalNeedPerDay: number;
}

export interface ProductionSnapshot {
  readonly sealedMs?: number;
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
  /** Échéances FIXES des horloges de mort en cours (ISO), par famille. */
  clockDeadlines: Partial<Record<'water' | 'food', string>>;
  /** Compteurs cumulés morts/exodés par catégorie (intel, BD). */
  demoCounters: unknown;
  /** Jours consécutifs au-dessus de la tolérance de chômage (§g). */
  unempOverDays: number;
  /** Date de colonisation (grâce 14 j — chômage inerte). */
  colonizedAtMs: number | null;
  illness: number;
  popAsOfMs: number | null;
  storageCapT: number;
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
  }[];
  hoverShips: HoverShip[];
  /** Coques du propriétaire À QUAI en réparation (hp < max, atelier actif). */
  repairShips: (Record<string, unknown> & {
    id: string;
    repairHpPerDay: number;
  })[];
  rates: RatesResult;
}

const toMs = (d: Date | string) => new Date(d).getTime();

/**
 * Charge et matérialise l'état de production d'une planète à `nowMs`.
 * `forUpdate` verrouille les lignes (chemin d'écriture).
 */
export async function loadProductionSnapshot(
  client: pg.PoolClient,
  bodyId: string,
  nowMs: number,
  opts: { forUpdate?: boolean } = {},
): Promise<ProductionSnapshot | null> {
  const lock = opts.forUpdate ? ' FOR UPDATE' : '';
  const { rows: bodyRows } = await client.query(
    `SELECT id, owner_id, size, quality, climate, tiles, population, awaiting_founders,
            pop_children, pop_seniors, illness, pop_as_of, clock_deadlines,
            demo_counters, unemp_over_days, colonized_at, config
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
  const { rows: stockRows } = await client.query(
    `SELECT resource, amount_t, rate_t_per_day, as_of FROM planet_stock
     WHERE body_id = $1${lock}`,
    [bodyId],
  );
  const stocks: Partial<Record<ResourceId, number>> = {};
  for (const r of stockRows) {
    stocks[r.resource as ResourceId] = evalLazy(
      { amount: r.amount_t, ratePerDay: r.rate_t_per_day, asOfMs: toMs(r.as_of) },
      nowMs,
      config.TIME_SCALE,
      { min: 0 },
    );
  }

  const { rows: depositRows } = await client.query(
    `SELECT resource, initial_t, amount_t, rate_t_per_day, as_of FROM deposits
     WHERE body_id = $1${lock}`,
    [bodyId],
  );
  const deposits: Partial<Record<ResourceId, number>> = {};
  const depositInitial: Partial<Record<ResourceId, number>> = {};
  for (const r of depositRows) {
    deposits[r.resource as ResourceId] = evalLazy(
      { amount: r.amount_t, ratePerDay: r.rate_t_per_day, asOfMs: toMs(r.as_of) },
      nowMs,
      config.TIME_SCALE,
      { min: 0 },
    );
    depositInitial[r.resource as ResourceId] = r.initial_t;
  }

  const { rows: buildingRows } = await client.query(
    `SELECT id, key, level, status, workforce, run_pct, recipe, config
     FROM buildings WHERE body_id = $1 ORDER BY created_at, id`,
    [bodyId],
  );

  // Réserves des pools AMM (marchés ACTIFS) : stock PHYSIQUE de la planète
  // — elles comptent dans le cap de stockage (DG §3.3b) et le census.
  const pooled: Partial<Record<ResourceId, number>> = {};
  let pooledT = 0;
  for (const b of buildingRows) {
    if (b.key !== 'market' || b.status !== 'active') continue;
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
  const hoverSurvivalNeeds = { food: 0, water: 0, oxygen:0 };
  if (body.owner_id) {
    const { rows: shipRows } = await client.query(
      `SELECT * FROM ships
       WHERE hover_body_id = $1 AND owner_id = $2 AND status = 'hovering'
       ORDER BY id${lock}`,
      [bodyId, body.owner_id],
    );
    const { rows: crewRows } = shipRows.length
      ? await client.query(
          `SELECT bound_host_id AS ship_id, count(*)::int AS crew FROM npcs
           WHERE bound_host_type = 'ship' AND bound_host_id = ANY($1)
           GROUP BY bound_host_id`,
          [shipRows.map((s) => s.id)],
        )
      : { rows: [] };
    const crewBy = new Map(crewRows.map((c) => [c.ship_id, Number(c.crew)]));
    for (const s of shipRows) {
      if(survivalOverdue(s,nowMs)||spentProbe(s,nowMs))continue;
      const needPerDay=await hoverFuelDue(client,s);
      const crew=crewBy.get(s.id)??0;
      const survivalNeedPerDay=shipRation(s,crew,nowMs);
      // Even if stasis reduces both bills to zero, clear any old charge.
      const resource = `fuel_${evalShipFuel(s,nowMs).type}` as ResourceId;
      hoverShips.push({ ...s, resource, needPerDay, crew, survivalNeedPerDay });
      if (needPerDay > 0) {
        hoverFuelNeeds[resource] = (hoverFuelNeeds[resource] ?? 0) + needPerDay;
      }
      hoverSurvivalNeeds.food += survivalNeedPerDay;
      hoverSurvivalNeeds.water += survivalNeedPerDay;
      if(s.survival?.oxygen!=null&&breathesFromStock(body.climate)){
        hoverSurvivalNeeds.oxygen+=survivalNeedPerDay*OXYGEN_RATION_RATIO;
      }
    }
  }

  // @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §8.7.
  // The host pays steel for every permitted repair, at its best active
  // workshop. Revocation and shutdown stop billing and settle accrued HP.
  const repairShips: ProductionSnapshot['repairShips'] = [];
  let repairSteelNeeds = 0;
  if (body.owner_id) {
    const bestWorkshop = buildingRows
      .filter((b) => b.key === 'workshop' && b.status === 'active')
      .reduce((best, b) => Math.max(best, Number(b.level)), 0);
    const { rows: dockedRows } = await client.query(
      `SELECT * FROM ships
       WHERE docked_body_id=$1 AND status='docked'
         AND ($2::int > 0 OR hull_wear_hp_per_day > 0)
       ORDER BY id${lock}`,
      [bodyId, bestWorkshop],
    );
    const guests = dockedRows.map((r) => r.owner_id).filter((id) => id && id !== body.owner_id);
    const rules = guests.length
      ? await (await import('../services/diplomacyAccess.js')).visitorRules(client, bodyId, guests)
      : null;
    for (const r of dockedRows) {
      const { hp, maxHp } = evalShipHull(r, nowMs);
      if (maxHp <= 0) continue;
      const allowed = r.owner_id === body.owner_id || rules?.get(r.owner_id)?.canRepair;
      const rate = allowed && bestWorkshop > 0 && hp < maxHp - 1e-9
        ? repairHpPerDay(maxHp, bestWorkshop) : 0;
      if (rate <= 0 && Number(r.hull_wear_hp_per_day) <= 0) continue;
      repairShips.push({ ...r, repairHpPerDay: rate });
      repairSteelNeeds += rate * REPAIR_STEEL_T_PER_HP;
    }
  }

  let depotBonus = 0;
  const industries: IndustryState[] = [];
  for (const b of buildingRows) {
    if (b.key === 'depot' && b.status === 'active') {
      depotBonus += [200, 400, 600][b.level - 1] ?? 0;
    }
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
        baseBatchesPerDay: def.batchesPerDayByLevel[b.level - 1]!,
        workforce: b.workforce,
        runPct: b.run_pct,
      });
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
  const climate = body.climate as Climate;
  const artificial = body.config?.artificial===true;
  const storageCapT = BASE_STORAGE_ALLOWANCE_T[size] + depotBonus;

  // G — gouvernance (GB §11, DG §4.1, chunk W) : sous l'exigence de
  // gouverneurs par taille, le monde tourne à 0.5 ; le vaisseau personnel
  // du propriétaire À QUAI compte comme un gouverneur temporaire.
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

  const live = computeRates({
    artificial,
    planetMultiplier,
    population,
    // v2 : rations de survie pondérées C/S ×0,6, médecine optionnelle avec
    // sa pondération propre C 1,25× / A 1× / S 1,5×, oxygène seulement sur
    // climat hostile (temperate = ambiant).
    weightedHeadsCount: weightedHeads(pyramid),
    medicineWeightedHeadsCount: medicineWeightedHeads(pyramid),
    breathesOxygen: breathesFromStock(climate),
    storageCapT,
    stocks,
    pooledT,
    deposits,
    // Les ruines conservent leurs bâtiments mais n'exécutent AUCUNE
    // industrie. C'est nécessaire aussi pour le minage de trace, exempté
    // d'efficacité et qui contournerait donc un simple multiplicateur G=0.
    industries: body.owner_id ? industries : [],
    hoverFuelNeeds,
    hoverSurvivalNeeds,
    repairSteelNeeds,
  });

  const rates: RatesResult = !stopped ? live : {
    storageU: live.storageU, stockRates: {}, depositRates: {}, industries: [],
    popNeeds: { food:0, water:0, oxygen:0, medicine:0 },
    popConsumption: { food:0, water:0, oxygen:0, medicine:0 },
    hoverConsumption: {}, hoverSurvivalConsumption: { food:0, water:0, oxygen:0 },
    repairSteelConsumption: 0,
  };
  return {
    ...(stopped ? {sealedMs:Number(stopped.sealed_ms)} : {}),
    bodyId,
    ownerId: body.owner_id,
    awaitingFounders:body.awaiting_founders,
    hoverOxygenT:hoverSurvivalNeeds.oxygen,
    artificial,
    size,
    quality,
    climate,
    population,
    pyramid,
    clockDeadlines: (body.clock_deadlines ?? {}) as Partial<
      Record<'water' | 'food', string>
    >,
    demoCounters: body.demo_counters ?? {},
    unempOverDays: Number(body.unemp_over_days ?? 0),
    colonizedAtMs: body.colonized_at ? toMs(body.colonized_at) : null,
    illness: body.illness ?? 0,
    popAsOfMs: body.pop_as_of ? toMs(body.pop_as_of) : null,
    storageCapT,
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
    })),
    hoverShips,
    repairShips,
    rates,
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
): Promise<ProductionSnapshot | null> {
  const snap = await loadProductionSnapshot(client, bodyId, nowMs, {
    forUpdate: true,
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
  for (const [res, remaining] of Object.entries(snap.deposits)) {
    const rate = snap.rates.depositRates[res as ResourceId] ?? 0;
    await client.query(
      `UPDATE deposits SET amount_t = $3, rate_t_per_day = $4,
              as_of = to_timestamp($5 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [bodyId, res, remaining, rate, domesticMs],
    );
  }

  // Drains de loitering (GB §7) : chaque coque en survol du propriétaire
  // est rebasée — servie par le stock ⇒ réservoir figé ; non servie
  // (fuel_x à sec sans arrivage) ⇒ le réservoir paie. Tout-ou-rien par
  // ressource [TUNE-v1, JOURNAL] ; le bord de stock à 0 déclenchera la
  // bascule planète→réservoir au prochain recompute.
  const hoverNeedByRes: Partial<Record<ResourceId, number>> = {};
  let survivalNeedTotal = 0;
  for (const s of snap.hoverShips) {
    hoverNeedByRes[s.resource] = (hoverNeedByRes[s.resource] ?? 0) + s.needPerDay;
    survivalNeedTotal += s.survivalNeedPerDay;
  }
  // Survie : tout-ou-rien par FAMILLE (les trois réserves sont solidaires)
  // [TUNE-v1, JOURNAL chunk AE] — même granularité que le fuel par type.
  const survivalServed =
    survivalNeedTotal <= 1e-9 ||
    ((snap.rates.hoverSurvivalConsumption?.food ?? 0) >=
      survivalNeedTotal - 1e-9 &&
      (snap.rates.hoverSurvivalConsumption?.water ?? 0) >=
        survivalNeedTotal - 1e-9);
  for (const s of snap.hoverShips) {
    const served = snap.sealedMs == null && (
      s.needPerDay <= 1e-9 ||
      (snap.rates.hoverConsumption[s.resource] ?? 0) >=
        (hoverNeedByRes[s.resource] ?? 0) - 1e-9);
    await rebaseShipDrain(client, s, nowMs, served ? 'none' : 'tank', {
      survivalServed: snap.sealedMs == null && survivalServed,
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
      repairHpPerDay: snap.sealedMs == null && repairServed ? r.repairHpPerDay : 0,
    });
  }

  // Replanifie les bords : on purge les bords futurs de CETTE planète puis
  // on programme le plus proche (le handler rebasera et replanifiera).
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL
       AND kind IN ('stock_edge', 'deposit_dry')
       AND lower(payload->>'bodyId') = lower($1)`,
    [bodyId],
  );

  if (snap.sealedMs != null) return snap;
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
  // Bords à la hausse : le stockage TOTAL franchit un seuil du frein.
  const totalRate = Object.values(snap.rates.stockRates).reduce(
    (s, v) => s + (v ?? 0),
    0,
  );
  if (totalRate > 1e-9) {
    // Pooled reserves occupy the same store (DESIGN_GUIDE §3.3b, O6.27).
    const total = snap.pooledT + Object.values(snap.stocks).reduce((s, v) => s + (v ?? 0), 0);
    for (const f of STORAGE_EDGE_FRACTIONS) {
      const threshold = f * snap.storageCapT;
      if (total < threshold - 1e-9) {
        const at =
          nowMs +
          (((threshold - total) / totalRate) / Math.max(config.TIME_SCALE, 1e-9)) *
            GAME_DAY_SECONDS *
            1000;
        if (earliestStockEdge === null || at < earliestStockEdge) {
          earliestStockEdge = at;
        }
        break; // le seuil suivant sera planifié après ce franchissement
      }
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
