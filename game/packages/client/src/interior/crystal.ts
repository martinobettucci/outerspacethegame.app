/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** What the inside of a crystal extractor shows, read from what its owner already sees. */
import { CLIMATE_CRYSTAL, CRYSTAL_RESOURCES, type ResourceId } from '@atg/shared';
import type { RoomState } from './roomPlan';

export type CrystalState = 'works' | 'refit' | 'repair' | 'closed' | 'unstaffed' | 'paused' | 'dry' | 'full' | 'running';
export interface CrystalFacts {
  /** The one crystal of this deposit. */
  resource: ResourceId;
  state: CrystalState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** Share of the known deposit that is still in the ground, from 0 to 1. */
  left: number;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** Share of the free store that this crystal fills. */
  share: number;
  /** The light of the hour and what falls from the sky. */
  outside: NonNullable<RoomState['outside']>;
}

const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** The recipe names the crystal. Without one it is that of the world, the only one that the server accepts there. */
export const crystalDrawn = (recipe: string | null | undefined, climate: RoomState['planet']['climate']): ResourceId =>
  CRYSTAL_RESOURCES.find((r) => recipe === 'extract:' + r) ?? (climate && CLIMATE_CRYSTAL[climate]) ?? 'crystal_temperate';

/** `open` and `crew` come from the shift that every room reads the same way. */
export function crystalFacts({ building: b, planet: w, load, outside }: RoomState, open: boolean, crew: number): CrystalFacts {
  const resource = crystalDrawn(b.recipe, w.climate), limit = b.limiting ?? 'ok';
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: CrystalState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew ? 'unstaffed' : b.runPct === 0 || limit === 'paused' || limit === 'stopped' ? 'paused'
    : limit === 'deposit_dry' ? 'dry' : limit === 'storage_full' ? 'full' : 'running';
  const bed = w.deposits?.find((d) => d.resource === resource), made = Math.max(0, w.stock?.[resource]?.amount ?? 0);
  const free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0)), { hp, maxHp } = b.condition ?? {};
  return {
    resource, state, left: bed && bed.initialT > 0 ? part(bed.remainingT / bed.initialT) : 0,
    pace: open && crew ? part(load ?? 0) : 0, share: made ? made / (made + free) : 0,
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    outside: outside ?? { daylight: 1, fall: null },
  };
}
