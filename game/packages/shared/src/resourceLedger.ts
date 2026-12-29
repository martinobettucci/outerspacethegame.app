/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** What makes and what uses a resource, as the simulation counted it. */
import type { ResourceId } from './resources.js';
import type { People } from './types.js';

export type FlowSource =
  | { kind: 'building'; id: string }
  | { kind: 'people'; people: People }
  | { kind: 'training' }
  /** Ships of the owner above the world: their fuel, then their crews. */
  | { kind: 'hoverFuel' }
  | { kind: 'hoverCrew'; people: People }
  /** Hulls in port, those of the owner and those of visitors. */
  | { kind: 'repair' }
  | { kind: 'repairVisitor' }
  /** An order aboard a Crusader, paid as it advances (DAT §14.164). */
  | { kind: 'order'; id: string }
  /** @spec docs/BACKLOG.md#O5-28. A building under works, by its id. */
  | { kind: 'works'; id: string };

/** One part of a net rate. The amount is never negative: `made` says its side,
 * which a building that is stopped keeps while it moves nothing. */
export interface ResourceFlow { resource: ResourceId; made: boolean; tPerDay: number; source: FlowSource }

/** Goods taken in one payment each day. They are not part of the rate. */
export interface DailyTake { by: 'workshop' | 'garrison'; tonnes: number; units?: number }

export interface LedgerLine { source: FlowSource; tPerDay: number }
/** What the fire of the garrison took over the last game day. It is a sum of
 * shots already fired, never a rate. */
export interface GarrisonFire { tonnes: number; shots: number }
export interface ResourceLedgerEntry {
  made: LedgerLine[]; used: LedgerLine[]; daily: DailyTake[]; fired?: GarrisonFire;
  /** Tonnes that the recycling of the Forged brings back today, at the daily
   * count. They are not part of the rate (DAT §14.191). */
  returned?: number;
}
export type ResourceLedger = Partial<Record<ResourceId, ResourceLedgerEntry>>;

const keyOf = (s: FlowSource) =>
  s.kind + ('id' in s ? `:${s.id}` : '') + ('people' in s ? `:${s.people}` : '');

/** One line for each source of a resource and each side: two hulls of the same
 * kind, or two draws of the same people, read as one. */
export function gatherFlows(flows: readonly ResourceFlow[]): ResourceLedger {
  const ledger: ResourceLedger = {};
  const seen = new Map<string, LedgerLine>();
  for (const { resource, made, tPerDay, source } of flows) {
    const entry = (ledger[resource] ??= { made: [], used: [], daily: [] });
    const side = made ? 'made' : 'used';
    const key = `${resource} ${side} ${keyOf(source)}`;
    const line = seen.get(key);
    if (line) { line.tPerDay += tPerDay; continue; }
    const fresh = { source, tPerDay };
    seen.set(key, fresh);
    entry[side].push(fresh);
  }
  return ledger;
}
