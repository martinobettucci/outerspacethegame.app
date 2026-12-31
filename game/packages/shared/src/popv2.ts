/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/**
 * Population & Employment v2 — règles PURES (DESIGN_GUIDE §3.2-v2,
 * canon GB §10 réécrit 2026-07-19 ; équilibré Round 9, guide v0.10).
 *
 * Chunk BA : démographie 3 âges, natalité, rations (oxygène compris),
 * modulateur de croissance, parabole de sur-capacité, horloges de mort.
 * Chunk BB : emploi universel, popScale, suppression d'E_planet et
 * mortalité du chômage (livrés dans cet ordre pour préserver les mondes).
 * Suivi post-BD : burn médical optionnel pondéré C/A/S, hors natalité et
 * hors horloges de survie (décision responsable 2026-07-20).
 */
import { isGenericMine } from './genericMine.js';
import type { Climate } from './types.js';

/* ------------------------------------------------------------------ */
/* §a — Âges & vieillissement                                          */
/* ------------------------------------------------------------------ */

/** Époques (jours de jeu). [TUNE] DG §3.2-v2 a */
export const CHILD_DAYS = 20;
export const ACTIVE_DAYS = 60;
export const SENIOR_DAYS = 30;

/** Pyramide stationnaire (découle des époques 20/60/30). */
export const STABLE_PYRAMID = {
  children: CHILD_DAYS / (CHILD_DAYS + ACTIVE_DAYS + SENIOR_DAYS),
  actives: ACTIVE_DAYS / (CHILD_DAYS + ACTIVE_DAYS + SENIOR_DAYS),
  seniors: SENIOR_DAYS / (CHILD_DAYS + ACTIVE_DAYS + SENIOR_DAYS),
} as const;

export interface Pyramid {
  children: number;
  actives: number;
  seniors: number;
}

/** Historique cumulatif observable de la démographie (GB §10, chunk BD). */
export interface DemographicCounters {
  deaths: Pyramid;
  exodus: Pyramid;
}

const finiteNonNegative = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

/**
 * Normalise le JSON DB ancien/incomplet en schéma C/A/S strict. Une seule
 * fonction sert à la simulation ET à l'intel : aucun champ absent/null.
 */
export function normalizeDemographicCounters(raw: unknown): DemographicCounters {
  const source =
    raw && typeof raw === 'object'
      ? (raw as {
          deaths?: Partial<Pyramid>;
          exodus?: Partial<Pyramid>;
        })
      : {};
  return {
    deaths: {
      children: finiteNonNegative(source.deaths?.children),
      actives: finiteNonNegative(source.deaths?.actives),
      seniors: finiteNonNegative(source.deaths?.seniors),
    },
    exodus: {
      children: finiteNonNegative(source.exodus?.children),
      actives: finiteNonNegative(source.exodus?.actives),
      seniors: finiteNonNegative(source.exodus?.seniors),
    },
  };
}

/** Répartit un total sur la pyramide stationnaire (spawn, défauts). */
export function stableSplit(total: number): Pyramid {
  const children = total * STABLE_PYRAMID.children;
  const seniors = total * STABLE_PYRAMID.seniors;
  return { children, actives: total - children - seniors, seniors };
}

/**
 * Flux de vieillissement sur dt jours (matérialisation quotidienne) :
 * C→A, A→S, S→† — continus, jamais modulés (§3.2-v2 d).
 */
export function agingFlows(
  pyr: Pyramid,
  dtDays: number,
): { toActives: number; toSeniors: number; seniorDeaths: number } {
  return {
    toActives: (pyr.children / CHILD_DAYS) * dtDays,
    toSeniors: (pyr.actives / ACTIVE_DAYS) * dtDays,
    seniorDeaths: (pyr.seniors / SENIOR_DAYS) * dtDays,
  };
}

/* ------------------------------------------------------------------ */
/* §b — Rations                                                        */
/* ------------------------------------------------------------------ */

/** Ration enfants/seniors relative aux actifs. [TUNE] */
export const RATION_CS = 0.6;
/** Oxygène (climats hostiles seulement), T/1000 têtes/j. [TUNE] */
export const OXYGEN_PER_1000_PER_DAY = 0.6;
/**
 * Pondération distincte du burn de médicaments. La médecine n'est pas une
 * ration de survie : enfants et seniors en consomment davantage qu'un actif.
 * [TUNE-v1, décision responsable 2026-07-20]
 */
