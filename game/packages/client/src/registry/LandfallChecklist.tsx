/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { needsLabels } from '../i18n/needsLabels';
import { statsLabels } from '../i18n/statsLabels';
import { useId, useState, type ReactElement, type ReactNode } from 'react';
import {
  LANDFALL_COPY,
  ADVISED_DAYS,
  assessStore,
  assessLandfall,
  describeNextStep,
  describeSettlers,
  describeShortfall,
  describeStore,
  formatDays,
  gaugePercent,
  type CheckState,
  type LandfallAction,
  type LandfallClimate,
  type LandfallLang,
  type StoreCheck,
} from './landfallCheck';
import './landfall.css';

export interface LandfallChecklistProps {
  world: string;
  lang: LandfallLang;
  climate: LandfallClimate;
  /** Smallest group allowed to disembark first. */
  minimum: number;
  /** Residents already on the ground. */
  present: number;
  /** Potential settlers aboard the landed Civil transport. */
  aboard: number;
  waterKg: number;
  oxygenKg: number;
  foodKg: number;
  /** Total daily demands at first landing. Pass NaN for any missing reading. */
  forgedOnly?: boolean;
  /** Optional advice, in tonnes, only for a party of Forged alone. */
  cells?: { stock: number; day: number };
  parts?: { stock: number; day: number };
  dayWaterKg: number;
  dayOxygenKg: number;
  dayFoodKg: number;
  hasCivilian: boolean;
  onFleet: () => void;
  onFreight: () => void;
  onHelp: () => void;
}

const MARK_PATHS: Record<CheckState, string> = {
  met: 'M4.5 8.4 7 10.9l4.6-5.4',
  unmet: 'M5.3 5.3l5.4 5.4M10.7 5.3l-5.4 5.4',
  unknown: 'M6 6.3a2 2 0 1 1 2.9 1.8c-.6.3-.9.7-.9 1.3M8 11.6v.1',
};

/** Decorative: the state is always written out next to it. */
function Mark({ state }: { state: CheckState }): ReactElement {
  return (
    <svg className="landfall-mark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" />
      <path d={MARK_PATHS[state]} />
    </svg>
  );
}

function Gauge({ store }: { store: StoreCheck }): ReactElement | null {
  const percent = gaugePercent(store);
  if (percent === null) return null;
  return (
    <span className="landfall-gauge" aria-hidden="true">
      <span className="landfall-gauge-fill" style={{ inlineSize: `${percent}%` }} />
    </span>
  );
}

interface ConditionProps {
  state: CheckState;
  label: string;
  stateLabel: string;
  detail: string;
  children?: ReactNode;
}

function Condition({ state, label, stateLabel, detail, children }: ConditionProps): ReactElement {
  return (
    <li className="landfall-condition" data-state={state}>
      <Mark state={state} />
      <div className="landfall-condition-text">
        <p className="landfall-label">{label}</p>
        <p className="landfall-detail">
          <strong className="landfall-state">{stateLabel}.</strong> {detail}
        </p>
        {children}
      </div>
    </li>
  );
}

function Reserve({
  name,
  store,
  lang,
}: {
  name: string;
  store: StoreCheck;
  lang: LandfallLang;
}): ReactElement {
  const shortfall = describeShortfall(store, lang);
  return (
    <li className="landfall-reserve" data-state={store.state}>
      <p className="landfall-reserve-head">
        <span className="landfall-label">{name}</span>{' '}
        <span className="landfall-days">{formatDays(store.days, lang)}</span>
      </p>
      <Gauge store={store} />
      <p className="landfall-detail">{describeStore(store, lang)}</p>
      {shortfall !== null && <p className="landfall-detail landfall-advice">{shortfall}</p>}
    </li>
  );
}

