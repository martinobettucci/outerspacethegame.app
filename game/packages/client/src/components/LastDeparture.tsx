/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ConsentKey } from '../engineering/Gauges';
import { Instrument } from '../engineering/OrbitalInstruments';
import { AlertTriangle } from 'lucide-react';
import type { Pyramid } from '@atg/shared';
import { formatPeople } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { ForgedSplit, livingAges, type ChassisCounts } from './ForgedReading';
import { useDialogFocus } from './useDialogFocus';

export function LastDeparture({
  name,
  crew,
  forged,
  valid,
  busy,
  cancel,
  confirm,
  supplies,
}: {
  name: string;
  crew: Pyramid;
  forged?: ChassisCounts;
  valid: boolean;
  busy: boolean;
  cancel: () => void;
  confirm: () => void;
  supplies?: ReactNode;
}) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang], words = peopleLabels[lang];
  const ages = livingAges(crew, forged);
  const hasForged = forged && forged.actives + forged.seniors > 0;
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
        aria-label={legends.reviewAbandonment}
        aria-describedby="last-departure"
      >
        <header>
          <AlertTriangle size={32} aria-hidden />
          <div>
            <small>{legends.cabinLastSailing}</small>
            <h2>{legends.leave} {name} {legends.unclaimed}</h2>
          </div>
        </header>
        <Instrument kind="evacuation" crew={ages} />
        <div className="project-terms" id="last-departure">
          <b>
            {hasForged && words.chassis.ages + ' · '}
            {formatPeople(lang, ages.children)} {legends.children} {formatPeople(lang, ages.actives)} {legends.workingAdults} {formatPeople(lang, ages.seniors)} {words.ages.seniors.toLowerCase()}
          </b>
          {hasForged && <span>{words.names.forged} <ForgedSplit lang={lang} counts={forged} /></span>}
          <span>
            {legends.everyoneWillBoardWithNo}
          </span>
          <span>{legends.theBuildingsResearchAndSupplies}</span>
          {!valid && (
            <span role="alert">{legends.thePassengerListChangedCheck}</span>
          )}
          {supplies}
        </div>
        <footer>
          <button className="project-btn" type="button" disabled={busy} onClick={cancel}>
            {legends.keepTheColony}
          </button>
          <button
            className="project-btn project-confirm"
            type="button"
            disabled={busy || !valid}
            onClick={confirm}
          >
            <ConsentKey armed={valid} pressed={busy} />
            {busy ? legends.boarding : legends.abandonAndEmbark}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
