/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { HappensBlock, SpendReview, TimeBlock } from '../unlock/SpendReview';
import { forecastOrder, stockOnly } from '../unlock/worksForecast';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import {useReducedMotion} from '../access/useReducedMotion';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import { useState, useMemo, type ReactNode } from 'react';
import { conditionAt, EMERGENCY_HOURS, type StructureCondition, type SchoolStore } from '@atg/shared';
import { canRepair } from './orderRules';
import { formatPeople } from '../i18n/displayUnits';
import { panelHealth } from '../scenes/three/panelHealth';
import { durationPair, remainingPair } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { OperationTimer } from './OperationTimer';
import type { PlanetBuilding } from '../api';
import { routeValue } from '../i18n/issuedNames';

type Props = {
  site: StructureCondition;
  building: PlanetBuilding;
  scale: number;
  ore: number;
  store?: SchoolStore;
  paced?: boolean;
  blocked: boolean;
  onLocate: () => void;
  onRepair: (revision: number, ore: number) => Promise<void>;
  /** What the repair leaves on the world, when that matters. */
  notice?: ReactNode;
};

function TimeStrip({ site, scale }: { site: StructureCondition; scale: number }) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const { fireMs } = conditionAt(site, useGameClock(), scale);
  if (site.repairDueAt !== null) {
    return (
      <OperationTimer label={legends.siteRepair} completesAt={new Date(site.repairDueAt).toISOString()} compact />
    );
  }
  if (fireMs > 0) return <span data-heat="hot">{legends.fireCoolsIn} {remainingPair(fireMs, scale, lang)}</span>;
  return <span>{site.hp < site.maxHp ? legends.scorched : legends.intact}</span>;
}

export function BuildingCondition({ building, site, scale, ore, store, paced, blocked, onLocate, onRepair, notice }: Props) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const [armed, setArmed] = useState(false);
  const restoring = site.repairDueAt !== null;
  const needsWork = site.repairOre > 0;
  const quiet=useReducedMotion();
  const art = useMemo(
    () => panelHealth(site.hp / site.maxHp, restoring,quiet),
    [site.hp, site.maxHp, restoring,quiet],
  );
  const reason = blocked
    ? legends.repairLocked
    : building.status !== 'active'
      ? legends.repairInactive
      : null;
  return (
    <section
      className="building-condition"
      aria-label={legends.siteCondition}
      data-worn={needsWork}
      data-work={restoring}
      data-use-target="repair"
    >
      <header>
        <span>{legends.integrity}</span>
        <strong>
          {site.hp.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 })} /{' '}
          {site.maxHp.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} {legends.hp}
        </strong>
      </header>
      <img alt="" src={art} width="248" height="32" />
      {needsWork && (
        <>
          <div className="condition-signal">
            {!paced && <TimeStrip site={site} scale={scale} />}
            {site.abandoned && <span>{legends.abandonedSite}</span>}
          </div>
          <button type="button" className="ls-button site-zoom" onClick={onLocate}>
            {legends.inspectDamageUpClose}
          </button>
          <div className="condition-signal">
            <span>{legends.crewAssigned}</span>
            <strong>{formatPeople(lang, building.workforce)}</strong>
          </div>
          {!restoring && (
            <>
              <div className="condition-signal">
                <span>
                  {site.abandoned ? legends.reclaimRepair : legends.repair} · {routeValue(site.repairOre, lang)} {legends.tOre}
                </span>
                <span>
                  {durationPair(EMERGENCY_HOURS * 3600000, scale, lang)}
                </span>
              </div>
              {reason ? <p role="status">{reason}</p> : notice}
              <button type="button" className="ls-button" data-use-key disabled={!canRepair(building, blocked)} onClick={() => setArmed(true)}>
                {legends.reviewRepair}
              </button>
              {armed && <SpendReview title={legends.confirmSiteRepair}
                action={site.abandoned ? legends.reclaimRepair : legends.repair}
                works={forecastOrder(store ?? stockOnly({ ore }, scale), { ore: site.repairOre }, EMERGENCY_HOURS)}
                refusal={reason} pay={() => onRepair(site.revision, site.repairOre)} close={() => setArmed(false)}
                before={<HappensBlock lines={[legends.newDamageOrAChange]} />}>
                <TimeBlock hours={EMERGENCY_HOURS} scale={scale} />
              </SpendReview>}
            </>
          )}
        </>
      )}
    </section>
  );
}
