/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Stargates”; docs/GAME_BOOK.md §6; docs/DESIGN_GUIDE.md §9.3–§9.4. */
/**
 * Stargates (GB §6, DG §9.3–9.4) — règles PURES.
 *
 * Le raccourci OPTIONNEL et sûr du réseau : traversée INSTANTANÉE entre
 * deux mondes-endpoints, au prix d'un péage « hard gate » si le gate est
 * public (pas de ressource ⇒ pas de passage, point final). La sortie
 * DISPERSE les arrivées : U(0–15) pc autour du point fixe, par hash
 * seedé (shipId, tick d'arrivée) — déterministe mais imprévisible pour
 * les campeurs (bat le plus large rayon d'engagement ~4,5 pc). Le gate
 * MEURT avec l'un ou l'autre endpoint (canon).
 */
import { UNIVERSE_SIZE_PC } from './constants.js';
import { SeededStream } from './rng.js';
import type { ResourceId } from './resources.js';

/** Coût de construction d'un gate (DG §9.3) [TUNE]. */
export const STARGATE_COST: Partial<Record<ResourceId | 'crystal_any', number>> = {
  fuel_cells: 250,
  steel_h: 400,
  crystal_any: 100,
};
/** Moitié du coût — partage 50/50 entre propriétaires DIFFÉRENTS
 * (canon : « both consent ») : chacun paie SA moitié sur SON monde. */
export const STARGATE_SPLIT_COST: Partial<Record<ResourceId | 'crystal_any', number>> = {
  fuel_cells: 125,
  steel_h: 200,
  crystal_any: 50,
};
/** TTL d'une proposition de gate (heures RÉELLES) [TUNE-v1]. */
export const STARGATE_PROPOSAL_TTL_HOURS = 48;

/** Durée du chantier (heures de jeu) [TUNE-v1 — non chiffrée par le
 * guide ; le yard limite la CONCURRENCE (1/niveau), pas la durée]. */
export const STARGATE_BUILD_HOURS = 48;
/** Both ends take the clock of the yard that makes the gate. */
export const gateBuildHours = (industrialDuration: number, yardRate: number) =>
  STARGATE_BUILD_HOURS * industrialDuration / yardRate;
/** Dispersion maximale de sortie (pc) [TUNE — canon U(0–15)]. */
export const STARGATE_EXIT_SCATTER_MAX_PC = 15;

/**
 * Décalage de sortie d'une traversée — hash seedé (shipId, tick
 * d'arrivée) : DÉTERMINISTE (rejouable, pas de RNG vivant — DG §9.3),
 * imprévisible sans connaître le tick exact.
 */
export function stargateExitOffset(shipId: string, arrivalTick: number): { dx: number; dy: number } {
  const stream = new SeededStream(`${shipId}:${arrivalTick}`, 'gate-exit');
  const r = stream.uniform(0, STARGATE_EXIT_SCATTER_MAX_PC);
  const theta = stream.uniform(0, 2 * Math.PI);
  return { dx: r * Math.cos(theta), dy: r * Math.sin(theta) };
}

/** Reflect at the endpoint without changing the sampled scatter distance. */
export function gateExitPoint(destination: { x: number; y: number }, offset: { dx: number; dy: number }) {
  const within = (coordinate: number, displacement: number) => {
    const candidate = coordinate + displacement;
    return candidate < 0 || candidate >= UNIVERSE_SIZE_PC ? coordinate - displacement : candidate;
  };
  return { x: within(destination.x, offset.dx), y: within(destination.y, offset.dy) };
}
