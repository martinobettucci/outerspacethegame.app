/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Deterministic sim core”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
import { formatWatch } from '../i18n/displayUnits';
import { pauseWords } from '../i18n/devClock';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { useMemo } from 'react';
import { asGame, useTimeBasis } from '../hooks/durations';
import { describeRemaining, readDeadline, useCalendarClock } from '../hooks/useGameClock.ts';
import { clockReceipts, wallNow } from '../hooks/devClock';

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
  const now = useCalendarClock();
  const target = useMemo(() => new Date(completesAt), [completesAt]);
  const protection = clockReceipts()?.protections.get(label);
  const human = protection?.at === target.getTime() ? protection.wall : undefined;
  const wait = human == null ? null : describeRemaining(human, wallNow());
  const { countdown, due, real } = wait
    ? { countdown: wait, due: human, real: wait }
    : readDeadline(target, now);
  const validTarget = Number.isFinite(target.getTime());
  const deadline = due == null ? legends.timeLinkLost : formatWatch(lang, due, false, false);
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
    : !real ? pauseWords[lang]
    : (lang === 'fr' ? real.display.replace(/d /, 'j ') : real.display) + ' ' + realLabel;
  // On a world where both clocks run at the same pace, one of them is enough.
  const twin = !!real && basis === 1;
  const game = !wait && state === 'active' && basis && basis > 0 && countdown && !twin
    ? asGame(countdown.milliseconds * basis, lang) : '';
  const accessibleState = [game, display].filter(Boolean).join(' · ');

  return (
    <span
      className={classes}
      data-tone={tone}
      data-state={state}
      role="timer"
      aria-live="off"
      aria-label={`${label}: ${accessibleState}${validTarget && due == null ? '' : legends.due + ' ' + deadline}.`}
    >
      <span className="ls-operation-timer__signal" aria-hidden="true" />
      <span className="ls-operation-timer__copy">
        <span className="ls-operation-timer__label">{label}</span>
        <strong className="ls-operation-timer__value">
          {game && <span className="ls-operation-timer__game">{game}</span>}
          <span>{display}</span>
        </strong>
      </span>
      {due != null && (
        <time
          className="ls-operation-timer__deadline"
          dateTime={(due === target.getTime() ? target : new Date(due)).toISOString()}
          title={formatWatch(lang, due, true)}
        >
          {legends.duePlate} {deadline}
        </time>
      )}
    </span>
  );
}
