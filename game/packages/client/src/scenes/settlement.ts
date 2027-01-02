/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§2.2b, 3.2-v2 k | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 | docs/MANUAL_PLAN.md §10.81 */
import type { PlanetIntel } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';

/** The dome in the pointer and focus calls of a surface: it is no parcel. */
export const DOME = -2;

/** What a picture of the surface needs. The owner's full reading holds it all;
 * a survey of a free world fills it with what it knows. */
export type SurfaceWorld = Pick<
  PlanetDetail,
  | 'id' | 'name' | 'tiles' | 'climate' | 'buildings' | 'population' | 'popCap' | 'colonizedAt'
  | 'planetEfficiency' | 'workforceAssigned' | 'workforceAssignable'
> &
  Partial<
    Pick<PlanetDetail, 'power' | 'civil' | 'orbital' | 'orders' | 'serverNowMs' | 'shift' | 'hibernation' | 'repairBlocked' | 'groundUnits' | 'machining' | 'peoples' | 'land'>
  > & {
    /** Designs learned from a plan, that only artificial plots can carry. */
    tech?: Pick<PlanetDetail['tech'], 'foreign'>;
    /** Read from a survey: nobody owns this world any more. */
    ruins?: boolean;
  };

/** How the settlement dome of a world stands. Null: nobody ever lived there. */
export type SettlementLook = 'living' | 'derelict' | null;

type Reading = Pick<PlanetDetail, 'population' | 'colonizedAt' | 'tiles'> & {
  buildings: readonly Pick<PlanetBuilding, 'condition'>[];
  ruins?: boolean;
};

/** Read from what the viewer of a surface already receives, never guessed.
 * People at home always mean a clean dome, even among older ruins. */
export function settlementLook(world: Reading): SettlementLook {
  if (!(world.tiles > 0)) return null;
  if (world.population > 0) return 'living';
  return world.ruins || world.colonizedAt != null || world.buildings.some((b) => b.condition?.abandoned)
    ? 'derelict'
    : null;
}

/** The survey level that lists buildings also tells who died on a world or left
 * it. On a free world either trace means ruins. A wild world has none. */
export function hasRuins(survey: PlanetIntel) {
  if (survey.ownerId || !(survey.tiles! > 0)) return false;
  const past = survey.demographicHistory;
  const gone = past ? [past.deaths, past.exodus].flatMap((ages) => Object.values(ages)) : [];
  return (survey.buildings?.length ?? 0) > 0 || gone.some((people) => people > 0);
}
