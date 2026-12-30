/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4 */
/** Above the tabs of Planet stats: one line for each supply that will run out,
 * how long is left and who suffers. A stable supply says nothing here. */
import { Suspense, useState } from 'react';
import { type ResourceId, clockPeoples, DINERS, hasLivingResidents, headcount, LIVING, PEOPLES, type People } from '@atg/shared';
import { Hourglass, UtensilsCrossed } from 'lucide-react';
import type { PlanetDetail, SupplyDate } from '../api';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { formatDeadline } from '../i18n/devClock';
import { needsLabels } from '../i18n/needsLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { statsLabels } from '../i18n/statsLabels';
import { censusOf } from './colonyCensus';
import { SupplyCauseKey } from './SupplyCause';
import { ResourceIcon, StockMonitor } from './InventoryVisuals';
import './shortages.css';

type Forecast = NonNullable<PlanetDetail['survivalForecasts']['water']>;
type Supply = Forecast['family'] | 'cells' | 'parts';
const ICON = { water: 'water', food: null, oxygen: 'oxygen', cells: 'fuel_cells', parts: 'silicon' } as const;

export interface Shortage {
  supply: Supply;
  tone: 'warning' | 'danger';
  /** Null once nothing is left. */
  at: number | null;
  who: string;
  cause?: SupplyDate;
}

export function shortagesOf(planet: PlanetDetail, lang: 'en' | 'fr', now: number): Shortage[] {
  const words = statsLabels[lang], names = peopleLabels[lang].names;
  const census = censusOf(planet), here = PEOPLES.filter(who => headcount(census[who]) > 0);
  const living = hasLivingResidents(census);
  const { needs, table, next } = planet.peoples, served = { meals: table.served };
  /** Those who miss a part of their meals today, or everyone who eats while nobody does. */
  const hungry = clockPeoples('food', needs, served);
  const lost = (family: Forecast['family']): readonly People[] => family === 'oxygen' ? LIVING
    : family === 'food' ? (hungry.length ? hungry : DINERS) : clockPeoples(family, needs, served);
  const supplies = !living ? planet.peoples.forged.shortages : undefined;
  const lines = Object.values(planet.survivalForecasts).flatMap((forecast): Shortage[] => {
    if (!forecast || forecast.state === 'stable') return [];
    const { family, deathAt, dryAt, instantDeath } = forecast;
    const at = dryAt ? Date.parse(dryAt) : now;
    if (!living) {
      if (supplies || family !== 'water' || !(needs.coolant > 0)) return [];
      return [{ supply: family, tone: 'warning', at: at <= now ? null : at, who: words.forged.water, cause: forecast.cause }];
    }
    const victims = forecast.hungry ?? lost(family);
    const dying = here.filter(who => victims.includes(who)).map(who => names[who]).join(', ');
    const effects = [
      ...(deathAt ? [instantDeath ? words.atOnce(dying) : words.lost(dying, formatDeadline(lang, Date.parse(deathAt), false))] : []),
      ...(family === 'water' && here.includes('forged') ? [words.forged.water] : []),
    ];
    return [{ supply: family, tone: forecast.state === 'countdown' || (instantDeath && deathAt) ? 'danger' : 'warning',
      at: forecast.state === 'countdown' || at <= now ? null : at, who: effects.join('. ') || words.spared, cause: forecast.cause }];
  });
  // Older readings and mixed settlements carry just the next supply beside the clocks.
  for (const shortage of supplies ?? (next ? [next] : [])) {
    const { supply } = shortage;
    if (supply !== 'cells' && supply !== 'parts' && !(supplies && supply === 'water' && needs.coolant > 0)) continue;
    const at = Date.parse(shortage.at);
    lines.push({ supply, tone: 'warning', at: shortage.now || at <= now ? null : at, who: words.forged[supply], cause: shortage.cause });
  }
  return lines.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}

export function Shortages({ planet, lang }: { planet: PlanetDetail; lang: 'en' | 'fr' }) {
  const now = useCalendarClock(), scale = useTimeBasis(), words = statsLabels[lang];
  const lines = shortagesOf(planet, lang, now), living = hasLivingResidents(censusOf(planet));
  const [selected, inspect] = useState<ResourceId | null>(null);
  if (!lines.length && !selected) return null;
  return (
    <>
    {lines.length > 0 && <ul className="shortages" aria-label={words.shortages} data-testid="survival-alarms">
      {lines.map(({ supply, tone, at, who, cause }, index) => {
        const first = cause && Date.parse(cause.at);
        const shown = first !== undefined && first > now ? first : null;
        return (
        <li key={supply} data-supply={supply} data-tone={tone}>
          {ICON[supply] ? <ResourceIcon resource={ICON[supply]} size={20} decorative /> : <UtensilsCrossed size={18} aria-hidden />}
          <strong>{!living && supply === 'water' ? needsLabels[lang].coolant : words.supply[supply]}</strong>
          <span className="shortages__time"><Hourglass size={14} aria-hidden /> {at === null ? words.empty
            : <time dateTime={new Date(at).toISOString()} title={formatDeadline(lang, at, false)}>
              {words.left(remainingPair(at - now, scale, lang))}</time>}</span>
          <span className="shortages__who">{who}</span>
          {cause && <SupplyCauseKey resource={cause.resource} lang={lang} inspect={inspect}
            deadline={shown === null ? undefined : formatDeadline(lang, shown, false)}
            interval={shown === null ? null : remainingPair(shown - now, scale, lang)}
            dated={(shown !== null && shown === at) || lines.some(l => ICON[l.supply] === cause.resource && l.at === shown)}
            compact={lines.slice(0, index).some(l => l.cause?.resource === cause.resource && l.cause.at === cause.at)} />}
        </li>
        );
      })}
    </ul>}
    {selected && <Suspense fallback={<span role="status">…</span>}>
      <StockMonitor world={planet} selected={selected} select={inspect} close={() => inspect(null)} />
    </Suspense>}
    </>
  );
}
