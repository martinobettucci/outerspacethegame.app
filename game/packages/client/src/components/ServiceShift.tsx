/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import { EFFICIENCY_MU } from '@atg/shared';
import { UsersRound } from 'lucide-react';
import { Analog } from './Hardware';

/** Active work and assignments already reserved by jobs awaiting completion
 * draw from the same pool. A falling population must still allow releases. */
export function shiftBudget(current: number, assigned: number, adults: number) {
  const elsewhere = Math.max(0, assigned - current);
  return { elsewhere, limit: Math.max(current, adults - elsewhere), free: adults - assigned };
}

export function ServiceShift({
  current,
  optimal,
  assigned,
  adults,
  value,
  edit,
  commit,
  warning,
}: {
  current: number;
  optimal: number;
  assigned: number;
  adults: number;
  value: number;
  edit: (n: number) => void;
  commit: () => void;
  warning?: string;
}) {
  const { elsewhere, limit, free } = shiftBudget(current, assigned, adults);
  const balance = adults - elsewhere - value;
  const fit = Math.round(optimal * EFFICIENCY_MU);
  const possible = Number.isSafeInteger(value) && value >= 0 && value <= limit;
  return (
    <details className="service-shift" data-warn={!!warning || free < 0}>
      <summary>
        <UsersRound size={15} aria-hidden />
        <span>{warning ? 'Short shift' : 'Service shift'}</span>
        <b>{current} crew</b>
      </summary>
      <div>
        <p className="service-employment">
          <span>Adults · planet</span>
          <strong>{adults}</strong>
          <span>Other shifts</span>
          <strong>{elsewhere}</strong>
          <span>{balance < 0 ? 'Overbooked' : 'Free after change'}</span>
          <strong data-low={balance < 0}>{Math.abs(balance)}</strong>
        </p>
        <label className="ls-field">
          <span>Workforce</span>
          <input
            className="ls-input"
            type="number"
            step={1}
            min={0}
            max={limit}
            value={value}
            aria-invalid={!possible}
            onChange={(e) => edit(Math.max(0, Number(e.target.value)))}
          />
        </label>
        <Analog
          kind="horizontal"
          name="Service workers"
          max={Math.max(1, limit)}
          disabled={limit === 0}
          value={Math.min(limit, value)}
          step={1}
          onValue={edit}
          formatted={value + ' workers'}
        />
        <small>
          {limit < fit
            ? 'Release staff elsewhere to reach the local target.'
            : 'The target follows local population and level.'}
        </small>
        {!possible && <small role="alert">Choose a whole number up to {limit}.</small>}
        <footer>
          <button
            className="ls-button"
            type="button"
            onClick={() => edit(Math.min(fit, limit))}
            disabled={!limit}
          >
            {limit >= fit ? 'Target ' + fit : 'Fit ' + limit + ' / ' + fit}
          </button>
          <button
            className="ls-button"
            type="button"
            disabled={!possible || value === current}
            onClick={commit}
          >
            Apply shift
          </button>
        </footer>
      </div>
    </details>
  );
}
