/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/DESIGN_GUIDE.md §6 */
/**
 * What was paid for a building and what its demolition gives back. The review
 * shown to the owner and the credit of the demolition both read it here.
 */
import {
  BUILDINGS, DEMOLISH_REFUND_RATIO, resolveCost, type BuildingKey, type Climate, type CostBundle,
  type ResourceBundle, type ResourceId,
} from '@atg/shared';

export interface DemolitionAccount {
  /** Really paid: placement and every level, or every instalment taken. */
  paid: ResourceBundle;
  /** Credited to the store when the demolition is ordered. */
  returns: ResourceBundle;
}

/**
 * Investissement RÉELLEMENT payé par le propriétaire, lu depuis
 * buildings.config.investedPaid (PATCH 10-4). Absent (bâtiments d'avant le
 * patch) → panier vide ; les ruines héritées et le kit de colonisation
 * enregistrent `{}`.
 */
export function readInvestedPaid(config: unknown): CostBundle {
  const paid = (config as { investedPaid?: CostBundle } | null)?.investedPaid;
  return paid && typeof paid === 'object' ? (paid as CostBundle) : {};
}

/** Coût total investi dans une instance (placement + montées de niveau). */
function investedCost(key: BuildingKey, level: number): CostBundle {
  const def = BUILDINGS[key];
  const out: Record<string, number> = { ...(def.placementCost as Record<string, number>) };
  for (let l = 2; l <= level; l++) {
    for (const [resource, tons] of Object.entries(def.levelUpCost[l - 2]!)) {
      out[resource] = (out[resource] ?? 0) + (tons as number);
    }
  }
  return out as CostBundle;
}

/** Tonnes of a bundle that a share of it makes, never above a hundredth. */
function share(bundle: ResourceBundle, ratio: number): ResourceBundle {
  const out: ResourceBundle = {};
  for (const [resource, amount] of Object.entries(bundle)) {
    const tons = Math.floor((amount ?? 0) * ratio * 100) / 100;
    if (tons > 0) out[resource as ResourceId] = tons;
  }
  return out;
}

export function demolitionAccount(
  climate: Climate, key: BuildingKey, level: number, config: unknown,
): DemolitionAccount {
  // A building older than the record of payments is taken at its catalogue
  // price; an inherited ruin records an empty payment and gives nothing.
  const bundle = (config as { investedPaid?: CostBundle } | null)?.investedPaid
    ? readInvestedPaid(config)
    : investedCost(key, level);
  const paid = resolveCost(bundle, climate) as ResourceBundle;
  return {
    // Instalments add up in floating point: the display rounds, it does not cut.
    paid: Object.fromEntries(Object.entries(paid)
      .flatMap(([resource, tons]) => (tons! > 0 ? [[resource, Math.round(tons! * 100) / 100]] : []))),
    returns: share(paid, DEMOLISH_REFUND_RATIO),
  };
}
