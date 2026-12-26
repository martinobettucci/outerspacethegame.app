/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Industry”/“Efficiency engine” and §P2.pop; docs/GAME_BOOK.md §9/§10; docs/DESIGN_GUIDE.md §3.2-v2/§3.3/§3.3b/§3.4/§6. */
/**
 * Cœur de production — DG §3.3/§3.3b/§3.4/§6, GB §9/§10.
 *
 * Modèle : entre deux événements, tous les débits sont CONSTANTS (lazy
 * linéaire). À chaque « rebase » (chantier fini, réglage, bord de stock,
 * gisement à sec, jour de population), on matérialise les stocks puis on
 * recalcule les débits via ce module PUR et déterministe.
 *
 * Approximations documentées (JOURNAL session 30, à revalider en tour
 * d'équilibrage) :
 * - le frein de stockage §3.3b est traité en constantes par morceaux :
 *   recalcul aux franchissements de 0.7×cap, 0.85×cap et 1.0×cap ;
 * - quand un intrant est à sec, les consommateurs se partagent l'arrivage
 *   au prorata de leur demande (point fixe itératif, ordre stable) ;
 * - la satisfaction de la population est évaluée à la matérialisation
 *   quotidienne (pas d'intégrale intra-jour).
 */
import {
  efficiency,
  emptyResidents,
  hostMenus,
  jobsOptimal,
  MEDICINE_RESOURCES,
  POP_NEEDS_PER_1000_PER_DAY,
  RECIPES,
  type ResidentNeeds,
  type Residents,
  residentNeeds,
  serveResidents,
  type StandbyLack,
  culturedMeals,
  REPAIR_STEEL_H_T_PER_HP,
  REPAIR_STEEL_T_PER_HP,
  STORAGE_EDGE_FRACTIONS,
  storageBrake,
  TABLE_ORDER,
  TRACE_MINING_T_PER_DAY,
  type People,
  type RecipeId,
  type ResourceFlow,
  type FlowSource,
  sharedNeeds,
  shareSilicon,
  siliconFloor,
  type SiliconOrder,
  SILICON_FLOOR_DAYS,
  SILICON_LANES,
  type TeamMix,
  teamWork,
  type ResourceId,
  type StorageReading,
  type Watch,
} from '@atg/shared';
import { crossingTime, whenReaches } from './lazy.js';

export interface IndustryState {
  buildingId: string;
  key: string;
  level: 1 | 2 | 3;
  /** 'extract:<resource>' ou un RecipeId d'industrie. */
  recipe: string;
  /** Lots/jour de base au niveau (déjà résolu depuis le catalogue). */
  baseBatchesPerDay: number;
  workforce: number;
  runPct: number; // 0..100
  /** Game days since its staff was last changed. Absent, a settled team. */
  staffedDays?: number;
}

export type LimitingFactor =
  | 'ok'
  | 'paused'
  | 'understaffed'
  | 'storage_brake'
  | 'storage_full'
  | 'deposit_dry'
  | `input:${string}`;

export interface IndustryRate {
  buildingId: string;
  /** Lots/jour effectifs après tous les facteurs. */
  effBatchesPerDay: number;
  /** Utilisation workforce (pour la courbe UI). */
  workforceU: number;
  limiting: LimitingFactor;
}

export interface RatesInput {
  /** An orbital platform has neither ore nor trace extraction. */
  artificial?:boolean;
  /** Gouvernance G ; 0 est le verrou explicite d'un monde sauvage. */
  planetMultiplier: number;
  /** Population totale (fallback de compatibilité des charges démographiques). */
  population: number;
  /** Residents by people and age. Absent, the population counts as human adults. */
  residents?: Residents;
  /** Mix of the hands of every team. Absent, all human. */
  team?: TeamMix;
  /** Share of the spare parts the Forged receive, for the work of their teams. */
  maintained?: number;
  /** Who receives silicon first when the arrivals are short. */
  siliconOrder?: SiliconOrder;
  /** v2 : la population respire l'oxygène AU STOCK (climat hostile). */
  breathesOxygen?: boolean;
  /** Cap de stockage total (franchise + dépôts). */
  storageCapT: number;
  /** Réserves AMM (T) — physiques, comptées au cap, non dépensables. */
  pooledT?: number;
  /** Stocks matérialisés (T). */
  stocks: Partial<Record<ResourceId, number>>;
  /** Gisements matérialisés (T restants). */
  deposits: Partial<Record<ResourceId, number>>;
  industries: IndustryState[];
  /**
   * Besoins de loitering des coques du propriétaire en survol (GB §7 :
   * « drains that planet's stock ») — T/jour par fuel_x (1 u = 1 T).
   */
  hoverFuelNeeds?: Partial<Record<ResourceId, number>>;
  /**
   * Besoins de SURVIE des équipages du propriétaire en survol (GB §7,
   * DG §4.2 — la table des besoins de chaque peuple), coque par coque.
   */
  hoverCrews?: { watch: Watch; air: boolean }[];
  /** Acier de RÉPARATION des coques à quai (DG §8.7) — T/jour. */
  repairSteelNeeds?: number;
  /** Part of it that repairs the hulls of visitors. */
  repairSteelVisitors?: number;
}

