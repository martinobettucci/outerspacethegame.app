/** @spec docs/BACKLOG.md#O1-120 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.215 | docs/MANUAL_PLAN.md §10.193 */
import { Landmark } from 'lucide-react';
import type { PlanetDetail } from '../api';
import { HelpMark } from '../codex/help';
import { useText } from '../i18n/language';
import { meetingWords } from '../i18n/meetings';
import { localeFor } from '../i18n/catalogue';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';

/** The head of the Governance block: what the world asks and how it is met.
 * A small world has no seat, so it shows neither a count nor a factor. */
export function GovernanceStanding({ governance }: { governance: PlanetDetail['governance'] }) {
  const t = useText();
  const lang = useLanguage();
  const seatless = !governance.max;
  return (
    <>
      <span className="hw-block__title">
        <Landmark size={14} aria-hidden />
        {t.planet.governanceTitle}
        <HelpMark topic="governors" />
        {!seatless && <span
          data-testid="governance-g"
          className="insp-reading"
          data-tone={governance.fullyGoverned ? 'good' : 'bad'}
        >
          {governance.governors.length}/{governance.required}{' '}
          {t.planet.governanceSeats} · G ×{routeValue(governance.g, lang)}
        </span>}
      </span>
      {seatless && <span className="insp-note">{t.planet.governanceNotNeeded}</span>}
      {governance.meetingAway && (
        <span className="insp-note" data-tone="warm">{meetingWords[lang].absence}</span>
      )}
      {governance.personalShipParked && (seatless
        ? <span className="insp-note">{t.planet.governanceShipVoice}</span>
        : <span className="insp-note" data-tone="warm">
          {governance.governors.length < governance.required
            ? t.planet.governanceShipActing : t.planet.governanceShipParked}
        </span>
      )}
      {!governance.fullyGoverned && (
        <span className="insp-note" data-tone="bad">
          {t.planet.governanceUnderstaffed(new Intl.NumberFormat(localeFor(lang), { style: 'percent' }).format(governance.g))}
        </span>
      )}
    </>
  );
}
