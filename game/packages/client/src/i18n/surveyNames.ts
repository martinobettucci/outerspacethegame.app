/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O1-41 | docs/MVP.md §3 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { technologySubject } from '@atg/shared';
import { term } from './catalogue';
import { type Language } from './terms';

/** Name a technology, building or state of a survey report. The survey sends
 * catalogue keys, with a prefix on vehicle cards and accessories that no player
 * should read. */
export const surveyName = (lang: Language, key: string) => term(lang, technologySubject(key));
