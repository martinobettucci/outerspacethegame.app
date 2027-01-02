/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DESIGN_SYSTEM_APP.md §14.134 | docs/MANUAL_PLAN.md §10.117 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** The peoples of a world beside its map: one short line each, all alike. */
import { PEOPLES, type People } from '@atg/shared';
import { formatPeople } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { useLanguage } from '../i18n/session';
import { PEOPLE_ICONS } from './peopleIcons';
import './colonyPeoples.css';

export function PeopleMix({ counts }: { counts: Record<People, number> }) {
  const lang = useLanguage(), words = peopleLabels[lang];
  return (
    <ul className="people-mix" aria-label={words.mix}>
      {PEOPLES.filter((who) => counts[who] > 0).map((who) => {
        const Icon = PEOPLE_ICONS[who];
        return <li key={who}><Icon size={14} aria-hidden /> {words.names[who]} <strong>{formatPeople(lang, counts[who])}</strong></li>;
      })}
    </ul>
  );
}