export const MEDICINE_AGE_WEIGHTS = {
  children: 1.25,
  actives: 1,
  seniors: 1.5,
} as const;

/** Têtes pondérées pour les rations de survie (actifs 1×, C/S 0,6×). */
export function weightedHeads(pyr: Pyramid): number {
  return pyr.actives + RATION_CS * (pyr.children + pyr.seniors);
}

/** Têtes pondérées pour le burn médical optionnel (C 1,25× / A 1× / S 1,5×). */
export function medicineWeightedHeads(pyr: Pyramid): number {
  return (
    MEDICINE_AGE_WEIGHTS.children * pyr.children +
    MEDICINE_AGE_WEIGHTS.actives * pyr.actives +
    MEDICINE_AGE_WEIGHTS.seniors * pyr.seniors
  );
}

/**
 * La mitigation est tout-ou-rien : réserve positive (qui sert le plein burn)
 * ou flux live couvrant 100 % du besoin. Un flux partiel à stock zéro peut
 * être consommé physiquement, mais ne médicamente pas la population.
 */
export function hasFullMedicineSupply(served: number, need: number): boolean {
  return need <= 1e-9 || served >= need - 1e-9;
}

/** L'oxygène est-il respiré AU STOCK sur ce climat ? (temperate = ambiant) */
export function breathesFromStock(climate: Climate): boolean {
  return climate !== 'temperate';
}

/* ------------------------------------------------------------------ */
/* §c — Natalité                                                       */
/* ------------------------------------------------------------------ */

/**
 * Naissances par actif et par jour selon le niveau de residential ACTIF
 * (0 = aucun ⇒ natalité NULLE, canon). [TUNE — Round 9 : ×6 vs la spec
 * initiale, la démographie doit boomer (+~4 %/j) pour que la pression
 * d'exode atteigne l'ancre J+35–40.]
 */
export const NATALITY_BY_RESIDENTIAL = [0, 0.12, 0.18, 0.24] as const;

/* ------------------------------------------------------------------ */
/* §d — Modulateur de croissance                                       */
/* ------------------------------------------------------------------ */

/** M_eff = floor + (1 − floor) × Ē. [TUNE] */
export const GROWTH_EFF_FLOOR = 0.5;
/** Ē neutre quand aucun bâtiment n'emploie. [TUNE-interp] */
export const GROWTH_EFF_NEUTRAL = 0.7;
/** M_life par ressource : déficit / normal / abondance ; produit borné. [TUNE] */
export const LIFE_DEFICIT_FACTOR = 0.5;
export const LIFE_ABUNDANCE_FACTOR = 1.15;
export const LIFE_ABUNDANCE_RHO = 1.5;
export const LIFE_CAP = 1.5;

/**
 * M_life à partir des ρ = production locale / consommation par ressource
 * de vie (les imports ne nourrissent JAMAIS la croissance — canon).
 */
export function lifeModulator(rhos: number[]): number {
  let m = 1;
  for (const rho of rhos) {
    if (rho < 1) m *= LIFE_DEFICIT_FACTOR;
    else if (rho >= LIFE_ABUNDANCE_RHO) m *= LIFE_ABUNDANCE_FACTOR;
  }
  return Math.min(LIFE_CAP, m);
}

/** M_growth complet (Ē ∈ [0,1] moyen pondéré par staff, ou neutre). */
export function growthModulator(meanEfficiency: number, rhos: number[]): number {
  const mEff = GROWTH_EFF_FLOOR + (1 - GROWTH_EFF_FLOOR) * meanEfficiency;
  return mEff * lifeModulator(rhos);
}

/* ------------------------------------------------------------------ */
/* §h — Sur-capacité (parabole) & maladie v2                           */
/* ------------------------------------------------------------------ */

/** Pression de maladie parabolique au-delà du cap. [TUNE] */
export const OVERCAP_ILLNESS_COEF = 1.2;
/**
 * Morts paraboliques au-delà du cap. [TUNE — Round 9 : 0,015 → 0,25,
 * sinon le boom dépasse la parabole et les mondes s'installent à
 * 2,3 × cap ; à 0,25 l'équilibre est ≈ 1,31 × cap.]
 */
