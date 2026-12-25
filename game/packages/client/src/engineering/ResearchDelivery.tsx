/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/MANUAL_PLAN.md §10.76 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { readProject, tellProject, type ProjectNotice } from './projectNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { industryLabels } from '../i18n/industryLabels';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FlaskConical, X } from 'lucide-react';
import {
  blueprint,
  CIVIL_LINES,
  fullyFunded,
  reviewedPayment,
  type Contributions,
  type Programme,
} from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { Analog } from '../components/Hardware';
import { useDialogFocus } from '../components/useDialogFocus';
import { useOwnerFocus } from '../components/useOwnerFocus';
import { UnlockOutcome } from '../unlock/UnlockReview';
import { unlockBrief } from '../unlock/unlockBrief';
import { nodeName } from '../unlock/unlockCopy';
import { programmeTitle, lineUnit, projectData } from './projects';
import { ConsentKey, PaymentMeter } from './Gauges';

const quantity = (n: number, lang: Language) => n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US');
export function Ledger({ world, node }: { world: PlanetDetail; node: Programme }) {
  const lang = usePanelLanguage();
  const legends = industryLabels[lang];
  const { lines, labels, project, need, stock, blocked } = projectData(world, node, undefined, lang);
  return (
    <section className="hw-block">
      <span className="hw-block__title">{legends.researchStoredStillDue}</span>
      <div className="tech-dossier__costs">
        {lines.map((k) => (
          <div key={k} data-enough={stock[k] >= need[k] || undefined}>
            <span>{labels[k]}</span>
            <strong>
              {quantity(stock[k], lang)} / {quantity(need[k], lang)}
              {lineUnit(k)}
            </strong>
            {need[k] === 0 && <Check size={12} />}
          </div>
        ))}
      </div>
      {blocked ? (
        <p>{legends.thisWorldCannotGainA}</p>
      ) : (
        <p>
          {project.revision ? legends.earlierDeliveriesCredited : legends.partPaymentsAccepted} {legends.researchStaysWithThePlanet}
        </p>
      )}
    </section>
  );
}

