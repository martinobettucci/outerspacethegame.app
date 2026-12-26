/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Settlers & colonization”; docs/GAME_BOOK.md §12/§19; docs/DESIGN_GUIDE.md §3.2-v2/§12. */
/**
 * Colonisation — règles pures (GB §19/§14/§12/§3, DG §12/§3.2/§10.3).
 *
 * Une coque Civil M/L transporte un colonisateur et au moins 200
 * personnes sur un monde libre et habitable. Après 72 heures
 * d'établissement ; « the ship is spent ». Le trajet des settlers paie un
 * péage DÉTERMINISTE (accumulateur fractionnaire par route persistante —
 * « no free sub-20 cohorts », DG §3.2). Les colonies fraîches portent une
 * grâce de 14 jours (pas de conquête ni d'a2g — DG §10.3).
 */
import { BASIC_RESOURCES, type BasicResource, type ResourceBundle } from './resources.js';
import { COLONY_MIN_SETTLERS } from './recipes.js';
import type { Pyramid } from './popv2.js';
import type { HullCategory, HullSize } from './types.js';

/** Risque de trajet de base : 5 % [TUNE, DG §3.2]. */
export const SETTLER_TRIP_RISK_BASE = 0.05;

/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §6
 * Maximal route carry can push the next loss up by one passenger. */
export function minimumEmbarkation(risk = SETTLER_TRIP_RISK_BASE): number {
  return Math.ceil(COLONY_MIN_SETTLERS / (1 - Math.min(SETTLER_TRIP_RISK_BASE, Math.max(0, risk))));
}

/** Grâce d'une colonie fraîche : 14 jours [TUNE, DG §10.3]. */
export const COLONY_GRACE_DAYS = 14;

/**
 * Tuiles consommées par la conversion de coque : depot L1 (tuile 0) +
 * spaceport L1 (tuile 1) — la « spaceport_S » du guide se traduit dans le
 * catalogue à 3 niveaux en spaceport L1 [TUNE interp, JOURNAL].
 */
export const COLONY_CONVERTED_TILES = [0, 1] as const;

/** Part d'un tirage de pilote qui sort du risque : un sur six [TUNE, DG §3.2]. */
export const SETTLER_DRAW_DIVISOR = 6;

/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §3.2
 * Risque effectif d'un trajet : base − Σ tirages des pilotes de l'équipage ÷ 6,
 * jamais sous 0. `draws` sont les valeurs brutes `settler_risk_reduction`. */
export function settlerTripRisk(draws: number[]): number {
  const total = draws.reduce((s, r) => s + Math.max(0, r), 0);
  const risk = SETTLER_TRIP_RISK_BASE - total / SETTLER_DRAW_DIVISOR;
  // Le meilleur tirage laisse une poussière binaire au lieu de zéro.
  return risk > 1e-12 ? risk : 0;
}

/**
 * Péage déterministe d'une cohorte : l'espérance (settlers × risque)
 * s'ajoute au report fractionnaire de LA ROUTE ; les morts sont la partie
 * entière, le reste re-devient le report. Aucun dé — un coût connu.
 */
export function settlerLosses(
  settlers: number,
  risk: number,
  carryIn: number,
): { deaths: number; carryOut: number } {
  // Quantifié à 1e-9 : un péage DÉTERMINISTE ne dépend pas de la poussière
  // binaire (300 × 0,03 = 8,999999… en IEEE 754 → 9 morts, pas 8).
  const expected = Math.round((settlers * Math.max(0, risk) + Math.max(0, carryIn)) * 1e9) / 1e9;
  const deaths = Math.min(settlers, Math.floor(expected));
  return { deaths, carryOut: Math.max(0, expected - deaths) };
}

/** Manifeste entier C/A/S porté par une coque Civil (chunk BD). */
export type SettlerManifest = Pyramid;

export function settlerManifestTotal(manifest: SettlerManifest): number {
  return manifest.children + manifest.actives + manifest.seniors;
}

/**
 * Ventile le péage entier d'une route proportionnellement sur C/A/S par
 * méthode du plus fort reste. Le départage stable C→A→S rend le résultat
 * totalement déterministe et conserve exactement le nombre de morts.
 * [TUNE-v1 interp, POP_V2_PLAN chunk BD]
 */
export function allocateSettlerDeaths(manifest: SettlerManifest, deaths: number): SettlerManifest {
  return apportionResidents(manifest, deaths);
}

/** Split a whole headcount in the source age proportions. The exact
 * allocation is useful both at embarkation and when applying a loss. */
