/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** The characters of the player, under the recruitment desk. */
import { Users } from 'lucide-react';
import { characterTerm } from '@atg/shared';
import type { api } from '../api';
import { HelpMark } from '../codex/help';
import { CrewPortrait } from '../components/CrewPortrait';
import { SpecialityLines } from '../components/SpecialityLines';
import { addressOf, characterName, postWords } from '../i18n/buildingPosts';
import { term } from '../i18n/catalogue';
import { formatWatch } from '../i18n/displayUnits';
import { useText } from '../i18n/language';
import { specialityLabels } from '../i18n/specialityLabels';
import { RARITY_COLOR } from './figures';

export type Roster = Awaited<ReturnType<typeof api.npcs>>['npcs'];

export function RosterPanel({ lang, roster, revealed }: {
  lang: 'en' | 'fr'; roster: Roster;
  /** The character whose card is revealed above: its effects are read there. */
  revealed?: string;
}) {
  const t = useText();
  return (
    <section aria-label={t.market.recruitRoster} className="roster-panel ops-panel">
      <header className="ops-section-heading">
        <span className="ops-section-icon"><Users size={18} aria-hidden /></span>
        <strong>{t.market.recruitRoster}</strong>
        <HelpMark topic="specialities" />
      </header>
      {roster.length > 1 && <p className="speciality-rule">{specialityLabels[lang].best}</p>}
      {roster.length === 0 ? (
        <span className="ops-empty-copy">{t.market.recruitRosterEmpty}</span>
      ) : (
        <div className="roster-grid">
          {roster.map((n) => (
            <article key={n.id} className="roster-card">
              <span aria-hidden="true"><CrewPortrait {...n} size={58} /></span>
              <div className="roster-card__copy">
                <strong>{characterName(n.id)} · {characterTerm(lang,n.gender,n.role)}</strong>
                <span>
                  <span style={{ color: RARITY_COLOR[n.rarity] }}>{characterTerm(lang,n.gender,n.rarity)}</span> ·{' '}
                  {characterTerm(lang,n.gender,n.people)}
                </span>
                {n.id !== revealed && <SpecialityLines person={n} />}
                <span>
                  {n.post ? postWords[lang].serves + ' · ' + addressOf(lang, n.post)
                    : n.boundHostType ? `${t.market.recruitBoundHost} ${term(lang,n.boundHostType)}`
                    : t.market.recruitFree}
                  {n.accountBoundUntil
                    ? ` · ${t.market.recruitBoundUntil} ${formatWatch(lang, Date.parse(n.accountBoundUntil), false)}`
                    : ''}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
