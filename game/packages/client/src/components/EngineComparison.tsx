/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/DESIGN_SYSTEM_APP.md §§14.10–14.12/14.54 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §5 */
import {
  ENGINE_TYPES,
  HULLS,
  engineTravel,
  type EngineType,
  type HullCategory,
  type HullSize,
} from '@atg/shared';
import { tankLabel, type L } from '../i18n/displayUnits';
import { engineLabels } from '../i18n/engineLabels';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage as usePanelLanguage } from '../i18n/session';

/** ×1.02 → "+2%", ×0.988 → "−1.2%", ×1 → "0%". French keeps a space before the sign. */
export function engineShift(multiplier: number, lang: L): string {
  const shift = Math.round((multiplier - 1) * 1000) / 10;
  return (shift > 0 ? '+' : shift < 0 ? '−' : '') + routeValue(Math.abs(shift), lang) + (lang === 'fr' ? '\u00a0%' : '%');
}

/** One line for a flight review. Null when the craft has no engine effect.
 * `speedApart` leaves the speed to a screen that reads it beside its speed figure. */
export function engineEffect(category: string, engine: string | null, lang: L, speedApart = false): string | null {
  if (!engine) return null;
  const travel = engineTravel(category, engine);
  if (travel.speed === 1 && travel.burn === 1 && travel.wear === 1) return null;
  const t = engineLabels[lang];
  return [
    tankLabel(lang, engine),
    ...(speedApart ? [] : [`${t.effectSpeed} ${engineShift(travel.speed, lang)}`]),
    `${t.effectBurn} ${engineShift(travel.burn, lang)}`,
    `${t.effectWear} ${engineShift(travel.wear, lang)}`,
  ].join(' · ');
}

/** The three engines side by side, before the player lays the keel or retools the yard. */
export function EngineComparison({
  category,
  size,
  engine,
  choosing = false,
}: {
  category: HullCategory;
  size: HullSize;
  engine?: EngineType;
  /** True where the order itself selects the engine. */
  choosing?: boolean;
}) {
  const lang = usePanelLanguage();
  const t = engineLabels[lang];
  const hull = HULLS[`${category}_${size}` as keyof typeof HULLS];
  if (!hull) return null;
  return (
    <div className="engine-comparison">
      <table aria-label={t.comparison}>
        <thead>
          <tr>
            <th scope="col">{t.engine}</th>
            <th scope="col">{t.speed} <small>{t.perDay}</small></th>
            <th scope="col">{t.burn} <small>{t.perPc}</small></th>
            <th scope="col">{t.wear} <small>{t.wearScope}</small></th>
          </tr>
        </thead>
        <tbody>
          {ENGINE_TYPES.map((type) => {
            const travel = engineTravel(category, type);
            return (
              <tr key={type} data-engine={type} aria-current={type === engine || undefined}>
                <th scope="row">
                  {tankLabel(lang, type)}
                  {type === engine && <small>{choosing ? t.chosen : t.fitted}</small>}
                </th>
                <td>{routeValue(hull.speedPcPerDay * travel.speed, lang, 2)}</td>
                <td>{routeValue(hull.burnUPerPc * travel.burn, lang, 3)}</td>
                <td>{engineShift(travel.wear, lang)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>{t.scope}</p>
    </div>
  );
}
