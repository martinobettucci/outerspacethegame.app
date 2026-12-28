/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
import type { ShipContact, StarHarvester } from './combatTypes.js';
import type { PlanetIntel } from './intel.js';
import type { Plot } from './orbitals.js';

export const JOURNAL_OPACITY = 0.25;

/** The chart prints whole tonnes and the names of technologies. Dates
 * of exhaustion, technology ceilings and contact addresses stay out. */
export type JournalPlanet = Pick<PlanetIntel,
  'tier' | 'size' | 'climate' | 'isStarter' | 'ownerName' | 'tiles' | 'tilesUsed' | 'populationEstimate' |
  'spaceportOpen' | 'marketPairs' | 'innateOffers' | 'buildings' | 'defenseCount' | 'depositsPresent' |
  'demographicHistory' | 'quality'
> & {
  deposits?: { resource: string; remainingT: number; initialT: number }[];
  techDna?: { available: string[] };
};

/** These are readings, never live objects to pass to an order. Keep the
 * visible site of a gate without revealing its other end. */
export type ProbePicture = Plot & { id: string; name: string | null } & (
  | { kind: 'planet'; intel: JournalPlanet; artificial: boolean; annihilated: boolean }
  | { kind: 'star'; starClass: string | null; fuelType: string | null; fieldPc: number; flaring: boolean;
      harvesters?: StarHarvester[] }
  | { kind: 'black_hole' }
  | ({ kind: 'hull' } & Omit<ShipContact, 'hostile'>)
  | { kind: 'wreck'; category: string; size: string | null }
  | { kind: 'gate'; status: string; restricted: boolean; admitted: boolean;
      tollResource: string | null; tollAmount: number; completesAt: string | null }
  | { kind: 'debris'; amountT: number; dumpers?: string[] }
);

export type ProbeEntry = ProbePicture & {
  firstSeenMs: number;
  lastSeenMs: number;
  /** A different instrument can still see the subject after this probe has left. */
  inSight: boolean;
};

export interface ProbeJournal {
  probeId: string;
  entries: ProbeEntry[];
}

/** A fresh chart can arrive before the corresponding journal response. */
export function journalMarks(entries: readonly ProbeEntry[], live: ReadonlySet<string>) {
  return entries.filter(entry => !entry.inSight && !live.has(entry.id));
}
