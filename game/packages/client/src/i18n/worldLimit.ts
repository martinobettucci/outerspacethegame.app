/** @spec docs/BACKLOG.md#O1-111 | docs/DESIGN_SYSTEM_APP.md §14.197 | docs/MANUAL_PLAN.md §10.175 */
import type { Language } from './terms';

/** Why a building below level 3 has no level-up key. */
export function worldLimitText(lang: Language, level: number, farm: boolean): string {
  return lang === 'fr'
    ? `L’ADN de ce monde limite ce bâtiment au niveau ${level}.${farm ? ' Une ferme de niveau supérieur ferait plus de nourritures.' : ''}`
    : `The DNA of this world limits this building to level ${level}.${farm ? ' A farm of a higher level would make more foods.' : ''}`;
}
