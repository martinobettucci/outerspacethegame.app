/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/MANUAL_PLAN.md §10.81 */
/** @spec docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
import type { View } from '../state.tsx';

export type CodexSectionId =
  | 'deposits'
  | 'population'
  | 'efficiency'
  | 'buildings'
  | 'flight'
  | 'discovery'
  | 'governance'
  | 'cargo'
  | 'exchange'
  | 'bourse'
  | 'registry'
  | 'diplomacy'
  | 'combat'
  | 'gear'
  | 'audio'
  | 'crusader';

/** Resolve the opening topic without loading any article on the bridge. */
export function defaultSectionFor(kind: View['kind']): CodexSectionId {
  switch (kind) {
    case 'ruins':
      return 'population';
    case 'planet':
      return 'deposits';
    case 'combat':
      return 'combat';
    case 'registry':
      return 'registry';
    case 'market':
      return 'exchange';
    case 'bourse':
      return 'bourse';
    case 'galaxy':
      return 'cargo';
    case 'comms':
      return 'diplomacy';
    default:
      return 'deposits';
  }
}
