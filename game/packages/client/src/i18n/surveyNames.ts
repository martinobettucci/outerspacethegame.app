/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O1-41 | docs/MVP.md §3 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { term } from './catalogue';
import { type Language } from './terms';

/** Name a technology, building or state of a survey report. The survey sends
 * catalogue keys, with a prefix on vehicle cards that no player should read. */
export const surveyName = (lang: Language, key: string) => term(lang, key.replace(/^unit_/, ''));
