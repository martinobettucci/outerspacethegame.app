/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** What the inside of a mine shows, read from what its owner already sees. */
import { BASIC_RESOURCES, GENERIC_MINE, type ResourceId } from '@atg/shared';
import type { RoomState } from './roomPlan';

export type MineLook = 'ore' | 'dry' | 'hydrogen' | 'oxygen' | 'deuterium' | 'generic';
export type MineState = 'works' | 'refit' | 'repair' | 'closed' | 'unstaffed' | 'paused' | 'dry' | 'full' | 'running';
/** `left` is the share of the known deposit that is still in the rock. */
export interface Seam { resource: ResourceId; kind: 'deposit' | 'trace' | 'none'; left: number }
export interface MineFacts {
  look: MineLook;
  state: MineState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** One seam, or all twelve for a generic mine, in the order of the game. */
  seams: Seam[];
  /** Each product and the share of the free store that it fills. */
  goods: { resource: ResourceId; share: number }[];
}

const wells: readonly ResourceId[] = ['hydrogen', 'oxygen', 'deuterium'];
/** A gas comes through a pipe, never under a pick. */
export const isWell = (resource: ResourceId) => wells.includes(resource);
/** Resources that leave the ground here. An unknown recipe reads as ore. */
export function mined(recipe: string | null | undefined): readonly ResourceId[] {
  if (recipe === GENERIC_MINE.recipe) return BASIC_RESOURCES;
  const one = BASIC_RESOURCES.find((r) => recipe === 'extract:' + r);
  return [one ?? 'ore'];
}
const lookOf = (goods: readonly ResourceId[]): MineLook =>
  goods.length > 1 ? 'generic' : goods[0] === 'ore' ? 'ore' : isWell(goods[0]!) ? (goods[0] as MineLook) : 'dry';

const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** `open` and `crew` come from the shift that every room reads the same way. */
export function mineFacts({ building: b, planet: w, load }: RoomState, open: boolean, crew: number): MineFacts {
  const goods = mined(b.recipe), look = lookOf(goods), limit = b.limiting ?? 'ok';
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: MineState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew && look !== 'generic' ? 'unstaffed'
    : b.runPct === 0 || limit === 'paused' || limit === 'stopped' ? 'paused'
    : limit === 'deposit_dry' && look !== 'generic' ? 'dry' : limit === 'storage_full' ? 'full'
    : look === 'generic' && !((b.effBatchesPerDay ?? 0) > 0) ? 'closed' : 'running';
  const seams = goods.map((resource): Seam => {
    // A generic mine draws on no deposit: its seams stay equal, as its output is.
    const known = look === 'generic' ? undefined : w.deposits?.find((d) => d.resource === resource);
    if (known) return { resource, kind: 'deposit', left: known.initialT > 0 ? part(known.remainingT / known.initialT) : 0 };
    return state === 'dry' ? { resource, kind: 'none', left: 0 } : { resource, kind: 'trace', left: 1 };
  });
  const free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0));
  const { hp, maxHp } = b.condition ?? {};
  return {
    look, state, seams, pace: state === 'running' ? part(load ?? 0) : 0,
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    goods: goods.map((resource) => {
      const made = Math.max(0, w.stock?.[resource]?.amount ?? 0);
      return { resource, share: made ? made / (made + free) : 0 };
    }),
  };
}