export function LandfallChecklist(props: LandfallChecklistProps): ReactElement {
  const { world, lang, climate, onFleet, onFreight, onHelp } = props;
  const [expanded, setExpanded] = useState(true);
  const titleId = useId();
  const bodyId = useId();

  const copy = LANDFALL_COPY[lang];
  const assessment = assessLandfall(props);
  const handlers: Record<LandfallAction, () => void> = {
    fleet: onFleet,
    freight: onFreight,
    help: onHelp,
  };

  const actionButton = (action: LandfallAction, primary: boolean): ReactElement => (
    <button
      type="button"
      className={primary ? 'landfall-button landfall-button-primary' : 'landfall-button'}
      onClick={() => handlers[action]()}
    >
      {copy.action[action]}
    </button>
  );

  const header = (
    <header className="landfall-header">
      <h3 className="landfall-title" id={titleId}>
        <span className="landfall-kicker">{copy.title}</span>{' '}
        <span className="landfall-world">{world}</span>
      </h3>
      {assessment.phase !== 'settled' && <p className="landfall-climate">{copy.climate[climate]}</p>}
    </header>
  );

  if (assessment.phase !== 'open') {
    const message =
      assessment.phase === 'settled'
        ? copy.settled(assessment.residents)
        : assessment.phase === 'orbital-only'
          ? copy.orbitalOnly
          : copy.residentsUnavailable;
    return (
      <section
        className="landfall-panel"
        data-phase={assessment.phase}
        lang={lang}
        aria-labelledby={titleId}
      >
        {header}
        <div className="landfall-notice">
          <p className="landfall-notice-text">{message}</p>
          {assessment.phase !== 'settled' && actionButton('help', false)}
        </div>
      </section>
    );
  }

  const { transportLanded, settlers, oxygen, water, food, unmet, total, next } = assessment;
  const ready = unmet.length === 0;
  const transportState: CheckState = transportLanded ? 'met' : 'unmet';
  const oxygenShortfall = oxygen === null ? null : describeShortfall(oxygen, lang);
  // Offered beside the advice only when the next step is not already freight.
  const coolant = props.forgedOnly && props.dayWaterKg !== 0;
  const reserve = (line: LandfallChecklistProps['cells']) => coolant && line && line.day > 0
    ? assessStore(line.stock * 1000, line.day * 1000, ADVISED_DAYS) : null;
  const cells = reserve(props.cells), parts = reserve(props.parts);
  const adviseFreight = next.action !== 'freight' && (water.state === 'unmet' || cells?.state === 'unmet' ||
    parts?.state === 'unmet' || (!props.forgedOnly && food.state === 'unmet'));

  return (
    <section
      className="landfall-panel"
      data-phase={ready ? 'ready' : 'blocked'}
      lang={lang}
      aria-labelledby={titleId}
    >
      {header}

      <div className="landfall-next">
        <h4 className="landfall-subtitle">{copy.nextStep}</h4>
        <p className="landfall-next-text" aria-live="polite" aria-atomic="true">
          {describeNextStep(next, lang)}
        </p>
        {actionButton(next.action, true)}
      </div>

      <button
        type="button"
        className="landfall-toggle"
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={() => setExpanded((open) => !open)}
      >
        <span>{copy.progress(total - unmet.length, total)}</span>
        <svg className="landfall-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>

      <div className="landfall-body" id={bodyId} hidden={!expanded}>
        {/* Explicit role: Safari drops list semantics with list-style: none. */}
        <ul className="landfall-conditions" role="list">
          <Condition
            state={transportState}
            label={copy.transport}
            stateLabel={copy.state[transportState]}
            detail={transportLanded ? copy.transportLanded : copy.transportMissing}
          />
          <Condition
            state={settlers.state}
            label={copy.settlers(settlers.minimum)}
            stateLabel={copy.state[settlers.state]}
            detail={describeSettlers(settlers, transportLanded, lang)}
          >
            {settlers.state !== 'met' && <p className="landfall-detail">{copy.minimumRule}</p>}
          </Condition>
          {oxygen !== null && (
            <Condition
              state={oxygen.state}
              label={copy.oxygen}
              stateLabel={copy.state[oxygen.state]}
              detail={
                oxygen.days === null
                  ? describeStore(oxygen, lang)
                  : `${formatDays(oxygen.days, lang)} (${describeStore(oxygen, lang)})`
              }
            >
              <Gauge store={oxygen} />
              {oxygenShortfall !== null && (
                <p className="landfall-detail landfall-advice">{oxygenShortfall}</p>
              )}
            </Condition>
          )}
        </ul>

        {(!props.forgedOnly || coolant) && <div className="landfall-advised">
          <h4 className="landfall-subtitle">{copy.adviceTitle}</h4>
          <p className="landfall-detail">{coolant ? needsLabels[lang].standby : copy.adviceNote}</p>
          <ul className="landfall-reserves" role="list">
            <Reserve name={coolant ? needsLabels[lang].coolant : copy.water} store={water} lang={lang} />
            {cells && <Reserve name={statsLabels[lang].supply.cells} store={cells} lang={lang} />}
            {parts && <Reserve name={statsLabels[lang].supply.parts} store={parts} lang={lang} />}
            {!props.forgedOnly && <Reserve name={copy.food} store={food} lang={lang} />}
          </ul>
          {parts && <p className="landfall-detail">{needsLabels[lang].parts}</p>}
        </div>}

        {(adviseFreight || next.action !== 'help') && (
          <div className="landfall-footer">
            {adviseFreight && actionButton('freight', false)}
            {next.action !== 'help' && actionButton('help', false)}
          </div>
        )}
      </div>
    </section>
  );
}
