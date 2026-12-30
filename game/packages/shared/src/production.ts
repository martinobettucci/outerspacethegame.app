/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2/§5.1 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/DAT.md §14.145 */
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
import { landPower, type LandPower } from './artificialLand.js';
import { generatorOutput, powerStop, type Generation } from './skyPower.js';
import { industryEfficiency, POP_NEEDS_PER_1000_PER_DAY, storageBrake, TRACE_MINING_T_PER_DAY } from './formulas.js';
import { GENERIC_MINE } from './genericMine.js';
import { hostMenus, NEED_RESOURCE, TABLE_ORDER, type Watch } from './crewSupplies.js';
import { FARM_KEY, farmLines, lineRuns, shareBatches, type FarmLine } from './farmLines.js';
import { FOOD_VALUE, FOODS, isFood, type Diner, type FoodId, type FoodStock, type Meals, type Plates } from './meals.js';
import { teamWork, type TeamMix } from './mixedTeams.js';
import { jobsOptimal } from './popv2.js';
import { RECIPES, type RecipeId } from './recipes.js';
import {
  emptyResidents, residentNeeds, serveResidents, sharedNeeds,
  type ResidentNeeds, type Residents, type StandbyLack,
} from './residents.js';
import type { FlowSource, ResourceFlow } from './resourceLedger.js';
import { BASIC_RESOURCES, MEDICINE_RESOURCES, type ResourceId } from './resources.js';
import type { People } from './types.js';
import { REPAIR_STEEL_H_T_PER_HP, REPAIR_STEEL_T_PER_HP } from './wear.js';

export interface IndustryState {
  buildingId: string;
  key: string;
  level: 1 | 2 | 3;
  /** 'extract:<resource>', GENERIC_MINE.recipe or an industry recipe. */
  recipe: string;
  /** Lots/jour de base au niveau (déjà résolu depuis le catalogue). */
  baseBatchesPerDay: number;
  /** Share of extra batches from the person running this site. */
  postBonus?: number;
  workforce: number;
  runPct: number; // 0..100
  /** Game days since its staff was last changed. Absent, a settled team. */
  staffedDays?: number;
  /** The foods of a farm. Absent, one line on `recipe`. */
  lines?: readonly FarmLine[] | null;
  /** @spec docs/BACKLOG.md#O5-45. A smelter with a burning open: its team
   * burns, and the recipe neither takes nor makes anything. */
  burning?: boolean;
}

export type LimitingFactor =
  | 'ok'
  | 'paused'
  | 'no_team'
  | 'understaffed'
  | 'storage_brake'
  | 'storage_full'
  | 'deposit_dry'
  /** Burning surplus stock instead of its recipe (DAT §14.192). */
  | 'burning'
  /** A line of a farm: stopped by the owner, or being refitted. */
  | 'stopped'
  | 'retooling'
  | `input:${string}`;

export interface LineRate {
  recipe: FoodId;
  effBatchesPerDay: number;
  limiting: LimitingFactor;
}
export interface IndustryRate {
  buildingId: string;
  /** Lots/jour effectifs après tous les facteurs. */
  effBatchesPerDay: number;
  /** Utilisation workforce (pour la courbe UI). */
  workforceU: number;
  limiting: LimitingFactor;
  /** What each line of a farm makes. `effBatchesPerDay` is their sum. */
  lines?: LineRate[];
  /** Only on a farm whose team saves: the share of the recipe that a batch takes. */
  inputShare?: number;
  /** Only on a burning site: the share of the burning rate of its level that
   * its team gives. */
  burnPace?: number;
}

export interface RatesInput {
  /** Sites with no recipe or posts. Current reading only. */
  generation?: Generation;
  /** The energy of the artificial land, for the plots open now. */
  land?: LandPower;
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
  /** Tonnes of each food that each people of the world eats (T/day). */
  eaten: Plates;
  /** Does the artificial land have its power? Null on a world without any. */
  landPowered: boolean | null;
  /** Drain de loitering SERVI par le stock, par fuel_x (T/jour). */
  hoverConsumption: Partial<Record<ResourceId, number>>;
  /** Survie d'équipage en survol SERVIE par le stock (T/jour), la nourriture
   * en vrais repas. */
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
  burnPace?: number;
}

