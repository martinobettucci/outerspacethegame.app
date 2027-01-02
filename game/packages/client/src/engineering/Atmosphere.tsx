/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { readProject, tellProject, type ProjectNotice } from './projectNotice';
import { formatMetric, formatPeople, formatWatch } from '../i18n/displayUnits';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { industryLabels } from '../i18n/industryLabels';
import { percentSign } from '@atg/shared';
import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Crosshair, Wind } from 'lucide-react';
import { TERRAFORM_HOURS, climateProgress, climatePlan } from '@atg/shared';
import { api, type PlanetDetail, type PlanetBuilding } from '../api';
import { OperationTimer } from '../components/OperationTimer';
import { realWait } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { PanelBlock } from '../components/panel/PanelBlock';
import { useDialogFocus } from '../components/useDialogFocus';
import { QualityMeter, CapacityMeter, ConsentKey } from './Gauges';

interface Controls {
  world: PlanetDetail;
  site: PlanetBuilding;
  scale: number;
  refresh: () => Promise<void>;
  locate: () => void;
}
function ineligible(world: PlanetDetail, site: PlanetBuilding): ProjectNotice | null {
  if (world.civil.completedAt) return tellProject('permanent');
  if (world.civil.artificial) return tellProject('artificial');
  if (!climatePlan(world.size, world.quality, world.civil).next) return tellProject('highest');
  if (world.civil.cycle) return tellProject('cycling');
  if (!world.tech.unlocked.includes('terraformer')) return tellProject('unknown');
  if (!world.tech.maskAllowed.includes('terraformer')) return tellProject('civic');
  if (site.status !== 'active') return tellProject('idle');
  return null;
}

function Review({ world, site, refresh, scale, close }: { close: () => void } & Controls) {
  const lang = usePanelLanguage();
  const legends = industryLabels[lang];
  const [before] = useState(world.quality);
  const hours = TERRAFORM_HOURS / (site.service?.effective ?? 1);
  const [busy, lock] = useState(false);
  const [error, warn] = useState<ProjectNotice | null>(null);
  const ref = useDialogFocus(() => {
    if (!busy) close();
  });
  const { next, limit } = climatePlan(world.size, before, world.civil);
  const issue =
    world.quality !== before ? tellProject('gradeChanged') : ineligible(world, site);
  const answer = error ?? issue;
  const start = async () => {
    if (issue || busy) return;
    lock(true);
    try {
      await api.commission(world.id, site.id, before);
      await refresh();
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
        aria-label={legends.reviewAtmosphericCycle}
      >
        <header>
          <Wind size={28} aria-hidden />
          <div>
            <small>{world.name} {legends.civicEngineering}</small>
            <h2>{legends.atmosphericCycle}</h2>
          </div>
          <strong>{formatMetric(lang, hours, '', 2)} {legends.gameHours}</strong>
        </header>
        <div className="terra-preview">
          <div>
            <QualityMeter quality={before} next={next} progress={0} />
            {legends.grade} {before} → {next ?? '—'}
          </div>
          <div>
            <CapacityMeter people={world.population} now={world.popCap} goal={limit ?? world.popCap} />
            {legends.capacity} {formatPeople(lang, world.popCap)} → {limit ? formatPeople(lang, limit) : '—'}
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
          <span>{realWait((hours * 3_600_000) / scale, lang)}</span>
          {answer && <span role="alert">{readProject(lang, answer)}</span>}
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
  const lang = usePanelLanguage();
  const legends = industryLabels[lang];
  const { world, site, locate } = props;
  const sight = useRef<HTMLButtonElement>(null);
  const [review, toggle] = useState(false);
  const { next, limit } = climatePlan(world.size, world.quality, world.civil);
  const { completedAt, cycle } = world.civil;
  const now = useGameClock();
  const progress = cycle ? climateProgress(cycle, now) : completedAt ? 1 : 0;
  const reason = ineligible(world, site);
  return (
    <PanelBlock id="climate" icon={Wind} figure={cycle ? Math.floor(progress * 100) + percentSign(lang) : legends.grade + ' ' + world.quality}>
      <div className="terra-monitor">
      <div>
        <strong>
          {legends.grade} {world.quality}
          {next && ' → ' + next}
        </strong>
        <button type="button" className="ls-button" ref={sight} onClick={locate}>
          <Crosshair size={13} />
          {legends.locate}
        </button>
      </div>
      <QualityMeter quality={world.quality} next={next} progress={progress} />
      <div>
        {legends.capacity}
        <strong>
          {formatPeople(lang, world.popCap)}
          {limit ? ' → ' + formatPeople(lang, limit) : ''}
        </strong>
      </div>
      {cycle ? (
        <div>
          <OperationTimer label={legends.atmosphericCycle} completesAt={cycle.dueAt} compact />
          <strong>{Math.floor(progress * 100)}{percentSign(lang)}</strong>
        </div>
      ) : reason ? (
        <p role="status">{readProject(lang, reason)}</p>
      ) : (
        <button type="button" className="ls-button" onClick={() => toggle(true)}>
          {legends.reviewCycle}
        </button>
      )}
      {completedAt && <small>{legends.completed} {formatWatch(lang, new Date(completedAt).getTime(), false)}</small>}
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
      </div>
    </PanelBlock>
  );
}