export const OVERCAP_DEATHS_COEF = 0.25;
/** Réduction d'indice de maladie par niveau de clinique. [TUNE] */
export const CLINIC_REDUCTION = [0, 0.1, 0.2, 0.35] as const;

/** Indice de maladie réellement létal après la meilleure clinique active. */
export function effectiveIllness(
  illness: number,
  clinicLevel: number,
  clinicRate = 1,
): number {
  return Math.max(0, illness - (CLINIC_REDUCTION[clinicLevel] ?? 0) * clinicRate);
}

/** dI/jour v2 : parabole de sur-cap − décroissance (×2 sans couverture médicale). */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §3.2/§4.1. */
export function illnessDeltaV2(
  overRatio: number,
  illness: number,
  medicineUnavailable: boolean,
  decayMultiplier = 1,
): number {
  const o = Math.max(0, overRatio);
  const growth = OVERCAP_ILLNESS_COEF * o * o * (medicineUnavailable ? 2 : 1);
  return growth - 0.05 * illness * decayMultiplier;
}

/** Morts de maladie par jour (indice APRÈS réduction clinique). */
export function illnessDeathsPerDay(
  illness: number,
  clinicLevel: number,
  pop: number,
  clinicRate = 1,
): number {
  return 0.03 * effectiveIllness(illness, clinicLevel, clinicRate) * pop;
}

/** Morts paraboliques de sur-capacité par jour. */
export function overcapDeathsPerDay(pop: number, cap: number): number {
  const o = Math.max(0, pop / cap - 1);
  return OVERCAP_DEATHS_COEF * o * o * pop;
}

/* ------------------------------------------------------------------ */
/* §i — Horloges de mort planétaires                                   */
/* ------------------------------------------------------------------ */

/** Jours jusqu'à la mort TOTALE une fois le stock à zéro. (canon) */
export const CLOCK_DAYS: Record<'water' | 'food', number> = {
  water: 3,
  food: 10,
};

/**
 * Morts sous horloge depuis le relevé précédent (un jour, ou moins si la
 * réserve s'est vidée entre-temps) : LINÉAIRES vers l'échéance FIXE posée à
 * l'épuisement. Les derniers habitants tombent À l'échéance, jamais avant.
 */
export function clockDeaths(
  pop: number,
  nowMs: number,
  deadlineMs: number,
  durationDays: number,
  timeScale = 1,
): number {
  const left = Math.max(0, ((deadlineMs - nowMs) * timeScale) / 86_400_000);
  const elapsed = Math.min(1, Math.max(0, durationDays - left));
  return left <= 1e-9 ? pop : (pop * elapsed) / (left + elapsed);
}

/* ------------------------------------------------------------------ */
/* Morts proportionnelles (§g pattern — utilisé dès BA pour clocks/cap) */
/* ------------------------------------------------------------------ */

/** Répartit `deaths` proportionnellement sur la pyramide. */
export function applyDeaths(pyr: Pyramid, deaths: number): Pyramid {
  const pop = pyr.children + pyr.actives + pyr.seniors;
  if (deaths <= 0 || pop <= 0) return pyr;
  const frac = Math.min(1, deaths / pop);
  return {
    children: pyr.children * (1 - frac),
    actives: pyr.actives * (1 - frac),
    seniors: pyr.seniors * (1 - frac),
  };
}

/* ------------------------------------------------------------------ */
/* §e — Emploi universel (chunk BB)                                    */
/* ------------------------------------------------------------------ */

/**
 * Postes de base par type de bâtiment, y compris les trois sans équipe
 * (canon GB §10). Table EXHAUSTIVE (règle de complétude) : les 32
 * types du catalogue. [TUNE] DG §3.2-v2 e.
 */
export const BASE_JOBS: Record<string, number> = {
  solar_field: 0,
  wind_turbine: 0,
  artificial_land: 0,
  telescope: 10,
  probe_pad: 15,
  depot: 10,
  warehouse: 20,
  mine: 50,
  farm: 50,
  waterworks: 50,
  smelter: 50,
  crystal_extractor: 50,
  refinery: 50,
  fuelcell_plant: 50,
  spaceport: 30,
  workshop: 40,
  market: 30,
  residential: 15,
  lab: 40,
  obs_station: 30,
  shipyard: 60,
  military_district: 60,
  weapon_foundry: 60,
  research_center: 50,
  diplomatic_district: 40,
  casino: 50,
  commerce_district: 50,
  faction_hq: 40,
  stargate_yard: 80,
  terraformer: 60,
  artificial_planet_yard: 100,
  clinic: 30,
};

