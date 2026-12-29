/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/DESIGN_SYSTEM_APP.md §14.150 | docs/MANUAL_PLAN.md §10.128 */
/** What a food is worth for each people, and whom it feeds best. The figures are
 * those of the one shared table (`shared/src/meals.ts`). */
import { afterSchool, bestFed, DINERS, FOOD_VALUE, mealDays, type Diner, type FoodId } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { mealWords } from '../i18n/mealWords';
import { peopleLabels } from '../i18n/peopleLabels';
import { percentText } from '../i18n/tradeLabels';
import type { Language } from '../i18n/terms';
import { PEOPLE_ICONS } from './peopleIcons';
import './foodValue.css';

/** The value of a tonne of this food for a people, as a share of a real meal. */
export const foodShare = (lang: Language, food: FoodId, diner: Diner) => percentText(lang, FOOD_VALUE[food][diner] * 100);

/** Game days before one of the peoples of a world lacks a part of its real
 * meals. Null when it never happens at the current flows. */
export function foodDays(world: Pick<PlanetDetail, 'stock' | 'table'>): number | null {
  const stock = Object.fromEntries(Object.entries(world.stock).map(([key, line]) => [key, line.amount]));
  const days = mealDays(afterSchool(stock, world.table.training), world.table.needs, world.table.arrivals, world.table.guests);
  return Number.isFinite(days) ? days : null;
}

export function FoodValue({ food, lang }: { food: FoodId; lang: Language }) {
  const words = mealWords[lang], best = bestFed(food);
  return (
    <span className="food-value" data-food={food}>
      <span className="food-value__best">{best ? words.best[best] : words.both}</span>
      {/* One figure when the two peoples get the same. */}
      {!best && <b className="food-value__share">{foodShare(lang, food, 'human')}</b>}
      {best && DINERS.map((diner) => {
        const Icon = PEOPLE_ICONS[diner];
        return (
          <span key={diner} className="food-value__share" data-best={best === diner || undefined}>
            <Icon size={13} aria-hidden /> {peopleLabels[lang].names[diner]} <b>{foodShare(lang, food, diner)}</b>
          </span>
        );
      })}
    </span>
  );
}
