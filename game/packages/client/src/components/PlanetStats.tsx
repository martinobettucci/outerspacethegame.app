/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.51, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck”, §P2.pop and §P2 “Stats planète”; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2/§3.4; docs/DESIGN_SYSTEM_APP.md §5.1. */
/**
 * Planet operations ledger — demographic pyramid, employment, natality,
 * survival alarms, net resource flows and per-unit efficiency (GB §10).
 * Every value is projected by the authoritative server.
 */
import {
  Activity,
  BarChart3,
  Baby,
  HeartPulse,
  TrendingDown,
  Users,
  X,
} from 'lucide-react';
import { ALL_RESOURCE_IDS, CLOCK_PEOPLES, efficiency, LIVING, people, PEOPLES } from '@atg/shared';
import { createPortal } from 'react-dom';
import type { PlanetDetail } from '../api.js';
import { colonyLabels } from '../i18n/colonyLabels';
import { formatPeople, formatWatch } from '../i18n/displayUnits';
import { resourceName } from '../i18n/terms';
import { levelMark, recipeName, term } from '../i18n/catalogue';
import type { TextCatalogue } from '../i18n/en';
import { textFor, useLanguage } from '../i18n/language';
import { ResourceInline } from './InventoryVisuals.tsx';
import { ColonyPeoples, countsOf, weight } from './ColonyPeoples';
import { peopleLabels } from '../i18n/peopleLabels';
import { StorageCurve } from './StorageCurve';
import { ToneIcon } from './SurfaceNotes';
import { useDialogFocus } from './useDialogFocus.ts';
import '../styles/station-windows.css';
import { routeValue } from '../i18n/issuedNames';

function statusTone(status: string): 'success' | 'warning' | 'danger' {
  if (status === 'active') return 'success';
  if (status === 'demolishing') return 'danger';
  return 'warning';
}

type Forecast = NonNullable<
  PlanetDetail['survivalForecasts']['water']
>;

/** @spec docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4
 * A running death clock starts at a stock-out that already happened. */
export const stockOutLabel = (state: Forecast['state'], text: TextCatalogue) =>
  state === 'countdown' ? text.planet.statsDrySince : text.planet.statsDryAt;

function forecastTone(
  forecast: Forecast,
): 'success' | 'warning' | 'danger' {
  if (forecast.state === 'stable') return 'success';
  if (forecast.state === 'countdown' || forecast.instantDeath) return 'danger';
  return 'warning';
}

