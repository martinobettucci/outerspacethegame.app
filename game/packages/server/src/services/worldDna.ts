/** @spec docs/BACKLOG.md#O2-42 | docs/DAT.md §14.85 | docs/GEAR_CATALOG.md §4.2 */
import {
  planetTechAvailability,
  type PlanetTechAvailability,
} from '@atg/shared';

/**
 * Richesse d'ADN d'un monde bonus (§2.2b) — figée au spawn dans
 * bodies.config.bonus.rhoEff ; 0 pour tout monde standard.
 */
function bonusDnaRho(config: unknown): number {
  const rho = (config as { bonus?: { rhoEff?: number } } | null)?.bonus
    ?.rhoEff;
  return typeof rho === 'number' && rho > 0 ? Math.min(1, rho) : 0;
}

export function drawnTechDna(body: { seed: string; config?: unknown }): PlanetTechAvailability {
  return planetTechAvailability(body.seed, bonusDnaRho(body.config));
}
