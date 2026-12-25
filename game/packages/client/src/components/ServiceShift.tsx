/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.51, 14.81 | docs/MANUAL_PLAN.md §§4–6 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import { useId } from 'react';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { EFFICIENCY_MU, PEOPLE_UNIT } from '@atg/shared';
import { formatPeople, peopleFieldName } from '../i18n/displayUnits';
import { UsersRound } from 'lucide-react';
import { Analog } from './Hardware';
import { useRefusedKey } from './refusal';
import { HelpMark } from '../codex/help';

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
  const lang = usePanelLanguage();
  const noticeId = useId();
  const legends = colonyLabels[lang];
  const { elsewhere, limit, free } = shiftBudget(current, assigned, adults);
  const balance = adults - elsewhere - value;
  const fit = Math.round(optimal * EFFICIENCY_MU);
  const possible = Number.isSafeInteger(value) && value >= 0 && value <= limit;
  const applyKey = useRefusedKey(!possible, value);
  return (
    <details className="service-shift" data-warn={!!warning || free < 0}>
      <summary>
        <UsersRound size={15} aria-hidden />
        <span>{warning ? legends.shortShift : legends.serviceShift}</span>
        <b>
          {formatPeople(lang, current)} {legends.crew}
        </b>
      </summary>
      <div>
        <p className="service-employment">
          <span>{legends.adultsPlanet}</span>
          <strong>{formatPeople(lang, adults)}</strong>
          <span>{legends.otherShifts}</span>
          <strong>{formatPeople(lang, elsewhere)}</strong>
          <span>{balance < 0 ? legends.overbooked : legends.freeAfterChange}</span>
          <strong data-low={balance < 0}>{formatPeople(lang, Math.abs(balance))}</strong>
        </p>
        <label className="ls-field">
          <span>{legends.workforce}</span>
          <span className="people-field">
            <input
              aria-label={peopleFieldName(lang, legends.workforce)}
              className="ls-input"
              type="number"
              step={1}
              min={0}
              max={limit}
              value={value}
              aria-invalid={!possible}
              aria-describedby={!possible ? noticeId : undefined}
              onChange={(e) => edit(Math.max(0, Number(e.target.value)))}
            />
            <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
          </span>
        </label>
        <Analog
          kind="horizontal"
          name={peopleFieldName(lang, lang === 'fr' ? 'Personnel de service' : 'Service workers')}
          max={Math.max(1, limit)}
          disabled={limit === 0}
          value={Math.min(limit, value)}
          step={1}
          onValue={edit}
          formatted={formatPeople(lang, value) + (lang === 'fr' ? ' personnes' : ' workers')}
        />
        <div className="ls-help-row">
          <small>
            {limit < fit ? legends.releaseStaffElsewhereToReach : legends.theTargetFollowsLocalPopulation}
          </small>
          <HelpMark topic="shift" />
        </div>
        {!possible && (
          <small role="alert" id={noticeId} className="shift-limit">
            {legends.chooseAWholeNumberUp} {formatPeople(lang, limit)}.
          </small>
        )}
        <footer>
          <button
            className="ls-button"
            type="button"
            onClick={() => edit(Math.min(fit, limit))}
            disabled={!limit}
          >
            {limit >= fit ? `${legends.target} ` + formatPeople(lang, fit) : `${legends.fit} ` + formatPeople(lang, limit) + ' / ' + formatPeople(lang, fit)}
          </button>
          <button
            ref={applyKey}
            className="ls-button"
            type="button"
            disabled={!possible || value === current}
            onClick={commit}
          >
            {legends.applyShift}
          </button>
        </footer>
      </div>
    </details>
  );
}