/** Multiplicateur de postes par niveau (absorber plus ET mieux). [TUNE] */
export const JOBS_LEVEL_MULT = [1, 2.4, 5] as const;

/**
 * popScale : l'optimum de CHAQUE bâtiment dérive avec la population
 * totale — le cœur du « point qui shifte » (érosion par négligence).
 * [TUNE — Round 9 : plancher 1,0, sinon les petits mondes saturaient à
 * J+3 au lieu de J+21.]
 */
export const POP_SCALE_REF = 2_000;
export function popScale(totalPop: number): number {
  const raw = Math.sqrt(Math.max(totalPop, 1) / POP_SCALE_REF);
  return Math.min(2, Math.max(1, raw));
}

/** Postes optimaux d'un bâtiment (type × niveau × population). */
export function jobsOptimal(
  buildingKey: string,
  level: 1 | 2 | 3,
  totalPop: number,
  recipe?: string | null,
): number {
  if (isGenericMine(buildingKey, recipe)) return 0;
  const base = BASE_JOBS[buildingKey] ?? 0;
  return base * (JOBS_LEVEL_MULT[level - 1] ?? 1) * popScale(totalPop);
}

/* ------------------------------------------------------------------ */
/* §g — Le chômage tue (chunk BB)                                      */
/* ------------------------------------------------------------------ */

/** Tolérance de chômage sans effet (canon responsable : 7 %). */
export const UNEMP_TOLERANCE = 0.07;
/** Grâce : jours CONSÉCUTIFS au-dessus de la tolérance avant morts. [TUNE] */
export const UNEMP_GRACE_DAYS = 3;
/** γ de mortalité : morts/j = γ × (τ − tolérance) × P. [TUNE] */
export const UNEMP_GAMMA = 0.02;

/** Taux de chômage sur les ACTIFS seuls. */
export function unemploymentRate(staffed: number, actives: number): number {
  if (actives <= 0) return 0;
  return Math.max(0, 1 - staffed / actives);
}

/** Morts quotidiennes de chômage une fois la grâce épuisée. */
export function unemploymentDeathsPerDay(tau: number, pop: number): number {
  return UNEMP_GAMMA * Math.max(0, tau - UNEMP_TOLERANCE) * pop;
}

/**
 * Population de départ du starter. [TUNE — Round 9 : 650 → 350, le
 * starter doit naître SOUS sa capacité d'emploi précoce (saturation
 * J+21, ~15 % de pertes de grâce — « la vie du colonisateur »).]
 */
export const STARTER_POP = 350;

/** A natural or sealed colony needs one whole person across all cohorts.
 * Round-off at the integer boundary is smaller than the storage quantum. */
export function hasResidents(total:number) {
  return total>=1-1e-9
}
export function boardingCapacity(p:Pyramid):Pyramid{
 const seats=(n:number)=>Math.max(0,Math.floor(n+1e-9))
 return {children:seats(p.children),actives:seats(p.actives),seniors:seats(p.seniors)}
}
export function settlePyramid(p:Pyramid){
 const keys=['children','actives','seniors'] as const
 const ranked=keys.map((key,rank)=>{
  const raw=Math.max(0,p[key])*1000, base=Math.floor(raw)
  return {key,base,rank,remainder:raw-base}
 })
 const total=Math.round((Math.max(0,p.children)+Math.max(0,p.actives)+Math.max(0,p.seniors))*1000)
 const left=total-ranked.reduce((n,x)=>n+x.base,0)
 ranked.sort((a,b)=>Math.abs(a.remainder-b.remainder)<1e-9?a.rank-b.rank:b.remainder-a.remainder)
 const result:Pyramid={children:0,actives:0,seniors:0}
 for(const [i,x] of ranked.entries())result[x.key]=(x.base+Number(i<left))/1000
 return {pyramid:result,population:total/1000}
}
