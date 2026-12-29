/** @spec docs/BACKLOG.md#O5-43 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM.md §6.9 bis | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
import { useId, type CSSProperties, type ReactNode } from 'react';
import { PEOPLE_UNIT } from '@atg/shared';
import { colonyLabels } from '../i18n/colonyLabels';
import { crewSliderWords } from '../i18n/crewSlider';
import { formatPeople, peopleFieldName } from '../i18n/displayUnits';
import { textFor } from '../i18n/language';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { Analog } from './Hardware';

/** Active work and assignments already reserved by jobs awaiting completion
 * draw from the same pool. A falling population must still allow releases. */
export function shiftBudget(current: number, assigned: number, adults: number) {
  const elsewhere = Math.max(0, assigned - current);
  return { elsewhere, limit: Math.max(current, adults - elsewhere), free: adults - assigned };
}

/** The one control of a building's workforce: a slider, a number that can be
 * typed, a mark on the best crew and a key that moves there. It orders nothing:
 * the panel around it keeps its own order key. */
export function CrewSlider({
  value,
  edit,
  current,
  assigned,
  adults,
  best,
  cap,
  title,
  testId,
  fieldClass,
  room,
  remedy = true,
  children,
}: {
  value: number;
  edit: (n: number) => void;
  /** The crew in place, and the people on every shift of the world. */
  current: number;
  assigned: number;
  adults: number;
  /** The crew marked on the track; 0 for a building whose crew changes nothing. */
  best: number;
  /** The most that the work can take, when more people are free. */
  cap?: number;
  /** Another name for the crew than the one of a building. */
  title?: string;
  testId?: string;
  fieldClass?: string;
  /** The desk that the inside of a building opens. */
  room?: 'shift';
  /** Off when the panel already names how to find more people. */
  remedy?: boolean;
  /** What the drawing cannot say. */
  children?: ReactNode;
}) {
  const lang = usePanelLanguage();
  const noticeId = useId();
  const legends = colonyLabels[lang];
  const words = crewSliderWords[lang];
  const heading = title ?? textFor(lang).planet.workforce;
  const { elsewhere, limit: free } = shiftBudget(current, assigned, adults);
  const limit = Math.min(free, cap ?? free);
  const refused = !Number.isSafeInteger(value) || value < 0 || value > limit;
  const left = adults - elsewhere - value;
  const shown = Math.min(limit, Math.max(0, Math.floor(value)));
  const track = Math.max(1, limit);
  const at = best > 0 ? Math.min(1, best / track) : undefined;
  return (
    <div className="crew-slider">
      <span className="crew-slider__title" aria-hidden="true">{heading}</span>
      <div className="crew-slider__track">
        {at !== undefined && (
          <span className="crew-slider__mark" aria-hidden="true" style={{ '--at': at } as CSSProperties}>
            {formatPeople(lang, best)}
          </span>
        )}
        <Analog
          kind="horizontal"
          name={peopleFieldName(lang, words.name)}
          testId={testId}
          max={track}
          disabled={limit === 0}
          value={shown}
          step={1}
          onValue={edit}
          formatted={formatPeople(lang, shown)}
          mark={at}
          pans
        />
        <span className="crew-slider__ends" aria-hidden="true">
          <span>{formatPeople(lang, 0)}</span>
          {/* A mark that stands on the end already gives its number. */}
          {best !== limit && <span>{formatPeople(lang, limit)}</span>}
        </span>
      </div>
      <label className={fieldClass ? `people-field crew-slider__field ${fieldClass}` : 'people-field crew-slider__field'}
        data-room-desk={room}>
        <input
          aria-label={peopleFieldName(lang, heading)}
          className="ls-input"
          type="number"
          step={1}
          min={0}
          max={limit}
          value={value}
          aria-invalid={refused}
          aria-describedby={refused ? noticeId : undefined}
          onChange={(event) => edit(Math.max(0, Number(event.target.value)))}
        />
        <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
      </label>
      {/* A refused number says the end of the track: the count of free people would say it twice. */}
      {refused ? (
        <small id={noticeId} className="shift-limit" role="alert">
          {legends.chooseAWholeNumberUp} {formatPeople(lang, limit)}.
        </small>
      ) : (
        <p className="crew-slider__left" data-low={left < 0}>
          {left < 0 ? legends.overbooked : legends.freeAfterChange} <strong>{formatPeople(lang, Math.abs(left))}</strong>
        </p>
      )}
      {remedy && at !== undefined && limit < best && <p className="crew-slider__note">{words.remedy}</p>}
      {children}
      {at !== undefined && (
        <button
          type="button"
          className="ls-button crew-slider__best"
          disabled={limit === 0}
          onClick={() => edit(Math.min(best, limit))}
        >
          {limit >= best
            ? words.best
            : words.fit(formatPeople(lang, limit), formatPeople(lang, best))}
        </button>
      )}
    </div>
  );
}
