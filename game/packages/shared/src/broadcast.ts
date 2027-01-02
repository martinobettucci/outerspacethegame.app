/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import type { Look } from './characters.js';
import { PEOPLES, type People, type NpcRole } from './types.js';
import type { ResourceId } from './resources.js';

/** One authenticated view. All IDs here identify stories only. */
interface Edition {
  id: string;
  at: number;
}
interface PublicRoute {
  origin: string;
  end: string;
  controller: string;
}
export type GatePrice = { resource: ResourceId; amount: number };
export type Bulletin = Edition &
  (
    /** `peoples`: those of the settlers who landed, largest first. Absent on an older report. */
    | { kind: 'settled'; world: string; founder: string; peoples?: People[] }
    | ({ kind: 'governor'; world: string; role: NpcRole; people: People } & Look)
    | { kind: 'charter'; name: string; tag: string }
    | (PublicRoute &
        (
          | { kind: 'gate_planned'; due: number }
          | { kind: 'gate_online' }
          | { kind: 'toll'; change: 'new' | 'adjusted' | 'restored'; price: GatePrice }
          | { kind: 'toll'; change: 'waived'; price: null }
        ))
  );
export interface Broadcast {
  asOf: number;
  timeScale: number;
  items: Bulletin[];
}
export const RELAY_CAPACITY = 32;
/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DAT.md §14.109 */
/** The peoples that have someone, largest first. Equal groups keep the order
 * of PEOPLES. The counts stay with the caller. */
export function peoplesByNumber(counts: Partial<Record<People, number>>): People[] {
  return PEOPLES.filter((people) => (counts[people] ?? 0) > 0).sort((a, b) => counts[b]! - counts[a]!);
}
