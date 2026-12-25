/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
import { formatWatch } from '../i18n/displayUnits';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { asGame, useTimeBasis } from '../hooks/durations';
import { useGameClock, describeRemaining } from '../hooks/useGameClock';
import { Indicator } from './Hardware';
import { useMemo } from 'react';
import './PortWatch.css';

interface Watch {
  at: string;
  lang: 'en' | 'fr';
}

export function DwellIndicator({ at, lang, now }: { now: number } & Watch) {
  const legends = colonyLabels[usePanelLanguage(lang)];
  const expiry = describeRemaining(at, now);
  const basis = useTimeBasis();
  if (!expiry) return null;
  const fr = lang === 'fr';
  return (
    <span lang={lang} className="port-watch" data-expired={expiry.overdue}>
      <span>
        <Indicator on />
        {fr ? 'Contrôle du quai' : legends.portCheck}{' '}
        <b>{expiry.overdue ? (fr ? 'En attente' : legends.pending) : <>
          {basis && basis > 0 ? asGame(expiry.milliseconds * basis, lang) + ' · ' : ''}
          {fr ? expiry.display.replace(/d /, 'j ') + ' réel' : expiry.display + ' real'}
        </>}</b>
      </span>
      <time dateTime={at}>{formatWatch(lang, Date.parse(at), true, false)}</time>
    </span>
  );
}

export function PortWatch(props: Watch) {
  const now = useGameClock();
  return <DwellIndicator {...props} now={now} />;
}