export interface RatesResult {
  /** Débit net par ressource (T/jour) — peut être négatif. */
  stockRates: Partial<Record<ResourceId, number>>;
  /** The parts of `stockRates`, written by the operations that changed them. */
  flows: ResourceFlow[];
  /** Débit (négatif) par gisement (T/jour). */
  depositRates: Partial<Record<ResourceId, number>>;
  industries: IndustryRate[];
  /** Consommation effective ; la médecine reste hors survie/horloges. */
  popConsumption: ResidentNeeds;
  /** Besoins théoriques (pour les saturations). */
  popNeeds: ResidentNeeds;
  /** Share of the Forged kept in service. The others are on standby. */
  forgedAwake: number;
  /** What keeps the others on standby. */
  forgedLacks: StandbyLack[];
  /** Share of their spare parts delivered to the Forged in service. */
  maintained: number;
  /** Share of the Vess on ordinary food and silicon. */
  vessEmergency: number;
  /** Cultured meals eaten by others than the resident Vess (T/day). */
  culturedByOthers: number;
  /** Drain de loitering SERVI par le stock, par fuel_x (T/jour). */
  hoverConsumption: Partial<Record<ResourceId, number>>;
  /** Survie d'équipage en survol SERVIE par le stock (T/jour). */
  hoverSurvivalConsumption: { food: number; water: number; oxygen:number };
  /** Peuples nourris par le monde, dans l'ordre de `hoverCrews`. */
  hoverFed: People[][];
  /** Acier de réparation SERVI par le stock (T/jour). */
  repairSteelConsumption: number;
  /** Utilisation du stockage total au moment du calcul. */
  storageU: number;
}

const EMPTY = 1e-9;

interface Flow {
  buildingId: string;
  inputs: Partial<Record<ResourceId, number>>; // T/jour à pleine cadence eff
  outputs: Partial<Record<ResourceId, number>>;
  fromDeposit?: ResourceId;
  /** What an exhausted deposit no longer gives. */
  exhausted?: ResourceId;
  potential: number; // lots/jour potentiels (avant partage d'intrants)
  workforceU: number;
  limiting: LimitingFactor;
}

/** A quantity taken for several is split by weight, and the last one has the rest. */
export function splitShares(amount: number, whom: readonly { source: FlowSource; weight: number }[]) {
  const sharing = whom.filter((w) => w.weight > 0);
  const total = sharing.reduce((sum, w) => sum + w.weight, 0);
  let left = amount;
  return sharing.map(({ source, weight }, i) => {
    const part = i === sharing.length - 1 ? left : (amount * weight) / total;
    left -= part;
    return { source, part };
  });
}

