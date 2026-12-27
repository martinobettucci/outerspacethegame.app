/** @spec docs/BACKLOG.md#O5-26 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.153 | docs/MANUAL_PLAN.md §10.132 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.51, 14.81 | docs/MANUAL_PLAN.md §§4–6 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import { useId } from 'react';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { EFFICIENCY_MU, PEOPLE_UNIT, SERVICE_EFFECTS, isService } from '@atg/shared';
import { formatPeople, peopleFieldName } from '../i18n/displayUnits';
import { UsersRound } from 'lucide-react';
import { Analog } from './Hardware';
import { useRefusedKey } from './refusal';
import { HelpMark } from '../codex/help';

/** How a building without a recipe answers to hands above the recommended staff. */
export function serviceRule(key: string): 'capped' | 'curve' | 'free' {
  const effect = isService(key) ? SERVICE_EFFECTS[key] : null;
  return effect === 'clock' ? 'curve' : effect === 'none' ? 'free' : 'capped';
}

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
  rule = 'capped',
  pooled = false,
}: {
  current: number;
  optimal: number;
  assigned: number;
  adults: number;
  value: number;
  edit: (n: number) => void;
  commit: () => void;
  warning?: string;
  /** What hands above the recommended staff do: nothing on a service, a slower
   * work on a military line; `free` when the staff changes nothing at all. */
  rule?: 'capped' | 'curve' | 'free';
  /** Some of the crew sleep, or another building shares the service: the idle
   * hands of this one cannot be counted from its own setting. */
  pooled?: boolean;
}) {
  const lang = usePanelLanguage();
  const noticeId = useId();
  const legends = colonyLabels[lang];
  const { elsewhere, limit, free } = shiftBudget(current, assigned, adults);
  const balance = adults - elsewhere - value;
  // A service is full from the whole hands of the recommended crew, as the server counts them.
  const fit = rule === 'capped' ? Math.floor(optimal * EFFICIENCY_MU + 1e-9) : Math.round(optimal * EFFICIENCY_MU);
  const nothing = rule === 'free';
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
        <p className="service-rule">
          {nothing ? legends.crewNothing : rule === 'curve' ? legends.lineBest(formatPeople(lang, fit))
            : legends.fullFrom(formatPeople(lang, fit))}
          {nothing && value > 0 && ' ' + legends.allIdle(formatPeople(lang, value))}
          {rule === 'capped' && !pooled && value > fit && <strong> {legends.someIdle(formatPeople(lang, value - fit))}</strong>}
        </p>
        <div className="ls-help-row">
          <small>
            {nothing ? '' : limit < fit ? legends.releaseStaffElsewhereToReach : legends.theTargetFollowsLocalPopulation}
          </small>
          <HelpMark topic="shift" />
        </div>
        {!possible && (
          <small role="alert" id={noticeId} className="shift-limit">
            {legends.chooseAWholeNumberUp} {formatPeople(lang, limit)}.
          </small>
        )}
        <footer>
          {!nothing && <button
            className="ls-button"
            type="button"
            onClick={() => edit(Math.min(fit, limit))}
            disabled={!limit}
          >
            {limit >= fit ? `${legends.target} ` + formatPeople(lang, fit) : `${legends.fit} ` + formatPeople(lang, limit) + ' / ' + formatPeople(lang, fit)}
          </button>}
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
