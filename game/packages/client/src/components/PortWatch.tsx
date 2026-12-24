/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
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
  const localTime = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
        hour12: false,
      }),
    [lang],
  );
  if (!expiry) return null;
  const fr = lang === 'fr';
  return (
    <span lang={lang} className="port-watch" data-expired={expiry.overdue}>
      <span>
        <Indicator on />
        {fr ? 'Contrôle du quai' : legends.portCheck}{' '}
        <b>{expiry.overdue ? (fr ? 'En attente' : legends.pending) : expiry.display}</b>
      </span>
      <time dateTime={at}>{localTime.format(new Date(at))}</time>
    </span>
  );
}

export function PortWatch(props: Watch) {
  const now = useGameClock();
  return <DwellIndicator {...props} now={now} />;
}
