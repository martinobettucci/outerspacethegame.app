/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import type { View } from '../state.tsx';

export type CodexSectionId =
  | 'deposits'
  | 'population'
  | 'efficiency'
  | 'buildings'
  | 'flight'
  | 'cargo'
  | 'exchange'
  | 'registry'
  | 'diplomacy'
  | 'combat'
  | 'gear'
  | 'audio'
  | 'crusader';

/** Resolve the opening topic without loading any article on the bridge. */
export function defaultSectionFor(kind: View['kind']): CodexSectionId {
  switch (kind) {
    case 'planet':
      return 'deposits';
    case 'combat':
      return 'combat';
    case 'registry':
      return 'registry';
    case 'market':
      return 'exchange';
    case 'galaxy':
      return 'cargo';
    case 'comms':
      return 'diplomacy';
    default:
      return 'deposits';
  }
}
