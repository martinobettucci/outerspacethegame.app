/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4 */
/** Above the tabs of Planet stats: one line for each supply that will run out,
 * how long is left and who suffers. A stable supply says nothing here. */
import { clockPeoples, DINERS, headcount, LIVING, PEOPLES, type People } from '@atg/shared';
import { Hourglass, UtensilsCrossed } from 'lucide-react';
import type { PlanetDetail } from '../api';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { formatDeadline } from '../i18n/devClock';
import { peopleLabels } from '../i18n/peopleLabels';
import { statsLabels } from '../i18n/statsLabels';
import { censusOf } from './colonyCensus';
import { ResourceIcon } from './InventoryVisuals';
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
}

export function shortagesOf(planet: PlanetDetail, lang: 'en' | 'fr', now: number): Shortage[] {
  const words = statsLabels[lang], names = peopleLabels[lang].names;
  const census = censusOf(planet), here = PEOPLES.filter(who => headcount(census[who]) > 0);
  const { needs, table, next } = planet.peoples, served = { meals: table.served };
  /** Those who miss a part of their meals today, or everyone who eats while nobody does. */
  const hungry = clockPeoples('food', needs, served);
  const lost = (family: Forecast['family']): readonly People[] => family === 'oxygen' ? LIVING
    : family === 'food' ? (hungry.length ? hungry : DINERS) : clockPeoples(family, needs, served);
  const lines = Object.values(planet.survivalForecasts).flatMap((forecast): Shortage[] => {
    if (!forecast || forecast.state === 'stable') return [];
    const { family, deathAt, dryAt, instantDeath } = forecast;
    const dying = here.filter(who => lost(family).includes(who)).map(who => names[who]).join(', ');
    const effects = [
      ...(deathAt ? [instantDeath ? words.atOnce(dying) : words.lost(dying, formatDeadline(lang, Date.parse(deathAt), false))] : []),
      ...(family === 'water' && here.includes('forged') ? [words.forged.water] : []),
    ];
    const at = dryAt ? Date.parse(dryAt) : now;
    return [{ supply: family, tone: forecast.state === 'countdown' || (instantDeath && deathAt) ? 'danger' : 'warning',
      at: forecast.state === 'countdown' || at <= now ? null : at, who: effects.join('. ') || words.spared }];
  });
  // The Forged live on two more goods. The server names one when it is the next to fail.
  if (next && (next.supply === 'cells' || next.supply === 'parts')) {
    const at = Date.parse(next.at);
    lines.push({ supply: next.supply, tone: 'warning', at: next.now || at <= now ? null : at, who: words.forged[next.supply] });
  }
  return lines.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}

export function Shortages({ planet, lang }: { planet: PlanetDetail; lang: 'en' | 'fr' }) {
  const now = useCalendarClock(), scale = useTimeBasis(), words = statsLabels[lang];
  const lines = shortagesOf(planet, lang, now);
  if (!lines.length) return null;
  return (
    <ul className="shortages" aria-label={words.shortages} data-testid="survival-alarms">
      {lines.map(({ supply, tone, at, who }) => (
        <li key={supply} data-supply={supply} data-tone={tone}>
          {ICON[supply] ? <ResourceIcon resource={ICON[supply]} size={20} decorative /> : <UtensilsCrossed size={18} aria-hidden />}
          <strong>{words.supply[supply]}</strong>
          <span className="shortages__time"><Hourglass size={14} aria-hidden /> {at === null ? words.empty
            : <time dateTime={new Date(at).toISOString()} title={formatDeadline(lang, at, false)}>
              {words.left(remainingPair(at - now, scale, lang))}</time>}</span>
          <span className="shortages__who">{who}</span>
        </li>
      ))}
    </ul>
  );
}