type Line = keyof Contributions;
export function ResearchDelivery({
  world,
  node,
  hullSite,
  close,
  complete,
}: {
  world: PlanetDetail;
  node: Programme;
  hullSite?: string;
  close: () => void;
  complete: (unlocked: boolean) => Promise<void>;
}) {
  const lang = usePanelLanguage();
  const legends = industryLabels[lang];
  useOwnerFocus();
  // Registration, amount and price are frozen at opening. Polls can only
  // block approval or lower what may be committed, never raise it.
  const hull = hullSite ? world.orbital?.hull : undefined;
  const current = projectData(world, node, hull, lang);
  const title = hullSite ? legends.habitatAssembly : programmeTitle(node, lang);
  const [reservation] = useState(hull?.id);
  const [quote] = useState(current);
  const { project, labels, lines, payable, need } = quote;
  const [values, set] = useState<Record<Line, string>>({
    steel: String(payable.steel),
    cells: String(payable.cells),
    crystal: String(payable.crystal),
    cores: String(payable.cores),
  });
  const [review, check] = useState(false);
  const [busy, lock] = useState(false);
  const [error, warn] = useState<ProjectNotice | null>(null);
  const change = (line: Line, amount: string) => {
    set({ ...values, [line]: amount });
    warn(null);
  };
  const delivery: Contributions = {
    steel: Number(values.steel),
    cells: Number(values.cells),
    crystal: Number(values.crystal),
    cores: Number(values.cores),
  };
  const closeOrBack = () => {
    if (!busy) {
      if (review) check(false);
      else close();
    }
  };
  const ref = useDialogFocus(closeOrBack);
  const stale =
    (!!hullSite &&
      (!hull ||
        !!hull.readyAt ||
        reservation !== hull.id ||
        !world.buildings.some((b) => b.id === hullSite && b.status === 'active'))) ||
    current.project.revision !== project.revision ||
    CIVIL_LINES.some((k) => current.project.total[k] !== project.total[k]);
  const invalid = lines.some(
    (k) =>
      !values[k].trim() ||
      !Number.isSafeInteger(delivery[k]) ||
      delivery[k] < 0 ||
      delivery[k] > Math.min(current.payable[k], payable[k]),
  );
  const proposal = { node, total: project.total, revision: project.revision, delivery };
  const next = reviewedPayment(project, proposal);
  const final = !!next && fullyFunded(next);
  const original = blueprint(node, 1).total;
  const discount = hullSite ? 0 : Math.round((1 - project.total.steel / original.steel) * 100);
  const reason: ProjectNotice | null =
    stale || (!hullSite && world.tech.unlocked.includes(node))
      ? tellProject('billChanged')
      : current.blocked
        ? tellProject('noImprovement')
        : !world.tech.maskAllowed.includes(node)
          ? tellProject('unauthorized')
          : invalid
            ? tellProject('wholeUnits')
            : !next
              ? tellProject('empty')
              : null;
  const answer = error ?? reason;
  const pay = async () => {
    if (!next || busy || reason || !review) return;
    lock(true);
    warn(null);
    try {
      if (hullSite) {
        const result = await api.orbitalDelivery(world.id, {
          buildingId: hullSite,
          id: reservation ?? null,
          revision: project.revision,
          total: project.total,
          delivery,
        });
        await complete(!!result.readyAt);
      } else {
        const result = await api.delivery(world.id, proposal);
        await complete(result.unlocked);
      }
      close();
    } catch (e) {
      warn(tellProject('refused', e));
      lock(false);
    }
  };
  return createPortal(
    <div className="project-volume">
      <div
        className="project-ledger"
        ref={ref}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={(hullSite ? `${legends.yardDelivery} ` : `${legends.researchDelivery} `) + title}
      >
        <header>
          <FlaskConical size={28} aria-hidden />
          <div>
            <small>
              {world.name} · {hullSite ? legends.orbitalYard : legends.research} /{' '}
              {node === 'terraformer' ? legends.civic : legends.industrialist}
            </small>
            <h2>{title}</h2>
          </div>
          <button
            className="project-btn"
            type="button"
            aria-label={legends.closeDelivery}
            disabled={busy}
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>
        <div className="project-lights">
          <span>
            <i />
            {legends.invested}
          </span>
          <span>
            <i />
            {legends.thisDelivery}
          </span>
          <b>
            {discount ? discount + legends.researchSaving : legends.standardRate}
            {project.revision ? ` ${legends.priceFixed}` : ''}
          </b>
        </div>
        {lines.map((k) => {
          const v =
            invalid && (!Number.isSafeInteger(delivery[k]) || delivery[k] < 0 || delivery[k] > payable[k])
              ? 0
              : delivery[k];
          const unit = lineUnit(k);
          const max = payable[k];
          const name = labels[k];
          return (
            <section className="project-material" key={k}>
              <div>
                <div className="project-track">
                  <strong>{name}</strong>
                  <span>
                    {quantity(project.paid[k], lang)} / {quantity(project.total[k], lang)}
                    {unit}
                  </span>
                </div>
                {original[k] !== project.total[k] && (
                  <div className="project-track">
                    <span>
                      Base {quantity(original[k], lang)}
                      {unit}
                    </span>
                    <b>
                      {legends.agreed} {quantity(project.total[k], lang)}
                      {unit}
                    </b>
                  </div>
                )}
                <PaymentMeter paid={project.paid[k]} offered={v} total={project.total[k]} />
                <div className="project-track">
                  <span>
                    {legends.inStore} {quantity(current.stock[k], lang)}
                    {unit}
                  </span>
                  <b>
                    {legends.dueAfter} {quantity(need[k] - v, lang)}
                    {unit}
                  </b>
                </div>
              </div>
              <div className="project-charge">
                {review ? (
                  <strong>{v ? `${legends.deliver} ` + quantity(v, lang) + unit : legends.noTransfer}</strong>
                ) : (
                  <>
                    <Analog
                      kind="horizontal"
                      min={0}
                      max={max || 1}
                      step={1}
                      value={v}
                      onValue={(value) => change(k, String(value))}
                      name={'Adjust ' + name}
                      disabled={!max || busy}
                    />
                    <label>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        max={max}
                        aria-label={`${legends.deliver} ` + name}
                        value={values[k]}
                        disabled={!max || busy}
                        onChange={(event) => change(k, event.currentTarget.value)}
                      />
                      {unit}
                    </label>
                  </>
                )}
              </div>
            </section>
          );
        })}
        {review && !hullSite && (
          <div className="unlock-body">
            <UnlockOutcome
              brief={unlockBrief(world, node, 'instalments', {
                steel_h: delivery.steel,
                fuel_cells: delivery.cells,
                [current.climate]: delivery.crystal,
              })}
              name={nodeName(lang, node)}
              world={world.name}
              lang={lang}
              delivery={{ final }}
            />
          </div>
        )}
        <div className="project-terms" aria-live="polite">
          <b>
            {hullSite
              ? final
                ? legends.thisDeliveryStartsAssembly
                : legends.partPaymentTheHullStays
              : final
                ? legends.thisDeliveryUnlocksTheProtocol
                : legends.partPaymentTheProtocolStays}
          </b>
          <span>
            {legends.goodsAreSpentPermanentlyOn} {world.name}.{' '}
            {hullSite
              ? legends.theHullStaysHereIf
              : legends.researchPassesToItsNext}
          </span>
          {(hullSite || node === 'terraformer') && (
            <span>{legends.onlyCompletedColonizersStoredHere}</span>
          )}
          {answer && <span role="alert">{readProject(lang, answer)}</span>}
        </div>
        <footer>
          <button type="button" disabled={busy} className="project-btn" onClick={closeOrBack}>
            {review ? legends.back : legends.cancel}
          </button>
          <button
            type="button"
            className="project-btn project-confirm"
            disabled={busy || !!reason}
            onClick={(event) => {
              // The second half of the click on “Review” is not consent.
              if (event.detail > 1) return;
              if (review) void pay();
              else {
                check(true);
                ref.current?.querySelector<HTMLButtonElement>('footer button')?.focus();
              }
            }}
          >
            <ConsentKey armed={review} pressed={busy} />
            {busy ? legends.transferring : review ? legends.confirmDelivery : legends.reviewDelivery}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