/** Calcule tous les débits — fonction PURE. */
export function computeRates(input: RatesInput): RatesResult {
  // Les réserves AMM comptent dans le cap (DG §3.3b) : elles occupent le
  // stockage physique sans être dépensables par la production.
  const totalStock = storedTonnes(input);
  const storageU = input.storageCapT > 0 ? totalStock / input.storageCapT : 1;
  const brake = storageBrake(storageU);

  // 1. Potentiel de chaque industrie.
  const flows: Flow[] = [];
  for (const ind of input.industries) {
    // v2 (chunk BB) : l'optimum dérive avec la population totale
    // (DG §3.2-v2 e — le « point qui shifte »).
    const optimal = jobsOptimal(ind.key, ind.level, input.population);
    const workforceU = optimal > 0 ? ind.workforce / optimal : 0;
    const eWork = efficiency(workforceU);
    const runFrac = Math.min(100, Math.max(0, ind.runPct)) / 100;
    const team = ind.workforce > 0
      ? teamWork(input.team ?? { forged: 0, vess: 0 }, ind.staffedDays ?? Infinity, input.maintained ?? 1)
      : { output: 1, inputs: 1 };

    let limiting: LimitingFactor = 'ok';
    if (brake === 0) limiting = 'storage_full';
    else if (brake < 1) limiting = 'storage_brake';
    else if (workforceU < 0.35) limiting = 'understaffed';
    // @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129
    // At 0 % the building is paused, unless what stops it would still do so after.
    if (runFrac === 0 && brake > 0) limiting = 'paused';

    if (ind.recipe.startsWith('extract:')) {
      const resource = ind.recipe.slice('extract:'.length) as ResourceId;
      const hasDeposit = (input.deposits[resource] ?? 0) > EMPTY;
      const isTrace = !(resource in input.deposits);
      if (input.artificial || (!hasDeposit && !isTrace)) {
        // Gisement existant mais à sec : à jamais (canon GB §3).
        flows.push({
          buildingId: ind.buildingId,
          inputs: {},
          outputs: {},
          exhausted: resource,
          potential: 0,
          workforceU,
          limiting: 'deposit_dry',
        });
        continue;
      }
      // Minage de trace : 2 T/jour, EXEMPT d'efficacité (DG §3.3), mais
      // jamais d'activité sur un monde sauvage (planetMultiplier = 0).
      const rate = isTrace
        ? TRACE_MINING_T_PER_DAY * runFrac * brake * (input.planetMultiplier > 0 ? 1 : 0)
        : ind.baseBatchesPerDay * eWork * runFrac * input.planetMultiplier * brake * team.output;
      flows.push({
        buildingId: ind.buildingId,
        inputs: {},
        outputs: { [resource]: rate },
        fromDeposit: hasDeposit ? resource : undefined,
        potential: rate,
        workforceU,
        limiting,
      });
      continue;
    }

    const recipe = RECIPES[ind.recipe as RecipeId];
    if (!recipe || recipe.extraction) {
      flows.push({
        buildingId: ind.buildingId,
        inputs: {},
        outputs: {},
        potential: 0,
        workforceU,
        limiting: 'ok',
      });
      continue;
    }
    const batches =
      ind.baseBatchesPerDay * eWork * runFrac * input.planetMultiplier * brake * team.output;
    const inputs: Partial<Record<ResourceId, number>> = {};
    const outputs: Partial<Record<ResourceId, number>> = {};
    for (const [r, q] of Object.entries(recipe.inputs)) {
      inputs[r as ResourceId] = (q as number) * batches * team.inputs;
    }
    for (const [r, q] of Object.entries(recipe.outputs)) {
      outputs[r as ResourceId] = (q as number) * batches;
    }
    flows.push({
      buildingId: ind.buildingId,
      inputs,
      outputs,
      potential: batches,
      workforceU,
      limiting,
    });
  }

  // 2. Needs of the residents, people by people (DG §4.2). Medicine keeps its
  //    own weights by age. Each family of goods is used in order (food_1→3).
  const residents = input.residents ?? { ...emptyResidents(), human: { children: 0, actives: input.population, seniors: 0 } };
  const popNeeds = residentNeeds(
    residents,
    input.breathesOxygen ?? false,
    POP_NEEDS_PER_1000_PER_DAY.medicine / 1_000,
  );

  // Industry and spare parts leave the last silicon to the meals of the Vess.
  const floor = siliconFloor(residents);
  const inStock = (res: ResourceId) => (input.stocks[res] ?? 0) > (res === 'silicon' ? floor : 0) + EMPTY;
  const makesMeals = (f: Flow) => (f.outputs.food_3 ?? 0) > EMPTY;

  // 3. Point fixe : partage des intrants à sec au prorata des demandes.
  const frac = new Map<string, number>(flows.map((f) => [f.buildingId, 1]));
  for (let iter = 0; iter < 8; iter++) {
    // Arrivages par ressource au facteur courant.
    const inflow: Partial<Record<ResourceId, number>> = {};
    const demand: Partial<Record<ResourceId, number>> = {};
    for (const f of flows) {
      const k = frac.get(f.buildingId)!;
      for (const [r, q] of Object.entries(f.outputs)) {
        inflow[r as ResourceId] = (inflow[r as ResourceId] ?? 0) + (q as number) * k;
      }
      for (const [r, q] of Object.entries(f.inputs)) {
        demand[r as ResourceId] = (demand[r as ResourceId] ?? 0) + (q as number);
      }
    }
    // Silicon goes by the order of the owner, not in equal parts. Before it, one
    // day of emergency meals for every Vess: they eat it, or it fills their reserve.
    const farms = flows.reduce((sum, f) => sum + (makesMeals(f) ? f.inputs.silicon ?? 0 : 0), 0);
    const lanes = { parts: popNeeds.parts, meals: Math.min(farms, popNeeds.cultured), fleet: 0 };
    lanes.fleet = (demand.silicon ?? 0) - lanes.meals;
    const silicon = shareSilicon((inflow.silicon ?? 0) - floor / SILICON_FLOOR_DAYS, lanes, input.siliconOrder ?? SILICON_LANES);
    const industry = lanes.fleet > EMPTY ? silicon.fleet / lanes.fleet : 1;
    const farmed = farms > EMPTY ? (silicon.meals + (farms - lanes.meals) * industry) / farms : 1;
    let changed = false;
    for (const f of flows) {
      let allowed = 1;
      for (const [r, q] of Object.entries(f.inputs)) {
        const res = r as ResourceId;
        if ((q as number) <= EMPTY) continue;
        if (inStock(res)) continue; // stock à puiser
        if (res === 'silicon') {
          allowed = Math.min(allowed, makesMeals(f) ? farmed : industry);
          continue;
        }
        const totalDemand = demand[res] ?? 0;
        const available = inflow[res] ?? 0;
        allowed = Math.min(
          allowed,
          totalDemand > EMPTY ? available / totalDemand : 0,
        );
      }
      const current = frac.get(f.buildingId)!;
      const next = Math.min(1, Math.max(0, allowed));
      if (Math.abs(next - current) > 1e-6) {
        frac.set(f.buildingId, Math.min(current, next));
        changed = true;
      }
    }
    if (!changed) break;
  }

  // 4. Débits nets.
  const stockRates: Partial<Record<ResourceId, number>> = {};
  const lines: ResourceFlow[] = [];
  /** The only way to change a rate: the line that explains it is written with it.
   * A quantity taken for several is split by `splitShares`. */
  const post = (resource: ResourceId, amount: number, made: boolean, whom: readonly { source: FlowSource; weight: number }[]) => {
    stockRates[resource] = (stockRates[resource] ?? 0) + (made ? amount : -amount);
    for (const { source, part } of splitShares(amount, whom)) lines.push({ resource, made, tPerDay: part, source });
  };
  const only = (source: FlowSource) => [{ source, weight: 1 }];
  const depositRates: Partial<Record<ResourceId, number>> = {};
  const industries: IndustryRate[] = [];
  for (const f of flows) {
    const k = frac.get(f.buildingId)!;
    let limiting = f.limiting;
    if (k < 1 - 1e-6 && f.potential > EMPTY) {
      const starving = Object.entries(f.inputs).find(
        ([r, q]) =>
          (q as number) > EMPTY && !inStock(r as ResourceId),
      );
      if (starving) limiting = `input:${starving[0]}`;
    }
    if (limiting === 'paused') {
      // A paused line asks for nothing: its recipe says what it would lack.
      const recipe = input.industries.find((i) => i.buildingId === f.buildingId)!.recipe;
      const missing = Object.keys(RECIPES[recipe as RecipeId]?.inputs ?? {}).find(
        (r) => !inStock(r as ResourceId) && !flows.some((o) => (o.outputs[r as ResourceId] ?? 0) * frac.get(o.buildingId)! > EMPTY),
      );
      if (missing) limiting = `input:${missing}`;
    }
    const site = only({ kind: 'building', id: f.buildingId });
    for (const [r, q] of Object.entries(f.outputs)) post(r as ResourceId, (q as number) * k, true, site);
    for (const [r, q] of Object.entries(f.inputs)) post(r as ResourceId, (q as number) * k, false, site);
    if (f.exhausted) lines.push({ resource: f.exhausted, made: true, tPerDay: 0, source: site[0]!.source });
    if (f.fromDeposit) {
      const out = (f.outputs[f.fromDeposit] ?? 0) * k;
      depositRates[f.fromDeposit] =
        (depositRates[f.fromDeposit] ?? 0) - out;
    }
    industries.push({
      buildingId: f.buildingId,
      effBatchesPerDay: f.potential * k,
      workforceU: f.workforceU,
      limiting,
    });
  }

  // Consommations de la population : puise si stock > 0 OU arrivage suffisant.
  const consumeFamily = (
    family: readonly ResourceId[],
    needPerDay: number,
    whom: (res: ResourceId) => { source: FlowSource; weight: number }[],
  ): number => {
    let served = 0;
    for (const res of family) {
      if (served >= needPerDay - EMPTY) break;
      const stockLeft = input.stocks[res] ?? 0;
      const inflowRate = Math.max(0, stockRates[res] ?? 0);
      if (stockLeft > EMPTY || inflowRate > EMPTY) {
        const take = Math.min(
          needPerDay - served,
          stockLeft > EMPTY ? needPerDay - served : inflowRate,
        );
        post(res, take, false, whom(res));
        served += take;
      }
    }
    return served;
  };

  /** What a family could give now: everything asked while a stock lasts, else the arrivals. */
  const offer = (family: readonly ResourceId[], perDay: number): number =>
    family.some((res) => (input.stocks[res] ?? 0) > EMPTY) ? perDay
      : Math.min(perDay, family.reduce((sum, res) => sum + Math.max(0, stockRates[res] ?? 0), 0));
  const grown = stockRates.silicon ?? 0;
  const cultivated = stockRates.food_3 ?? 0;
  const eaters = (good: 'water' | 'oxygen' | 'medicine') =>
    sharedNeeds(residents, good).map(({ people, weight }) => ({ source: { kind: 'people' as const, people }, weight }));
  const table = serveResidents(popNeeds, { offer,
    draw: (family, tonnes, eater) => consumeFamily(family, tonnes, (res) =>
      (eater === 'living' ? eaters(res === 'oxygen' ? 'oxygen' : 'water') : only({ kind: 'people', people: eater }))),
    parts(perDay) {
      // Below the reserve, parts only take the arrivals that the meals leave.
      const eaten = grown - (stockRates.silicon ?? 0);
      const spare = grown - Math.max(eaten, floor / SILICON_FLOOR_DAYS);
      const taken = inStock('silicon') ? perDay : Math.min(perDay, Math.max(0, spare));
      if (taken > 0) post('silicon', taken, false, only({ kind: 'people', people: 'forged' }));
      return taken;
    } });
  const popConsumption: ResidentNeeds = {
    food: table.food,
    cultured: table.cultured,
    water: table.water,
    oxygen: table.oxygen,
    medicine: consumeFamily(MEDICINE_RESOURCES, popNeeds.medicine, () => eaters('medicine')),
    cells: popNeeds.cells * table.awake,
    coolant: popNeeds.coolant * table.awake,
    parts: popNeeds.parts * table.awake * table.maintained,
  };

  // Drain de loitering des coques en survol (GB §7) : après les consommations
  // de la population, même règle « puise si stock > 0 OU arrivage ».
  const hoverConsumption: Partial<Record<ResourceId, number>> = {};
  for (const [res, need] of Object.entries(input.hoverFuelNeeds ?? {})) {
    if ((need ?? 0) <= EMPTY) continue;
    const fuel=res as ResourceId;
    const before=stockRates[fuel]??0;
    const written=lines.length;
    const taken=consumeFamily([fuel],need as number,()=>only({kind:'hoverFuel'}));
    const enough=taken>=(need??0)-1e-9;
    if(!enough){stockRates[fuel]=before;lines.length=written;}
    hoverConsumption[fuel]=enough?taken:0;
  }
  // Survie des équipages en survol (GB §7) : APRÈS la population (priorité
  // canon), mêmes familles que la survie au sol.
  // Tout ou rien par peuple et par coque : un monde sans piles nourrit quand
  // même les vivants, et les Forged vivent sur leur propre réserve.
  const hoverSurvivalConsumption = { food: 0, water: 0, oxygen: 0 };
  const crews = input.hoverCrews ?? [];
  const hoverFed: People[][] = crews.map(() => []);
  for (const people of TABLE_ORDER) {
    crews.forEach(({ watch, air }, i) => {
      if (!(watch[people] > 0)) return;
      for (const menu of hostMenus(people, watch[people], air)) {
        const before = { ...stockRates }, written = lines.length;
        if (menu.every((c) => consumeFamily(c.family, c.tonnes, () => only({ kind: 'hoverCrew', people })) >= c.tonnes - EMPTY)) {
          for (const { kind, tonnes } of menu)
            if (kind in hoverSurvivalConsumption) hoverSurvivalConsumption[kind as 'food'] += tonnes;
          hoverFed[i]!.push(people);
          return;
        }
        for (const key of Object.keys(stockRates) as ResourceId[]) delete stockRates[key];
        Object.assign(stockRates, before);
        lines.length = written;
      }
    });
  }
  // Acier de réparation des coques à quai (DG §8.7) — même règle.
  // W9g : payable en steel LÉGER OU LOURD (léger d'abord ; le lourd
  // couvre le manque au barème dense 0,05 T/HP). La consommation est
  // NORMALISÉE en équivalent steel_l pour le tout-ou-rien de rebase.
  const repairNeedL = input.repairSteelNeeds ?? 0;
  const guests = Math.min(repairNeedL, input.repairSteelVisitors ?? 0);
  const hulls = () => [{ source: { kind: 'repair' as const }, weight: repairNeedL - guests },
    { source: { kind: 'repairVisitor' as const }, weight: guests }];
  const repairLServed = consumeFamily(['steel_l'], repairNeedL, hulls);
  const repairShortfallL = repairNeedL - repairLServed;
  const repairHServed =
    repairShortfallL > EMPTY
      ? consumeFamily(
          ['steel_h'],
          repairShortfallL * (REPAIR_STEEL_H_T_PER_HP / REPAIR_STEEL_T_PER_HP),
          hulls,
        )
      : 0;
  const repairSteelConsumption =
    repairLServed +
    repairHServed * (REPAIR_STEEL_T_PER_HP / REPAIR_STEEL_H_T_PER_HP);

  const others = cultivated - (stockRates.food_3 ?? 0) - culturedMeals(table, popNeeds.cultured);

  return {
    stockRates,
    flows: lines,
    depositRates,
    industries,
    popConsumption,
    popNeeds,
    forgedAwake: table.awake,
    forgedLacks: table.lacks,
    maintained: table.maintained,
    vessEmergency: table.emergency,
    culturedByOthers: others > EMPTY ? others : 0,
    hoverConsumption,
    hoverSurvivalConsumption,
    hoverFed,
    repairSteelConsumption,
    storageU,
  };
}

