/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
import type { ReactNode } from 'react';
import './signalState.css';

/** The trace says at a glance what the words say: a carrier, or none. */
const traces = {
  wait: 'M0 23h26l5-9 7 18 7-18 6 9h22c9 0 9-15 18-15s9 30 18 30 9-30 18-30 9 15 18 15h24l6-9 7 18 7-18 5 9h46',
  failed: 'M0 23h38l3-3 4 6 3-3h34l2-2 4 4 2-2h62l3-4 4 7 3-3h36l2-2 3 4 2-2h35',
  empty: 'M0 23h240',
} as const;

/**
 * The one receiver of the bridge for what is not there yet: a reading on its
 * way, a call without an answer, or nothing to show. `area` fills a screen,
 * otherwise the receiver sits in the panel that waits.
 */
export function SignalState({
  kind = 'wait',
  area = false,
  silent = false,
  lang,
  children,
  actions,
}: {
  kind?: keyof typeof traces;
  area?: boolean;
  /** The parent already announces its changes. */
  silent?: boolean;
  lang?: 'en' | 'fr';
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="signal-state" data-kind={kind} data-area={area || undefined} lang={lang}>
      <div className="signal-state__set">
        <div className="signal-state__glass">
          <svg viewBox="0 0 240 46" preserveAspectRatio="none" aria-hidden="true">
            <path d={traces[kind]} pathLength={100} />
          </svg>
          <p role={silent ? undefined : kind === 'failed' ? 'alert' : 'status'}>{children}</p>
        </div>
        {actions && <div className="signal-state__keys">{actions}</div>}
      </div>
    </div>
  );
}
