/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Deterministic sim core”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { useMemo } from 'react';
import { asGame, useTimeBasis } from '../hooks/durations';
import { describeRemaining, useGameClock } from '../hooks/useGameClock.ts';

function deadlineFormat(locale: string) {
  return new Intl.DateTimeFormat(locale, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  });
}
const dates = { en: deadlineFormat('en-US'), fr: deadlineFormat('fr-FR') };

export function OperationTimer({
  completesAt,
  label,
  tone = 'warning',
  compact = false,
  className,
}: {
  completesAt: string;
  label: string;
  tone?: 'warning' | 'danger' | 'violet';
  compact?: boolean;
  className?: string;
}) {
  const lang = usePanelLanguage();
  const legends = bridgeLabels[lang];
  const basis = useTimeBasis();
  const now = useGameClock();
  const target = useMemo(() => new Date(completesAt), [completesAt]);
  const countdown = describeRemaining(target, now);
  const validTarget = Number.isFinite(target.getTime());
  const deadline = validTarget
    ? dates[lang].format(target)
    : legends.timeLinkLost;
  const state = !countdown
    ? 'unavailable'
    : countdown.overdue
      ? 'finalizing'
      : 'active';
  const classes = [
    'ls-operation-timer',
    compact ? 'ls-operation-timer--compact' : '',
    className ?? '',
  ].filter(Boolean).join(' ');
  const realLabel = lang === 'fr' ? 'réel' : 'real';
  const display = !countdown ? legends.timeLinkLost : countdown.overdue
    ? (lang === 'fr' ? 'FINALISATION' : 'FINALIZING')
    : (lang === 'fr' ? countdown.display.replace(/d /, 'j ') : countdown.display) + ' ' + realLabel;
  const game = state === 'active' && basis && basis > 0 && countdown
    ? asGame(countdown.milliseconds * basis, lang) : '';
  const accessibleState = [game, display].filter(Boolean).join(' · ');

  return (
    <span
      className={classes}
      data-tone={tone}
      data-state={state}
      role="timer"
      aria-live="off"
      aria-label={`${label}: ${accessibleState}${legends.due} ${deadline}.`}
    >
      <span className="ls-operation-timer__signal" aria-hidden="true" />
      <span className="ls-operation-timer__copy">
        <span className="ls-operation-timer__label">{label}</span>
        <strong className="ls-operation-timer__value">
          {game && <span className="ls-operation-timer__game">{game}</span>}
          <span>{display}</span>
        </strong>
      </span>
      {validTarget && (
        <time
          className="ls-operation-timer__deadline"
          dateTime={target.toISOString()}
          title={target.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')}
        >
          {legends.duePlate} {deadline}
        </time>
      )}
    </span>
  );
}
