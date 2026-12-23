/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { createPortal } from 'react-dom';
import { ConsentKey } from '../engineering/Gauges';
import { Instrument } from '../engineering/OrbitalInstruments';
import { AlertTriangle } from 'lucide-react';
import type { Pyramid } from '@atg/shared';
import { useDialogFocus } from './useDialogFocus';

export function LastDeparture({
  name,
  crew,
  valid,
  busy,
  cancel,
  confirm,
}: {
  name: string;
  crew: Pyramid;
  valid: boolean;
  busy: boolean;
  cancel: () => void;
  confirm: () => void;
}) {
  const ref = useDialogFocus(() => {
    if (!busy) cancel();
  });
  return createPortal(
    <div className="project-volume">
      <div
        className="project-ledger departure-modal"
        ref={ref}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label="Review abandonment"
        aria-describedby="last-departure"
      >
        <header>
          <AlertTriangle size={32} aria-hidden />
          <div>
            <small>Cabin / Last sailing</small>
            <h2>Leave {name} unclaimed?</h2>
          </div>
        </header>
        <Instrument kind="evacuation" crew={crew} />
        <div className="project-terms" id="last-departure">
          <b>
            {crew.children} children · {crew.actives} working adults · {crew.seniors} seniors
          </b>
          <span>
            Everyone will board. With no whole resident left, you lose the colony and its governors die.
          </span>
          <span>The buildings, research and supplies remain. Another expedition can claim them.</span>
          {!valid && (
            <span role="alert">The passenger list changed. Check the new census before departure.</span>
          )}
        </div>
        <footer>
          <button className="project-btn" type="button" disabled={busy} onClick={cancel}>
            Keep the colony
          </button>
          <button
            className="project-btn project-confirm"
            type="button"
            disabled={busy || !valid}
            onClick={confirm}
          >
            <ConsentKey armed={valid} pressed={busy} />
            {busy ? 'Boarding…' : 'Abandon and embark'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