export function apportionResidents(manifest: SettlerManifest, headcount: number): SettlerManifest {
  const keys = ['children', 'actives', 'seniors'] as const;
  const clean: SettlerManifest = {
    children: Math.max(0, Math.floor(manifest.children)),
    actives: Math.max(0, Math.floor(manifest.actives)),
    seniors: Math.max(0, Math.floor(manifest.seniors)),
  };
  const total = settlerManifestTotal(clean);
  const target = Math.min(total, Math.max(0, Math.floor(headcount)));
  if (target === 0 || total === 0) {
    return { children: 0, actives: 0, seniors: 0 };
  }

  const shares = keys.map((key, index) => {
    const exact = (clean[key] * target) / total;
    return {
      key,
      index,
      quantity: Math.floor(exact),
      remainder: exact - Math.floor(exact),
    };
  });
  let left = target - shares.reduce((sum, share) => sum + share.quantity, 0);
  for (const share of shares.slice().sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (left > 0 && share.quantity < clean[share.key]) {
      share.quantity += 1;
      left -= 1;
    }
  }

  return {
    children: shares.find((share) => share.key === 'children')!.quantity,
    actives: shares.find((share) => share.key === 'actives')!.quantity,
    seniors: shares.find((share) => share.key === 'seniors')!.quantity,
  };
}

/**
 * Bound a single ordinary crossing before any local safety discount.
 * A carried fraction is strictly below one, including on a reused route.
 */
export function arrivalMargin(passengers: number, pilotRisk = SETTLER_TRIP_RISK_BASE) {
  const count = Math.max(0, Math.floor(passengers));
  const risk = Math.max(0, Math.min(SETTLER_TRIP_RISK_BASE, pilotRisk));
  const low = Math.max(0, count - settlerLosses(count, risk, 0.999999999).deaths);
  const target = minimumEmbarkation();
  return { low, risk, target, safe: low >= COLONY_MIN_SETTLERS, pilotTarget: minimumEmbarkation(risk) };
}

/**
 * Fin de la grâce de colonie (échéance RÉELLE en ms). La grâce dure
 * `COLONY_GRACE_DAYS` jours de JEU : sous l'horloge unifiée (DG §1), la
 * durée réelle est divisée par `timeScale` (game-secondes par seconde
 * réelle ; 1 = production, comportement historique). Le serveur passe
 * `config.TIME_SCALE` ; les appels sans échelle restent en temps réel.
 */
export function colonyGraceUntilMs(colonizedAtMs: number, timeScale = 1): number {
  const scale = Math.max(timeScale, 1e-9);
  return colonizedAtMs + (COLONY_GRACE_DAYS * 24 * 3600 * 1000) / scale;
}

export function isInColonyGrace(colonizedAtMs: number, nowMs: number, timeScale = 1): boolean {
  return nowMs < colonyGraceUntilMs(colonizedAtMs, timeScale);
}

/**
 * Un corps est-il colonisable ? Poison et cendre de supernova sont
 * inconstructibles à jamais (GB §3/§22).
 */
export function canColonizeBody(body: {
  bodyType: string;
  ownerId: string | null;
  climate: string | null;
  annihilated?: boolean;
}): { ok: boolean; reason?: string } {
  if (body.bodyType !== 'planet') return { ok: false, reason: 'not_planet' };
  if (body.ownerId) return { ok: false, reason: 'owned' };
  if (body.annihilated) return { ok: false, reason: 'annihilated' };
  if (body.climate === 'poison') return { ok: false, reason: 'poison_unbuildable' };
  return { ok: true };
}

/** La coque peut-elle porter/utiliser un colonisateur ? (DG §8.6 : Civil M/L.) */
export function canSettleWithHull(ship: {
  category: HullCategory | string;
  size: HullSize | string | null;
}): boolean {
  return ship.category === 'civil' && (ship.size === 'm' || ship.size === 'l');
}

/**
 * Clé de l'item colonisateur (réforme anti-soft-lock 2026-07-24, GB §19.3).
 * Le premier est offert par monde. Transporter cet item depuis le
 * spaceport jusqu'au monde d'arrivée pour permettre la fondation.
 */
export const COLONIZER_ITEM_KEY = 'colonizer';

/** La soute d'une coque contient-elle au moins un colonisateur ? */
export function hullCarriesColonizer(itemCargo: readonly string[] | null | undefined): boolean {
  return Array.isArray(itemCargo) && itemCargo.includes(COLONIZER_ITEM_KEY);
}

/** Stable throughout mining and resale. Empty deposits count by original size.
 * Ties use catalogue order, falling back only when fewer than two exist. */
export function colonizerCost(initial: Readonly<ResourceBundle>): ResourceBundle {
  const local: BasicResource[] = BASIC_RESOURCES.filter((key) => (initial[key] ?? 0) > 0).sort(
    (a, b) => initial[b]! - initial[a]!,
  );
  for (const key of ['ore', 'silicon'] as const) {
    if (!local.includes(key)) local.push(key);
  }
  return { [local[0]!]: 200, [local[1]!]: 100 };
}
