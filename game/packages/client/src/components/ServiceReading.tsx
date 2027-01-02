/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** What the crew of a building without a recipe leaves of its service. The
 * server gives the crew and the rate; the rules shared with it give the figures. */
import {
  BASE_STORAGE_ALLOWANCE_T, SERVICE_EFFECTS, SHIP_RETRIEVE_HOURS, crewDayLimitT, hasLivingResidents, isService,
  probeStartsPerDay, quayWaitHours, telescopeRangePc, type AgeMovements,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { InnerHelpMark } from '../codex/help';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { colonyLabels } from '../i18n/colonyLabels';
import { formatMetric, formatPeople } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { dailyFigure } from './PeopleFlow';
import { useLanguage as usePanelLanguage } from '../i18n/session';

const HULL_SIZES = ['s', 'm', 'l'] as const;
type World = Pick<PlanetDetail, 'size' | 'buildings'> & Partial<Pick<PlanetDetail, 'ageForecast'>>;

export function ServiceReading({ building, world, postedStandby }: { building: PlanetBuilding; world?: World; postedStandby?: number }) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const scale = useTimeBasis();
  if (building.status !== 'active' || !isService(building.key)) return null;
  const effect = SERVICE_EFFECTS[building.key];
  const census = world?.ageForecast?.points[0]?.residents;
  const living = !census || hasLivingResidents(census);
  const title = !living && (effect === 'births' || effect === 'care') ? legends.serviceReading : legends.servicePace[effect];
  const { service } = building;
  // The setting says that a crew changes nothing here.
  if (!service || effect === 'none') return null;
  const { rate, present, needed } = service;
  const effective = service.effective ?? rate;
  // One reading per line: the game, then the wall clock.
  const hours = (h: number) => durationPair(h * 3_600_000, scale, lang).replace(' · ', '\n');
  const standing = world?.buildings.filter((b) => b.key === building.key && b.status === 'active').length ?? 1;
  // Too little to print is nobody.
  const asleep = postedStandby ?? (service.standby >= 0.05 ? service.standby : 0);
  // A complete team can count for a little less on its first day.
  const manned = !asleep && standing === 1 && building.workforce >= needed;
  const short = rate < 1 - 1e-9 && !manned;
  const limit = world && crewDayLimitT(BASE_STORAGE_ALLOWANCE_T[world.size], rate);
  // Those who have children on this world. The Forged are built, not born.
  const births = (day: AgeMovements): [string, string][] => (['human', 'vess'] as const).filter((who) => day[who].born > 0)
    .map((who) => [legends.birthsOf(peopleLabels[lang].names[who]), dailyFigure(lang, day[who].born)]);
  const rows: [string, string][] =
    effect === 'range' ? [[legends.scopeRange, formatMetric(lang, telescopeRangePc(building.level, effective), 'pc', effective === rate ? 0 : 2)]]
    : effect === 'starts' ? [[legends.probeStarts, String(probeStartsPerDay(building.level, rate))]]
    // A wait and a limit are what a short crew costs: a complete one has neither.
    : effect === 'quay' ? (rate < 1 - 1e-9 ? HULL_SIZES : []).map((size) => [legends.quayWait(size.toUpperCase()), hours(quayWaitHours(size, rate))])
    : effect === 'retrieval' ? HULL_SIZES.map((size) => [legends.hullOut(size.toUpperCase()), hours(SHIP_RETRIEVE_HOURS[size] / effective)])
    : building.key === 'market' ? (limit ? [[legends.pairDay, formatMetric(lang, limit, 'T', 0)]] : [])
    : effect === 'births' && living && world?.ageForecast ? births(world.ageForecast.movements)
    : effect === 'works' ? [[legends.workTime, '× ' + formatMetric(lang, 1 / effective, '', 2)]]
    : [];
  return (
    <section className="service-reading" data-short={short} aria-label={legends.serviceReading}>
      <div className="ls-help-row">
        <strong>{title}</strong>
        <InnerHelpMark topic="service" />
      </div>
      <dl>
        <dt>{legends.servicePaceLabel}</dt>
        <dd data-low={short}>{formatMetric(lang, Math.floor(rate * 100 + 1e-6), '%', 0)}</dd>
        {/* The staff setting below gives the crew and the best one: only sleepers or a second building tell more. */}
        {((postedStandby === undefined && asleep > 0) || standing > 1) && <><dt>{legends.crewPresent}</dt>
          <dd>{formatPeople(lang, Math.floor(present * 10 + 1e-6) / 10, 1)} / {formatPeople(lang, needed)}</dd></>}
        {rows.map(([label, value]) => [<dt key={label}>{label}</dt>, <dd key={label + '='}>{value}</dd>])}
      </dl>
      {postedStandby === undefined && asleep > 0 && <small>{legends.teamStandby(formatPeople(lang, Math.round(asleep * 10) / 10, 1),
        service.lacks.map((lack) => !living && lack === 'water' ? legends.coolant : legends.standbyLacks[lack]).join(legends.and))}</small>}
      {manned && rate < 1 - 1e-9 && <small>{legends.teamSettling}</small>}
    </section>
  );
}
