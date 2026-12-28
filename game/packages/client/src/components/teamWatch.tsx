/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
import { GENERIC_MINE } from '@atg/shared';
import { Users } from 'lucide-react';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { formatWatch } from '../i18n/displayUnits';
import { siteName } from '../i18n/genericMine';
import { textFor } from '../i18n/language';
import { noTeam, teamAdvice } from '../i18n/noTeam';
import type { Language } from '../i18n/terms';
import { reservedPosts } from './shiftScope';

type Supplies = Pick<PlanetDetail, 'buildings'> &
  Partial<Pick<PlanetDetail, 'survivalForecasts' | 'workforceAssignable' | 'demographics'>>;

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
  return world.buildings.flatMap(b => {
    const good = stoppedSupply(b);
    if (!good) return [];
    const supply = world.survivalForecasts?.[good];
    const alarm = supply && supply.state !== 'stable' ? supply : null;
    // The separator also supplies eleven other goods. It always needs attention,
    // even on worlds with a secure oxygen supply.
    return alarm || b.recipe === GENERIC_MINE.recipe ? [{ b, good, alarm, free }] : [];
  });
}

export function SupplyAdvice({ world, family, lang }: { world: Supplies; family: string; lang: Language }) {
  if (!world.survivalForecasts) return null;
  const match = teamAlerts(world).find(({ good }) => good === family);
  if (!match?.alarm) return null;
  const { b, alarm, free } = match;
  const relief = alarm.deathAt && alarm.state === 'projected' ? ' ' + noTeam[lang].relief : '';
  return <span>{siteName(lang, b)} · {teamAdvice(lang, b.workforce, free)}{relief}</span>;
}

export function focusCrew(container: Element | null) {
  const field = container?.querySelector<HTMLInputElement>('.production-workforce input');
  field?.focus({ preventScroll: true });
  field?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
}

export function TeamAlert({ b, good, alarm, free, code, lang, locate }: {
  b: PlanetBuilding; good: Supply; alarm: Alarm | null; free?: number; code?: string;
  lang: Language; locate: () => void;
}) {
  const text = textFor(lang).planet;
  return (
    <button type="button" className="site-alarm" data-state="no-team" onClick={locate}>
      <Users size={17} aria-hidden />
      <span>
        <strong>{code && code + ' · '}{siteName(lang, b)}{alarm && ' · ' + text.statsSurvival[good]}</strong>
        {alarm?.dryAt && <span>
          {alarm.state === 'countdown' ? text.statsDrySince : text.statsDryAt}{' '}
          {formatWatch(lang, Date.parse(alarm.dryAt), false)}
        </span>}
        <span>{teamAdvice(lang, b.workforce, free)}</span>
      </span>
    </button>
  );
}
