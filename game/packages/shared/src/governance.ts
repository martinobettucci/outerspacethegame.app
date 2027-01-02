/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Governance v1”; docs/GAME_BOOK.md §11/§21; docs/DESIGN_GUIDE.md §4.1. */
/** @spec docs/BACKLOG.md#O5-22 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/BALANCE_LOG.md Round 41 */
/**
 * Gouvernance v1 (GB §11/§21, DG §4.1) — règles PURES.
 *
 * Canon : les petits mondes tournent SANS gouverneur ; les moyens en
 * exigent 1, sinon ils tournent aux trois quarts ; les grands 3, sinon ils
 * tournent à demi-efficacité.
 * Un gouverneur est un PNJ (grade gouverneur = rareté ≥ rare, chunk R),
 * l'installation est PERMANENTE, le masque effectif = INTERSECTION des
 * archétypes gouvernants, et la préview du masque résultant est une
 * partie OBLIGATOIRE de la mécanique (le choix est irréversible).
 *
 * G (DG §4.1) : pleinement gouverné = 1.0 ; sous l'exigence = 0.75 sur un
 * monde moyen, 0.5 sur un grand ; +2 % par tier de rareté du gouverneur INSTALLÉ le plus faible [TUNE].
 *
 * Vaisseau personnel parqué (GB §21 « adds governance capability when
 * parked ») [TUNE-v1 interp] : à quai sur SON monde, il compte comme UN
 * gouverneur temporaire (masque = archétype du compte — déjà en place —
 * ET satisfaction de l'exigence) ; il ne porte AUCUN bonus de rareté et
 * ne dilue pas celui des installés.
 */
import { isGovernorGrade, RARITY_TIER_INDEX } from './pods.js';
import type { PlanetSize, Rarity } from './types.js';

/** Gouverneurs REQUIS par taille (canon GB §11). */
export const GOVERNORS_REQUIRED: Record<PlanetSize, number> = {
  s: 0,
  m: 1,
  l: 3,
};

/** Capacité d'INSTALLATION par taille (= l'exigence — canon : les petits
 * tournent sans gouverneur, un moyen en a UN, un grand TROIS). */
export const GOVERNORS_MAX: Record<PlanetSize, number> = { s: 0, m: 1, l: 3 };

/** Multiplicateur sous l'exigence, par taille. Un petit monde n'exige personne
 * et n'y tombe jamais. */
export const GOVERNANCE_UNDERSTAFFED_G: Record<PlanetSize, number> = {
  s: 1,
  m: 0.75,
  l: 0.5,
};

/** Bonus par tier de rareté du gouverneur installé le plus faible. [TUNE] */
export const GOVERNANCE_RARITY_BONUS_PER_TIER = 0.02;

export interface GovernanceInput {
  size: PlanetSize;
  /** Tiers de rareté (0 = common … 4 = legendary) des PNJ INSTALLÉS. */
  installedTiers: readonly number[];
  /** Vaisseau personnel du propriétaire À QUAI sur ce monde. */
  personalShipParked: boolean;
}

export interface GovernanceResult {
  g: number;
  required: number;
  /** Installés + (1 si vaisseau personnel parqué). */
  governedCount: number;
  fullyGoverned: boolean;
}

/** Multiplicateur de gouvernance G (quantifié 1e-6). */
export function governanceMultiplier(input: GovernanceInput): GovernanceResult {
  const required = GOVERNORS_REQUIRED[input.size];
  const governedCount =
    input.installedTiers.length + (input.personalShipParked ? 1 : 0);
  const fullyGoverned = governedCount >= required;
  let g = fullyGoverned ? 1 : GOVERNANCE_UNDERSTAFFED_G[input.size];
  // Le bonus récompense un ENSEMBLE installé de qualité — il n'existe que
  // pleinement gouverné, sur les mondes qui exigent une gouvernance, et
  // seulement via les PNJ (le vaisseau parqué n'apporte ni ne dilue).
  if (fullyGoverned && required > 0 && input.installedTiers.length > 0) {
    g += GOVERNANCE_RARITY_BONUS_PER_TIER * Math.min(...input.installedTiers);
  }
  return {
    g: Math.round(g * 1e6) / 1e6,
    required,
    governedCount,
    fullyGoverned,
  };
}

/** The crew of a founding ship who govern the new world for good: Rare or
 * better, by descending grade and then ascending identity, as far as the seats
 * go. The server appoints this list and the departure review shows it.
 * @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/FLIGHT.md §7 */
export function foundingGovernors<T extends { id: string; rarity: Rarity }>(
  crew: readonly T[],
  size: PlanetSize,
  seated = 0,
): T[] {
  return crew
    .filter((person) => isGovernorGrade(person.rarity))
    .sort((a, b) => RARITY_TIER_INDEX[b.rarity] - RARITY_TIER_INDEX[a.rarity] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, Math.max(0, GOVERNORS_MAX[size] - seated));
}
