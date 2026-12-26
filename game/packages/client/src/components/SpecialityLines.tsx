/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
import { useLanguage } from '../i18n/session';
import { specialityLabels, specialityLines, type SpecialityHolder } from '../i18n/specialityLabels';
import './specialityLines.css';

/** What this person's statistic does: the effect with its figure, then the
 * place where it applies. In office, a statistic without effect says so. */
export function SpecialityLines({ person }: { person: SpecialityHolder }) {
  const lang = useLanguage();
  const lines = specialityLines(lang, person);
  if (!lines.length) {
    return person.boundHostType === 'planet'
      ? <span className="speciality"><small>{specialityLabels[lang].idle}</small></span>
      : null;
  }
  return <span className="speciality">
    {lines.map(({ kind, effect, where }) => <span key={kind}>
      <b>{effect}</b> <small>{where}</small>
    </span>)}
  </span>;
}