function storedTonnes(input: Pick<RatesInput, 'stocks' | 'pooledT'>): number {
  const ready = Object.values(input.stocks).reduce((sum, tonnes) => sum + (tonnes ?? 0), 0);
  return ready + (input.pooledT ?? 0);
}

/** Use the same unrounded stocks and net rates for scheduling and the owner's forecast. */
export function storageReading(
  snap: Pick<RatesInput, 'stocks' | 'storageCapT'> & {
    pooledT: number;
    rates: Pick<RatesResult, 'storageU' | 'stockRates'>;
  },
  nowMs: number,
  timeScale: number,
): StorageReading {
  const amount = storedTonnes(snap);
  const u = STORAGE_EDGE_FRACTIONS.find((edge) => amount < edge * snap.storageCapT - EMPTY);
  const ratePerDay = Object.values(snap.rates.stockRates).reduce((sum, rate) => sum + (rate ?? 0), 0);
  const at = u !== undefined && ratePerDay > EMPTY
    ? whenReaches({ amount, ratePerDay, asOfMs: nowMs }, u * snap.storageCapT, timeScale)
    : null;
  const atMs = at === null ? null : crossingTime(at, nowMs).getTime();
  return {
    storageUsedT: Math.round(amount * 100) / 100,
    storagePooledT: Math.round(snap.pooledT * 100) / 100,
    storageCapT: snap.storageCapT,
    storageU: snap.rates.storageU,
    storageNext: u === undefined ? null : { u, atMs: Number.isFinite(atMs) ? atMs : null },
  };
}
