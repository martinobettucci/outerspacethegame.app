/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { industryLabels } from '../i18n/industryLabels';
import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Crosshair, Wind } from 'lucide-react';
import { TERRAFORM_HOURS, climateProgress, climatePlan } from '@atg/shared';
import { api, type PlanetDetail, type PlanetBuilding } from '../api';
import { OperationTimer } from '../components/OperationTimer';
import { asReal } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { useDialogFocus } from '../components/useDialogFocus';
import { QualityMeter, CapacityMeter, ConsentKey } from './Gauges';

const number = (n: number) => n.toLocaleString('en-US');
interface Controls {
  world: PlanetDetail;
  site: PlanetBuilding;
  scale: number;
  refresh: () => Promise<void>;
  locate: () => void;
}
function ineligible(world: PlanetDetail, site: PlanetBuilding) {
  if (world.civil.completedAt) return 'Permanent improvement recorded';
  if (world.civil.artificial) return 'Artificial habitat';
  if (!climatePlan(world.size, world.quality, world.civil).next) return 'Highest natural grade reached';
  if (world.civil.cycle) return 'Cycle in progress';
  if (!world.tech.unlocked.includes('terraformer')) return 'Research this protocol first';
  if (!world.tech.maskAllowed.includes('terraformer')) return 'A Civic government is required';
  if (site.status !== 'active') return 'Waiting for an active terraformer';
  return '';
}

function Review({ world, site, refresh, scale, close }: { close: () => void } & Controls) {
  const lang = usePanelLanguage();
  const legends = industryLabels[lang];
  const [before] = useState(world.quality);
  const [busy, lock] = useState(false);
  const [error, warn] = useState('');
  const ref = useDialogFocus(() => {
    if (!busy) close();
  });
  const { next, limit } = climatePlan(world.size, before, world.civil);
  const issue =
    world.quality !== before ? 'The grade changed. Review the planet again.' : ineligible(world, site);
  const start = async () => {
    if (issue || busy) return;
    lock(true);
    try {
      await api.commission(world.id, site.id, before);
      await refresh();
      close();
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Could not start. Check the latest reading.');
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
        aria-label={legends.reviewAtmosphericCycle}
      >
        <header>
          <Wind size={28} aria-hidden />
          <div>
            <small>{world.name} {legends.civicEngineering}</small>
            <h2>{legends.atmosphericCycle}</h2>
          </div>
          <strong>{TERRAFORM_HOURS} {legends.gameHours}</strong>
        </header>
        <div className="terra-preview">
          <div>
            <QualityMeter quality={before} next={next} progress={0} />
            {legends.grade} {before} → {next ?? '—'}
          </div>
          <div>
            <CapacityMeter people={world.population} now={world.popCap} goal={limit ?? world.popCap} />
            {legends.capacity} {number(world.popCap)} → {limit ? number(limit) : '—'}
          </div>
        </div>
        <div className="project-terms">
          <b>{legends.onePermanentStepFor} {world.name}{legends.noAdditionalCharge}</b>
          <span>
            {legends.keepThisMachineActiveUnder}
          </span>
          <span>
            {legends.onlyCapacityChangesResidentsDeposits}
          </span>
          <span>{asReal((TERRAFORM_HOURS * 3_600_000) / scale, lang)}</span>
          {(error || issue) && <span role="alert">{error || issue}</span>}
        </div>
        <footer>
          <button className="project-btn" type="button" disabled={busy} onClick={close}>
            {legends.cancel}
          </button>
          <button
            className="project-btn project-confirm"
            type="button"
            disabled={busy || !!issue}
            onClick={() => void start()}
          >
            <ConsentKey armed pressed={busy} />
            {busy ? legends.starting : legends.beginCycle}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export function Atmosphere(props: Controls) {
  const legends = industryLabels[usePanelLanguage()];
  const { world, site, locate } = props;
  const sight = useRef<HTMLButtonElement>(null);
  const [review, toggle] = useState(false);
  const { next, limit } = climatePlan(world.size, world.quality, world.civil);
  const { completedAt, cycle } = world.civil;
  const now = useGameClock();
  const progress = cycle ? climateProgress(cycle, now) : completedAt ? 1 : 0;
  const reason = ineligible(world, site);
  return (
    <section className="terra-monitor" aria-label={legends.terraformerControl}>
      <div>
        <strong>
          {legends.grade} {world.quality}
          {next && ' → ' + next}
        </strong>
        <button type="button" className="project-btn" ref={sight} onClick={locate}>
          <Crosshair size={13} />
          {legends.locate}
        </button>
      </div>
      <QualityMeter quality={world.quality} next={next} progress={progress} />
      <div>
        {legends.capacity}
        <strong>
          {number(world.popCap)}
          {limit ? ' → ' + number(limit) : ''}
        </strong>
      </div>
      {cycle ? (
        <div>
          <OperationTimer label="Atmospheric cycle" completesAt={cycle.dueAt} compact />
          <strong>{Math.floor(progress * 100)}%</strong>
        </div>
      ) : reason ? (
        <p role="status">{reason}</p>
      ) : (
        <button type="button" className="project-btn" onClick={() => toggle(true)}>
          {legends.reviewCycle}
        </button>
      )}
      {completedAt && <small>{legends.completed} {new Date(completedAt).toLocaleString('en-US')}</small>}
      {review && (
        <Review
          {...props}
          close={() => {
            toggle(false);
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) sight.current?.focus({ preventScroll: true });
            });
          }}
        />
      )}
    </section>
  );
}
