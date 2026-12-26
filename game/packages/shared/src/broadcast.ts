/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import type { Look } from './characters.js';
import type { People, NpcRole } from './types.js';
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
    | { kind: 'settled'; world: string; founder: string }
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
