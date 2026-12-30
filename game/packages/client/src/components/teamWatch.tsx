/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
import { GENERIC_MINE, hasLivingResidents, type ResourceId } from '@atg/shared';
import { useCalendarClock } from '../hooks/useGameClock';
import { useTimeBasis, remainingPair } from '../hooks/durations';
import { SupplyCauseKey } from './SupplyCause';
import { Users } from 'lucide-react';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { formatWatch } from '../i18n/displayUnits';
import { siteName } from '../i18n/genericMine';
import { textFor } from '../i18n/language';
import { needsLabels } from '../i18n/needsLabels';
import { statsLabels } from '../i18n/statsLabels';
import { teamAdvice } from '../i18n/noTeam';
import type { Language } from '../i18n/terms';
import { censusOf } from './colonyCensus';
import { unfold } from './panel/unfold';
import { reservedPosts } from './shiftScope';

type Supplies = Pick<PlanetDetail, 'buildings'> &
  Partial<Pick<PlanetDetail, 'survivalForecasts' | 'workforceAssignable' | 'demographics' | 'ageForecast' | 'shift' | 'peoples'>>;

export const freePosts = (world: Supplies) => world.workforceAssignable === undefined
  ? undefined : Math.max(0, world.workforceAssignable - reservedPosts(world));

type Supply = keyof PlanetDetail['survivalForecasts'];
type Alarm = NonNullable<PlanetDetail['survivalForecasts'][Supply]>;

/** A waterworks making heavy water cannot remedy a drinking water shortage. */
export function stoppedSupply(b: PlanetBuilding): Supply | null {
  if (b.limiting !== 'no_team') return null;
  if (b.key === 'farm') return 'food';
  if (b.recipe === 'water') return 'water';
  if (b.recipe === 'extract:oxygen' || b.recipe === GENERIC_MINE.recipe) return 'oxygen';
  return null;
}

export function teamAlerts(world: Supplies) {
  const free = freePosts(world);
  const living = !world.peoples?.counts || hasLivingResidents(censusOf({ ...world, peoples: world.peoples }));
  const dated = new Set<Supply>();
  const alerts = world.buildings.flatMap(b => {
    const good = stoppedSupply(b);
    if (!good) return [];
    const coolant = !living && good === 'water' && (world.peoples?.needs?.coolant ?? 0) > 0;
    const supply = (living || coolant) && world.survivalForecasts?.[good];
    const alarm = supply && supply.state !== 'stable' ? supply : null;
    // The separator also supplies eleven other goods. It always needs attention,
    // even on worlds with a secure oxygen supply.
    if (!alarm && b.recipe !== GENERIC_MINE.recipe) return [];
    const first = !dated.has(good);
    dated.add(good);
    return [{ b, good, alarm: first ? alarm : null, free, coolant }];
  });
  return alerts.map((row, i) => {
    const cause = row.alarm?.cause;
    return { ...row,
      dated: cause && alerts.some(a => a.good === cause.resource && a.alarm?.dryAt === cause.at),
      compact: cause && alerts.slice(0, i).some(a => a.alarm?.cause?.resource === cause.resource && a.alarm.cause.at === cause.at),
    };
  });
}

export function focusCrew(container: Element | null) {
  const field = container?.querySelector<HTMLInputElement>('.production-workforce input');
  if (!field) return;
  unfold(field);
  field.focus({ preventScroll: true });
  field.scrollIntoView?.({ block: 'center', inline: 'nearest' });
}

export function TeamAlert({ b, good, alarm, free, coolant, code, lang, locate, inspect, dated, compact }: {
  b: PlanetBuilding; good: Supply; alarm: Alarm | null; free?: number; coolant?: boolean; code?: string;
  dated?: boolean; compact?: boolean;
  lang: Language; locate: () => void; inspect?: (good: ResourceId) => void;
}) {
  const text = textFor(lang).planet;
  const now = useCalendarClock(), basis = useTimeBasis();
  const work = (
    <button type="button" className="site-alarm" data-state="no-team" onClick={locate}>
      <Users size={17} aria-hidden />
      <span>
        <strong>{code && code + ' · '}{siteName(lang, b)}{alarm && ' · ' + (coolant ? needsLabels[lang].coolant : text.statsSurvival[good])}</strong>
        {alarm && coolant && <span>{statsLabels[lang].forged.water}</span>}
        {alarm?.dryAt && <span>
          {alarm.state === 'countdown' ? text.statsDrySince : text.statsDryAt}{' '}
          {formatWatch(lang, Date.parse(alarm.dryAt), false)}
        </span>}
        <span>{teamAdvice(lang, b.workforce, free)}</span>
      </span>
    </button>
  );
  if (!alarm?.cause || !inspect) return work;
  const { resource, at } = alarm.cause;
  const time = Date.parse(at);
  return <div className="site-with-cause">
    {work}
    <SupplyCauseKey resource={resource} lang={lang} inspect={inspect} dated={dated || alarm.dryAt === at} compact={compact}
      interval={time > now ? remainingPair(time - now, basis, lang) : null}
      deadline={time > now ? formatWatch(lang, time, false) : undefined} />
  </div>;
}