export function PlanetStats({
  planet,
  lang: selectedLanguage,
  onClose,
  onOrdered,
}: {
  planet: PlanetDetail;
  lang?: 'en' | 'fr';
  onClose: () => void;
  /** Read the world again after an order given here. */
  onOrdered?: () => unknown;
}) {
  const activeLanguage = useLanguage();
  const lang = selectedLanguage ?? activeLanguage;
  const t = textFor(lang);
  const NUMBER = new Intl.NumberFormat(lang==='fr'?'fr-FR':'en-US', { maximumFractionDigits: 1 });

  function percent(value: number, digits = 0): string {
    return `${routeValue(value * 100, lang, digits)}%`;
  }

  function dateLabel(value: string | null): string {
    return value ? formatWatch(lang, Date.parse(value), false) : t.planet.statsStable;
  }

  function signed(value: number): string {
    // A small world eats kilograms: they must not read as nothing.
    if (Math.abs(value) >= 0.00005 && Math.abs(value) < 0.05) return `${value > 0 ? '+' : '-'}${weight(lang, Math.abs(value))}`;
    const rounded = Math.abs(value) < 0.05 ? 0 : value;
    return `${rounded > 0 ? '+' : ''}${NUMBER.format(rounded)}`;
  }

  /** Who dies with this reserve, on a world where not everybody does. */
  function lostPeoples(family: Forecast['family']): string {
    const here = PEOPLES.filter((who) => countsOf(planet.peoples.counts)[who] > 0);
    const lost = here.filter((who) => (family === 'oxygen' ? LIVING : CLOCK_PEOPLES[family]).includes(who));
    return lost.length < here.length ? ` · ${lost.map((who) => peopleLabels[lang].names[who]).join(', ')}` : '';
  }

  function limitingLabel(limiting: string | null): string {
    if (!limiting) return '—';
    if (limiting.startsWith('input:')) {
      return `${t.planet.inputStarved} ${resourceName(lang,limiting.slice(6))}`;
    }
    return t.planet.limiting[limiting] ?? limiting;
  }
  // Growth uses a neutral factor when nobody works. It is not a measured shift.
  const working = planet.demographics.employedActives > 0;
  const dialogRef = useDialogFocus(onClose);
  const populationPct = Math.min(
    100,
    Math.max(0, (planet.population / planet.popCap) * 100),
  );
  const pyramid = [
    {
      key: 'children',
      label: t.planet.statsChildren,
      value: planet.pyramid.children,
    },
    {
      key: 'actives',
      label: t.planet.statsActives,
      value: planet.pyramid.actives,
    },
    {
      key: 'seniors',
      label: t.planet.statsSeniors,
      value: planet.pyramid.seniors,
    },
  ] as const;
  const forecasts = Object.values(planet.survivalForecasts).filter(
    (entry): entry is Forecast => entry !== null,
  );
  const netRows = ALL_RESOURCE_IDS.map((resource) => [
    resource,
    planet.stock[resource] ?? { amount: 0, ratePerDay: 0 },
  ] as const);

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={t.planet.statsPage}
      aria-modal="true"
      tabIndex={-1}
      className="hw-window-layer"
    >
      <div className="hw-window ls-stats-modal">
        <header className="hw-window__header">
          <BarChart3 size={22} aria-hidden />
          <div className="hw-window__name">
            <small>{t.planet.statsLedgerKicker}</small>
            <h3>
              {t.planet.statsPage} — {planet.name}
            </h3>
            <p>{t.planet.statsLedgerHint}</p>
          </div>
          <button type="button" className="hw-key" onClick={onClose} aria-label={t.planet.close}>
            <X size={18} aria-hidden />
          </button>
        </header>

        <div className="hw-window__glass ls-stats-content">
          <section
            className="ls-survival-grid"
            aria-label={t.planet.statsSurvivalAlarms}
            data-testid="survival-alarms"
          >
            {forecasts.map((forecast) => (
              <article
                key={forecast.family}
                className="ls-survival-alert"
                data-tone={forecastTone(forecast)}
              >
                <ToneIcon tone={forecastTone(forecast)} size={16} />
                <span className="ls-survival-alert__body">
                  <strong>
                    {t.planet.statsSurvival[forecast.family]} ·{' '}
                    {forecast.state === 'countdown'
                      ? t.planet.statsCountdown
                      : forecast.state === 'projected'
                        ? t.planet.statsProjected
                        : t.planet.statsStable}
                  </strong>
                  <span>
                    {NUMBER.format(forecast.amountT)} T ·{' '}
                    {signed(forecast.ratePerDay)} {t.planet.perDay}
                  </span>
                  {forecast.dryAt && (
                    <span>
                      {stockOutLabel(forecast.state, t)}{' '}
                      {dateLabel(forecast.dryAt)}
                    </span>
                  )}
                  {forecast.deathAt && (
                    <span className="ls-survival-alert__deadline">
                      {forecast.instantDeath
                        ? t.planet.statsInstantDeath
                        : t.planet.statsTotalLoss}{' '}
                      {dateLabel(forecast.deathAt)}{lostPeoples(forecast.family)}
                    </span>
                  )}
                </span>
              </article>
            ))}
          </section>

          <section className="ls-stats-summary">
            <article className="hw-block">
              <span className="hw-block__title">
                <Users size={14} aria-hidden /> {t.planet.population}
              </span>
              <strong className="ls-stat-tile__value">
                {formatPeople(lang, planet.population)}
              </strong>
              <span className="ls-stat-tile__meta">
                {formatPeople(lang, planet.popCap)} {t.planet.statsCapacity}
              </span>
              <span className="hw-gauge" aria-hidden="true">
                <span style={{ width: `${populationPct}%` }} />
              </span>
            </article>

            <article className="hw-block" data-testid="population-pyramid">
              <div className="hw-block__title">
                <Baby size={14} aria-hidden /> {t.planet.statsPyramid}
              </div>
              <div className="ls-pyramid">
                {pyramid.map((row) => {
                  const share =
                    planet.population > 0 ? row.value / planet.population : 0;
                  return (
                    <div className="ls-pyramid__row" key={row.key}>
                      <span>{row.label}</span>
                      <span className="hw-gauge" aria-hidden="true">
                        <span style={{ width: `${share * 100}%` }} />
                      </span>
                      <strong>{formatPeople(lang, row.value)}</strong>
                      <small>{percent(share)}</small>
                    </div>
                  );
                })}
              </div>
              <p className="ls-window-note">
                {t.planet.statsConsumingIdle}:{' '}
                <strong>
                  {percent(planet.demographics.consumingIdleShare, 1)}
                </strong>
              </p>
            </article>

            <StorageCurve storage={planet} lang={lang} />
          </section>

          <ColonyPeoples planet={planet} onOrdered={onOrdered} />

          <section className="ls-demographic-grid">
            <article className="hw-block" data-testid="employment-stats">
              <div className="hw-block__title">
                <Activity size={14} aria-hidden /> {t.planet.statsEmployment}
              </div>
              <dl className="ls-factor-list">
                <div>
                  <dt>{t.planet.statsEmployed}</dt>
                  <dd>
                    {formatPeople(lang, planet.demographics.employedActives)} /{' '}
                    {formatPeople(lang, planet.pyramid.actives)} ·{' '}
                    {percent(planet.demographics.employmentRate, 1)}
                  </dd>
                </div>
                <div
                  data-tone={
                    planet.demographics.unemploymentRate > 0.07
                      ? 'danger'
                      : 'success'
                  }
                >
                  <dt>{t.planet.statsUnemployment}</dt>
                  <dd>{percent(planet.demographics.unemploymentRate, 1)}</dd>
                </div>
                <div>
                  <dt>{t.planet.statsMeanEfficiency}</dt>
                  <dd>
                    {working
                      ? percent(planet.demographics.meanEfficiency, 1)
                      : colonyLabels[lang].noShifts}
                  </dd>
                </div>
              </dl>
            </article>

            <article className="hw-block" data-testid="clinic-effect">
              <div className="hw-block__title">
                <HeartPulse size={14} aria-hidden /> {t.planet.statsHealth}
              </div>
              <dl className="ls-factor-list">
                <div>
                  <dt>{t.planet.statsIllnessRaw}</dt>
                  <dd>{percent(planet.illness, 1)}</dd>
                </div>
                <div>
                  <dt>{t.planet.statsClinic}</dt>
                  <dd>
                    {levelMark(lang, planet.demographics.clinicLevel)} · −
                    {percent(planet.demographics.clinicReduction, 0)}
                  </dd>
                </div>
                <div>
                  <dt>{t.planet.statsIllnessEffective}</dt>
                  <dd>{percent(planet.demographics.effectiveIllness, 1)}</dd>
                </div>
              </dl>
            </article>

            <article className="hw-block">
              <div className="hw-block__title">
                <Baby size={14} aria-hidden /> {t.planet.statsNatality}
              </div>
              <dl className="ls-factor-list">
                <div>
                  <dt>{t.planet.statsResidential}</dt>
                  <dd>{levelMark(lang, planet.demographics.residentialLevel)}</dd>
                </div>
                <div>
                  <dt>Ē / M_eff</dt>
                  <dd>
                    {working ? routeValue(planet.demographics.meanEfficiency, lang, 3) : '—'} /{' '}
                    {routeValue(planet.demographics.efficiencyModulator, lang, 3)}
                  </dd>
                </div>
                <div>
                  <dt>M_life / M_growth</dt>
                  <dd>
                    {routeValue(planet.demographics.lifeModulator, lang, 3)} /{' '}
                    {routeValue(planet.demographics.growthModulator, lang, 3)}
                  </dd>
                </div>
                <div>
                  <dt>{t.planet.statsBirths}</dt>
                  <dd>
                    {people(planet.demographics.birthsPerDay, lang, 1)}{' '}
                    {t.planet.perDay}
                  </dd>
                </div>
              </dl>
            </article>
          </section>

          <section className="hw-block" data-testid="net-production">
            <div className="hw-block__title">
              <TrendingDown size={14} aria-hidden />{' '}
              {t.planet.statsNetProduction}
            </div>
            <p className="ls-window-note">
              {t.planet.statsNetProductionHint}
            </p>
            <div className="ls-net-grid">
              {netRows.map(([resource, flow]) => (
                <div className="ls-net-row" key={resource}>
                  <ResourceInline resource={resource} size={15} />
                  <span>{NUMBER.format(flow.amount)} T</span>
                  <strong data-tone={flow.ratePerDay < 0 ? 'danger' : 'success'}>
                    {signed(flow.ratePerDay)} {t.planet.perDay}
                  </strong>
                </div>
              ))}
            </div>
          </section>

          <section className="hw-block">
            <div className="hw-block__title">
              <Activity size={14} aria-hidden /> {t.planet.statsUnits}
            </div>
            <table className="ls-data-table">
              <thead>
                <tr>
                  <th scope="col">{t.planet.statsUnit}</th>
                  <th scope="col">{t.planet.statsLevel}</th>
                  <th scope="col">{t.planet.statsStatus}</th>
                  <th scope="col" className="ls-data-table__number">
                    {t.planet.statsJobs}
                  </th>
                  <th scope="col" className="ls-data-table__number">
                    {t.planet.statsU}
                  </th>
                  <th scope="col" className="ls-data-table__number">
                    {t.planet.statsE}
                  </th>
                  <th scope="col" className="ls-data-table__number">
                    {t.planet.statsRate}
                  </th>
                  <th scope="col">{t.planet.statsLimiting}</th>
                </tr>
              </thead>
              <tbody>
                {planet.buildings.map((building) => (
                  <tr key={building.id}>
                    <td className="ls-data-table__unit">
                      {term(lang, building.key)}
                      {building.recipe ? ` · ${recipeName(lang, building.recipe)}` : ''}
                    </td>
                    <td>{levelMark(lang, building.level)}</td>
                    <td>
                      <span
                        className="ls-table-status"
                        data-tone={statusTone(building.status)}
                      >
                        {term(lang, building.status)}
                      </span>
                    </td>
                    <td className="ls-data-table__number">
                      {formatPeople(lang, building.workforce)} /{' '}
                      {formatPeople(lang, building.workforceOptimal)}
                    </td>
                    <td className="ls-data-table__number">
                      {building.workforceU !== null
                        ? percent(building.workforceU)
                        : '—'}
                    </td>
                    <td className="ls-data-table__number">
                      {building.workforceU !== null
                        ? percent(efficiency(building.workforceU))
                        : '—'}
                    </td>
                    <td className="ls-data-table__number">
                      {building.effBatchesPerDay !== null
                        ? `${NUMBER.format(building.effBatchesPerDay)}${t.planet.perDay}`
                        : t.planet.statsService}
                    </td>
                    <td>
                      {limitingLabel(building.limiting)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}