/** A farm at work: its batches are shared between the lines that run. */
interface Farm {
  buildingId: string;
  lines: FarmLine[];
  /** The rank of each line that runs. */
  running: number[];
  /** Batches a day of the whole farm, before the resources are counted. */
  capacity: number;
  /** What a batch of each running line takes. */
  perBatch: Partial<Record<ResourceId, number>>[];
  /** The share of the recipe that the team takes, 1 without a saving. */
  inputShare: number;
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

/** A projection only reads the ledger entries used by worldTable. The
 * stocks, rations, deposits and industry rates never depend on this choice. */
export type FlowDetail = 'ledger' | 'table';
export function computeRates(input: RatesInput, detail: FlowDetail = 'ledger'): RatesResult {
  // @spec docs/BACKLOG.md#O5-33 | docs/DAT.md §14.98
  // Chassis on standby take no parts. Only revisit a dry store if some
  // silicon was left unused. Releasing it can make cells and wake chassis.
  let rates = ratesForService(input, 1, detail);
  if (rates.forgedAwake === 1 || (input.stocks.silicon ?? 0) > EMPTY ||
      (rates.stockRates.silicon ?? 0) <= EMPTY) return rates;

  // First try the actual share in service. If it changes, bisect the range
  // and keep the side that leaves enough silicon for those in service.
  let low = 0, high = 1, share = rates.forgedAwake;
  for (let i = 0; i < 48; i++) {
    const trial = ratesForService(input, share, detail);
    if (trial.forgedAwake <= share) {
      rates = trial;
      if (share - trial.forgedAwake < 1e-12) break;
      high = share;
    } else {
      low = share;
    }
    share = (low + high) / 2;
  }
  return rates;
}

function ratesForService(input: RatesInput, inService: number, detail: FlowDetail): RatesResult {
  // Les réserves AMM comptent dans le cap (DG §3.3b) : elles occupent le
  // stockage physique sans être dépensables par la production.
  const totalStock = storedTonnes(input);
  const storageU = input.storageCapT > 0 ? totalStock / input.storageCapT : 1;
  const brake = storageBrake(storageU);

  // 1. Potentiel de chaque industrie.
  const flows: Flow[] = [];
  const farms: Farm[] = [];
  for (const ind of input.industries) {
    // v2 (chunk BB) : l'optimum dérive avec la population totale
    // (DG §3.2-v2 e — le « point qui shifte »).
    const optimal = jobsOptimal(ind.key, ind.level, input.population);
    const workforceU = optimal > 0 ? ind.workforce / optimal : 0;
    const base = ind.baseBatchesPerDay * (1 + (ind.postBonus ?? 0));
    const runFrac = Math.min(100, Math.max(0, ind.runPct)) / 100;

    let limiting: LimitingFactor = 'ok';
    if (brake === 0) limiting = 'storage_full';
    else if (brake < 1) limiting = 'storage_brake';
    else if (workforceU < 0.35) limiting = 'understaffed';
    // @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129
    // At 0 % the building is paused, unless what stops it would still do so after.
    if (runFrac === 0 && brake > 0) limiting = 'paused';

    // @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185
    // Only an ordinary mine on a missing seam skips the bell. All twelve
    // outputs of the separator share the actual level 3 shift.
    const resource = ind.recipe.startsWith('extract:') ? ind.recipe.slice('extract:'.length) as ResourceId : null;
    const isTrace = resource !== null && !(resource in input.deposits);
    const eWork = industryEfficiency(workforceU, isTrace);
    if (eWork === 0) limiting = 'no_team';
    const trace = !input.artificial && input.planetMultiplier > 0
      ? TRACE_MINING_T_PER_DAY * eWork * runFrac * brake : 0;
    if (ind.key === 'mine' && ind.level === GENERIC_MINE.level && ind.recipe === GENERIC_MINE.recipe) {
      // One source, twelve simultaneous flows. No fromDeposit, even above a rich seam.
      flows.push({
        buildingId: ind.buildingId, inputs: {},
        outputs: Object.fromEntries(BASIC_RESOURCES.map(resource => [resource, trace])),
        potential: trace * BASIC_RESOURCES.length, workforceU, limiting,
      });
      continue;
    }

    const team = teamWork(input.team ?? { forged: 0, vess: 0 }, ind.staffedDays ?? Infinity, input.maintained ?? 1);
    // @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5. The team alone
    // sets the pace of a burning. The recipe keeps its lines, at zero.
    if (ind.burning) {
      const recipe = RECIPES[ind.recipe as RecipeId];
      const none = (goods: object = {}) => Object.fromEntries(Object.keys(goods).map((r) => [r, 0]));
      flows.push({
        buildingId: ind.buildingId, inputs: none(recipe?.inputs), outputs: none(recipe?.outputs), potential: 0,
        workforceU, limiting: eWork === 0 ? 'no_team' : 'burning', burnPace: eWork * team.output,
      });
      continue;
    }
    if (resource !== null) {
      const hasDeposit = (input.deposits[resource] ?? 0) > EMPTY;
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
      // An ordinary mine needs hands even on traces (§3.3).
      const rate = isTrace
        ? trace
        : base * eWork * runFrac * input.planetMultiplier * brake * team.output;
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

    const batches =
      base * eWork * runFrac * input.planetMultiplier * brake * team.output;
    const lines = ind.key === FARM_KEY ? farmLines({ ...ind, lines: ind.lines ?? null }) : null;
    if (lines) {
      const running = lines.flatMap((line, i) => (lineRuns(line) ? [i] : []));
      farms.push({
        buildingId: ind.buildingId, lines, running, capacity: batches,
        perBatch: running.map((i) => Object.fromEntries(Object.entries(RECIPES[lines[i]!.recipe].inputs)
          .map(([r, q]) => [r, (q as number) * team.inputs]))), inputShare: team.inputs,
        workforceU, limiting,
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
  //    own weights by age. The food is served in the order of the table.
  const residents = input.residents ?? { ...emptyResidents(), human: { children: 0, actives: input.population, seniors: 0 } };
  const popNeeds = residentNeeds(
    residents,
    input.breathesOxygen ?? false,
    POP_NEEDS_PER_1000_PER_DAY.medicine / 1_000,
  );

  const inStock = (res: ResourceId) => (input.stocks[res] ?? 0) > EMPTY;

  // 3. Point fixe : partage des intrants à sec au prorata des demandes. A line
  //    of a farm first asks for its equal share, then for what the starved
  //    lines leave it. Nobody makes anything out of food: farms come last.
  const frac = new Map<string, number>();
  const claims = farms.map((farm) => farm.running.map(() => farm.capacity / farm.running.length));
  const asked = (farm: Farm, claim: readonly number[]) => {
    const sum: Partial<Record<ResourceId, number>> = {}, most: Partial<Record<ResourceId, number>> = {};
    farm.perBatch.forEach((inputs, i) => {
      for (const [r, q] of Object.entries(inputs) as [ResourceId, number][]) {
        sum[r] = (sum[r] ?? 0) + claim[i]! * q;
        most[r] = Math.max(most[r] ?? 0, farm.capacity * q);
      }
    });
    return Object.fromEntries(Object.entries(sum).map(([r, q]) => [r, Math.min(q, most[r as ResourceId]!)])) as typeof sum;
  };
  /** Settle every industry for the present claims of the farms, and return the
   * share that a farm receives of each resource it asks for. */
  const settle = (): ((res: ResourceId) => number) => {
    let given: (res: ResourceId) => number = () => 1;
    for (const f of flows) frac.set(f.buildingId, 1);
    const farmed: Partial<Record<ResourceId, number>> = {};
    farms.forEach((farm, n) => {
      for (const [r, q] of Object.entries(asked(farm, claims[n]!)) as [ResourceId, number][]) farmed[r] = (farmed[r] ?? 0) + q;
    });
    for (let iter = 0; iter < 8; iter++) {
      // Arrivages par ressource au facteur courant.
      const inflow: Partial<Record<ResourceId, number>> = {};
      const demand: Partial<Record<ResourceId, number>> = { ...farmed };
      for (const f of flows) {
        const k = frac.get(f.buildingId)!;
        for (const [r, q] of Object.entries(f.outputs)) {
          inflow[r as ResourceId] = (inflow[r as ResourceId] ?? 0) + (q as number) * k;
        }
        for (const [r, q] of Object.entries(f.inputs)) {
          demand[r as ResourceId] = (demand[r as ResourceId] ?? 0) + (q as number);
        }
      }
      // @spec docs/BACKLOG.md#O5-33 | docs/DAT.md §14.98
      // Only the remainder is available to industry. The actual debit for
      // parts is posted once, by serveResidents, after the buildings.
      if (!inStock('silicon') && popNeeds.parts > 0)
        inflow.silicon = Math.max(0, (inflow.silicon ?? 0) - popNeeds.parts * inService);
      const share = (res: ResourceId) => {
        if (inStock(res)) return 1;
        const total = demand[res] ?? 0;
        return total > EMPTY ? Math.min(1, Math.max(0, (inflow[res] ?? 0) / total)) : 0;
      };
      given = share;
      let changed = false;
      for (const f of flows) {
        let allowed = 1;
        for (const [r, q] of Object.entries(f.inputs)) {
          if ((q as number) > EMPTY) allowed = Math.min(allowed, share(r as ResourceId));
        }
        const current = frac.get(f.buildingId)!;
        // Even a shortfall below the convergence tolerance belongs to the parts.
        if (allowed < current && (current - allowed > 1e-6 || f.inputs.silicon)) {
          frac.set(f.buildingId, allowed);
          changed = true;
        }
      }
      if (!changed) break;
    }
    return given;
  };
  const planned = (farm: Farm, claim: readonly number[], given: (res: ResourceId) => number, bounded: boolean) => {
    const budget: Partial<Record<ResourceId, number>> = {};
    for (const [res, tonnes] of Object.entries(asked(farm, claim)) as [ResourceId, number][])
      if (!inStock(res) && (bounded || given(res) < 1)) budget[res] = tonnes * given(res);
    return shareBatches(farm.capacity, farm.perBatch, budget);
  };
  let given = settle();
  let plans = farms.map((farm, n) => planned(farm, claims[n]!, given, false));
  // Claims only grow, up to the whole farm: the rounds end.
  for (let round = 0; ; round++) {
    let raised = false;
    plans.forEach((plan, n) => plan.batches.forEach((batches, i) => {
      if (batches <= claims[n]![i]! + 1e-6) return;
      claims[n]![i] = batches;
      raised = true;
    }));
    if (!raised) break;
    given = settle();
    // The last round never takes more than what was asked for.
    const last = round >= 12;
    plans = farms.map((farm, n) => planned(farm, claims[n]!, given, last));
    if (last) break;
  }

  // 4. Débits nets.
  const stockRates: Partial<Record<ResourceId, number>> = {};
  const lines: ResourceFlow[] = [];
  /** The only way to change a rate: the line that explains it is written with it.
   * A quantity taken for several is split by `splitShares`. */
  const post = (resource: ResourceId, amount: number, made: boolean, whom: readonly { source: FlowSource; weight: number }[]) => {
    stockRates[resource] = (stockRates[resource] ?? 0) + (made ? amount : -amount);
    if (detail === 'table' && (made || !isFood(resource) || whom[0]?.source.kind !== 'hoverCrew')) return;
    for (const { source, part } of splitShares(amount, whom)) lines.push({ resource, made, tPerDay: part, source });
  };
  const only = (source: FlowSource) => [{ source, weight: 1 }];
  const depositRates: Partial<Record<ResourceId, number>> = {};
  const industries: IndustryRate[] = [];
  for (const f of flows) {
    const k = frac.get(f.buildingId)!;
    let limiting = f.limiting;
    if (k < 1 - 1e-6 && f.potential > EMPTY) {
      // An empty tank can be served in full by a mine. Name the input
      // whose share actually sets this building's pace.
      const starving = Object.entries(f.inputs).find(
        ([r, q]) =>
          (q as number) > EMPTY && given(r as ResourceId) <= k + 1e-6,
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
    if (detail === 'ledger' && f.exhausted) lines.push({ resource: f.exhausted, made: true, tPerDay: 0, source: site[0]!.source });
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
      ...(f.burnPace !== undefined && { burnPace: f.burnPace }),
    });
  }
  farms.forEach((farm, n) => {
    const site = only({ kind: 'building', id: farm.buildingId });
    const { batches, lacks } = plans[n]!;
    /** A paused line asks for nothing: its recipe says what it would lack. */
    const wouldLack = (recipe: FoodId) => (Object.keys(RECIPES[recipe].inputs) as ResourceId[])
      .find((r) => !inStock(r) && !flows.some((o) => (o.outputs[r] ?? 0) * frac.get(o.buildingId)! > EMPTY));
    const rates = farm.lines.map((line, rank): LineRate => {
      const i = farm.running.indexOf(rank);
      if (i < 0) return { recipe: line.recipe, effBatchesPerDay: 0, limiting: line.readyAt ? 'retooling' : 'stopped' };
      const missing = lacks[i] ?? (farm.limiting === 'paused' ? wouldLack(line.recipe) : null);
      return { recipe: line.recipe, effBatchesPerDay: batches[i]!, limiting: missing ? `input:${missing}` : farm.limiting };
    });
    // The foods share water and carbon: the day writes each good of the farm once.
    const made: Partial<Record<ResourceId, number>> = {}, used: Partial<Record<ResourceId, number>> = {};
    farm.running.forEach((rank, i) => {
      const { inputs, outputs } = RECIPES[farm.lines[rank]!.recipe];
      // Keep zero lines for a missing team so the forecast can show both sides.
      if (!(batches[i]! > 0) && farm.limiting !== 'no_team') return;
      for (const [r, q] of Object.entries(outputs) as [ResourceId, number][]) made[r] = (made[r] ?? 0) + q * batches[i]!;
      for (const r of Object.keys(inputs) as ResourceId[]) used[r] = (used[r] ?? 0) + farm.perBatch[i]![r]! * batches[i]!;
    });
    for (const [r, tonnes] of Object.entries(made) as [ResourceId, number][]) post(r, tonnes, true, site);
    for (const [r, tonnes] of Object.entries(used) as [ResourceId, number][]) post(r, tonnes, false, site);
    const total = batches.reduce((sum, b) => sum + b, 0);
    // The farm is short only when the other lines could not take the share.
    const held = rates.find((rate) => rate.limiting.startsWith('input:'));
    industries.push({
      buildingId: farm.buildingId, effBatchesPerDay: total, workforceU: farm.workforceU, lines: rates,
      ...(farm.inputShare < 1 && { inputShare: farm.inputShare }),
      limiting: farm.limiting === 'storage_full' ? farm.limiting
        : !farm.running.length ? (rates.some((rate) => rate.limiting === 'retooling') ? 'retooling' : 'stopped')
          : held && total <= farm.capacity * (1 - 1e-6) ? held.limiting
            : farm.limiting === 'paused' && held ? held.limiting : farm.limiting,
    });
  });
  // The rates keep the order of the buildings that were given.
  const order = new Map(input.industries.map((ind, i) => [ind.buildingId, i]));
  industries.sort((a, b) => order.get(a.buildingId)! - order.get(b.buildingId)!);

  // The Forged can use these arrivals even with an empty store. Keep the
  // source when stopped so the owner can still account for the building.
  if (input.generation) {
    for (const { buildingId, key, level, stop } of input.generation.sites) {
      const held = powerStop(stop, input.planetMultiplier > 0, storageU);
      post('fuel_cells', generatorOutput[key](level, input.generation.sky, held), true,
        only({ kind: 'building', id: buildingId }));
    }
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

  /** What a good could give now: everything asked while a stock lasts, else the arrivals. */
  const offer = (res: ResourceId, perDay: number): number =>
    (input.stocks[res] ?? 0) > EMPTY ? perDay : Math.min(perDay, Math.max(0, stockRates[res] ?? 0));
  const eaters = (good: 'water' | 'oxygen' | 'medicine') =>
    sharedNeeds(residents, good).map(({ people, weight }) => ({ source: { kind: 'people' as const, people }, weight }));
  const table = serveResidents(popNeeds, { offer,
    draw: (resource, tonnes, eater) => consumeFamily([resource], tonnes, (res) =>
      (eater === 'living' ? eaters(res === 'oxygen' ? 'oxygen' : 'water') : only({ kind: 'people', people: eater }))),
    // The served fraction uses this exact debit, even for a trickle below EMPTY.
    parts: (perDay) => {
      const tonnes = offer('silicon', perDay);
      if (tonnes > 0) post('silicon', tonnes, false, only({ kind: 'people', people: 'forged' }));
      return tonnes;
    },
  });
  const popConsumption: ResidentNeeds = {
    meals: table.meals,
    food: table.food,
    water: table.water,
    oxygen: table.oxygen,
    medicine: consumeFamily(MEDICINE_RESOURCES, popNeeds.medicine, () => eaters('medicine')),
    cells: popNeeds.cells * table.awake,
    coolant: popNeeds.coolant * table.awake,
    parts: popNeeds.parts * table.awake * table.maintained,
  };

  // @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4
  // After the residents and before the ships. All of it, or nothing at all.
  let landPowered: boolean | null = null;
  if (input.land) {
    const { buildingId, cells } = input.land;
    landPowered = landPower(input.land, input.stocks.fuel_cells ?? 0).on && offer('fuel_cells', cells) >= cells - EMPTY;
    post('fuel_cells', landPowered ? cells : 0, false, only({ kind: 'building', id: buildingId }));
  }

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
  /** Serve real meals from the foods of a menu, the best first. */
  const dish = (foods: readonly FoodId[], meals: number, diner: Diner): number => {
    let left = meals;
    for (const food of foods) {
      if (left <= EMPTY) break;
      left -= consumeFamily([food], left / FOOD_VALUE[food][diner], () => only({ kind: 'hoverCrew', people: diner }))
        * FOOD_VALUE[food][diner];
    }
    return meals - left;
  };
  for (const { people, menu: rank } of TABLE_ORDER) {
    crews.forEach(({ watch, air }, i) => {
      if (!(watch[people] > 0) || hoverFed[i]!.includes(people)) return;
      const menu = hostMenus(people, watch[people], air)[rank]!;
      const before = { ...stockRates }, written = lines.length;
      const serve = ({ kind, tonnes }: (typeof menu.courses)[number]) => (kind === 'food'
        ? dish(menu.foods, tonnes, people as Diner)
        : consumeFamily([NEED_RESOURCE[kind]], tonnes, () => only({ kind: 'hoverCrew', people })));
      if (menu.courses.every((course) => serve(course) >= course.tonnes - EMPTY)) {
        for (const { kind, tonnes } of menu.courses)
          if (kind in hoverSurvivalConsumption) hoverSurvivalConsumption[kind as 'food'] += tonnes;
        hoverFed[i]!.push(people);
        return;
      }
      for (const key of Object.keys(stockRates) as ResourceId[]) delete stockRates[key];
      Object.assign(stockRates, before);
      lines.length = written;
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
    eaten: table.eaten,
    landPowered,
    hoverConsumption,
    hoverSurvivalConsumption,
    hoverFed,
    repairSteelConsumption,
    storageU,
  };
}

/** What the store holds, market reserves included. */
export function storedTonnes(input: Pick<RatesInput, 'stocks' | 'pooledT'>): number {
  const ready = Object.values(input.stocks).reduce((sum, tonnes) => sum + (tonnes ?? 0), 0);
  return ready + (input.pooledT ?? 0);
}

/** The table of a world, as `mealDays` reads it: what its residents need, what
 * each food receives a day before anyone eats, and what the crews in orbit eat. */
export interface WorldTable { needs: Meals; arrivals: FoodStock; guests: Meals; training?: import('./school.js').SchoolUse }
export function worldTable(rates: Pick<RatesResult, 'stockRates' | 'eaten' | 'popNeeds' | 'flows'>): WorldTable {
  const guests: Meals = { human: 0, vess: 0 };
  const arrivals: FoodStock = Object.fromEntries(FOODS.map((food) =>
    [food, (rates.stockRates[food] ?? 0) + (rates.eaten.human[food] ?? 0) + (rates.eaten.vess[food] ?? 0)]));
  for (const { resource, made, tPerDay, source } of rates.flows) {
    if (made || !isFood(resource) || (source.kind !== 'hoverCrew' && source.kind !== 'training')) continue;
    arrivals[resource] = (arrivals[resource] ?? 0) + tPerDay;
    // A finite class is neither a loss of harvest nor a permanent passenger.
    if (source.kind === 'hoverCrew') guests[source.people as Diner] += tPerDay * FOOD_VALUE[resource][source.people as Diner];
  }
  return { needs: rates.popNeeds.meals, arrivals, guests };
}
