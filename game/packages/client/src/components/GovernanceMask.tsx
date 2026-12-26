/** @spec docs/BACKLOG.md#O4-20 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.108 | docs/MANUAL_PLAN.md §10.92 */
import type { TechNodeKey } from '@atg/shared';
import { term } from '../i18n/catalogue';
import { colonyLabels } from '../i18n/colonyLabels';
import { textFor } from '../i18n/language';
import { useLanguage } from '../i18n/session';

/** What the world would still know under a previewed governor, and what it would
 * lose. A loss of nothing is not written: there is nothing to weigh. */
export function GovernanceMask({ allowed, lost }: { allowed: number; lost: readonly (TechNodeKey | string)[] }) {
  const lang = useLanguage();
  const t = textFor(lang);
  return <>
    <span className="insp-line">
      {colonyLabels[lang].mask} {allowed}
      {lost.length > 0 && <>
        {' · '}
        <span className="insp-note" data-tone="bad">
          −{lost.length} {lost.length === 1 ? t.planet.governanceLostOne : t.planet.governanceLost}
        </span>
      </>}
    </span>
    {lost.length > 0 && (
      <span className="insp-note" data-tone="bad">
        {lost.map((key) => term(lang, key)).join(', ')}
      </span>
    )}
  </>;
}
