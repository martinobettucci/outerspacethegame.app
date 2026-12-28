/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
import { formatDeadline } from '../i18n/devClock';
import { crewWords } from '../i18n/construction';
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { BirthSplit, dailyFigure, ForgedNotice, ForgedSplit, worldForged } from './ForgedReading';
import { PopulationAges } from './PopulationAges';
/** @spec docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §§14.129, 14.150 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/DESIGN_SYSTEM_APP.md §§14.5, 14.129 | docs/MANUAL_PLAN.md §10.111 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.51, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck”, §P2.pop and §P2 “Stats planète”; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2/§3.4; docs/DESIGN_SYSTEM_APP.md §5.1. */
/**
 * Planet operations ledger (GB §10): survival alarms, then three tabs. Resources
 * with what makes and what uses them, population, and work by building.
 * Every value is projected by the authoritative server.
 */
import {
  Activity,
  BarChart3,
  Baby,
  HeartPulse,
  Package,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { teamRemedy } from '../i18n/noTeam';
import { freePosts, SupplyAdvice } from './teamWatch';
import { GeneratorStats } from './GeneratorReadings';
import { powerNumber, powerLabels } from '../i18n/powerLabels';
import { isGenerator, runsAlone, clockPeoples, DINERS, efficiency, industryEfficiency, LIVING, people, PEOPLES, percentSign, type People } from '@atg/shared';
import { createPortal } from 'react-dom';
import type { PlanetDetail } from '../api.js';
import { colonyLabels } from '../i18n/colonyLabels';
import { formatPeople } from '../i18n/displayUnits';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { percentText } from '../i18n/tradeLabels';
import { levelMark, recipeName, term } from '../i18n/catalogue';
import type { TextCatalogue } from '../i18n/en';
import { textFor, useLanguage } from '../i18n/language';
import { GENERIC_MINE } from '@atg/shared';
import { MineOutputs } from './GenericMine';
import { siteName } from '../i18n/genericMine';
import { limitingText, ResourceLedger } from './ResourceLedger';
import { WindowTabs } from './WindowTabs';
import { ColonyPeoples, countsOf, weight } from './ColonyPeoples';
import { SchoolForecast } from './SchoolReview';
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

// Waiting hands remain on site but only running crews count as employed.
function hasBuildingShift(d: PlanetDetail['demographics']) {
  if (d.onShift !== undefined) return d.onShift > 0;
  return d.employedActives > (d.onWorks ?? 0) - (d.waitingOnWorks ?? 0);
}

type Forecast = NonNullable<
  PlanetDetail['survivalForecasts']['water']
>;

/** @spec docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4
 * A running death clock starts at a stock-out that already happened. */
export const stockOutLabel = (state: Forecast['state'], text: TextCatalogue) =>
  state === 'countdown' ? text.planet.statsDrySince : text.planet.statsDryAt;

export function forecastTone(
  forecast: Forecast,
): 'success' | 'warning' | 'danger' {
  if (forecast.state === 'stable') return 'success';
  if (forecast.state === 'countdown' || (forecast.instantDeath && forecast.deathAt)) return 'danger';
  return 'warning';
}

/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §3.4
 * The factors of births in words: what each one changes, never a bare modulator. */
export function birthRows(demographics: PlanetDetail['demographics'], lang: 'en' | 'fr'): [string, string][] {
  const words = ledgerLabels[lang].births;
  const change = (modulator: number) => {
    const points = Math.round((modulator - 1) * 1000) / 10, size = Math.abs(points);
    if (size === 0) return words.same;
    return words.change(`${points > 0 ? '+' : '−'}${percentText(lang, size, Number.isInteger(size) ? 0 : 1)}`);
  };
  // Growth takes a neutral factor when nobody works: it is not a measured shift.
  const share = Math.round(demographics.meanEfficiency * 1000) / 10;
  return [
    [hasBuildingShift(demographics) ? words.efficiency(percentText(lang, share, Number.isInteger(share) ? 0 : 1))
      : words.nobody, change(demographics.efficiencyModulator)],
    [words.local, change(demographics.lifeModulator)],
    [words.both, change(demographics.growthModulator)],
  ];
}

/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 */
export function clinicText(reduction: number, lang: 'en' | 'fr'): string {
  const points = Math.round(reduction * 100);
  return points > 0 ? `−${percentText(lang, points)}` : ledgerLabels[lang].births.noReduction;
}

export function PlanetStats({
  planet,
  lang: selectedLanguage,
  onClose,
  onOrdered,
  onWorkshop,
}: {
  planet: PlanetDetail;
  lang?: 'en' | 'fr';
  onClose: () => void;
  /** Read the world again after an order given here. */
  onOrdered?: () => unknown;
  onWorkshop?: () => void;
}) {
  const activeLanguage = useLanguage();
  const lang = selectedLanguage ?? activeLanguage;
  const t = textFor(lang);
  const words = ledgerLabels[lang];
  const [tab, setTab] = useState<'resources' | 'population' | 'work'>('resources');
  const NUMBER = new Intl.NumberFormat(lang==='fr'?'fr-FR':'en-US', { maximumFractionDigits: 1 });

  function percent(value: number, digits = 0): string {
    return `${routeValue(value * 100, lang, digits)}${percentSign(lang)}`;
  }

  function dateLabel(value: string | null): string {
    return value ? formatDeadline(lang, Date.parse(value), false) : t.planet.statsStable;
  }

  function signed(value: number): string {
    // A small world eats kilograms: they must not read as nothing.
    if (Math.abs(value) >= 0.00005 && Math.abs(value) < 0.05) return `${value > 0 ? '+' : '-'}${weight(lang, Math.abs(value))}`;
    const rounded = Math.abs(value) < 0.05 ? 0 : value;
    return `${rounded > 0 ? '+' : ''}${NUMBER.format(rounded)}`;
  }

  // Those who miss a part of their meals today, or everyone who eats when the
  // count has not begun: the table decides who goes hungry on that day.
  const starving = clockPeoples('food', planet.peoples.needs, { meals: planet.peoples.table.served });
  const hungry: readonly People[] = starving.length ? starving : DINERS;

  /** Who dies with this reserve, on a world where not everybody does. */
  function lostPeoples(family: Forecast['family']): string {
    const here = PEOPLES.filter((who) => countsOf(planet.peoples.counts)[who] > 0);
    const lost = here.filter((who) => (family === 'oxygen' ? LIVING : family === 'food' ? hungry : clockPeoples(family, planet.peoples.needs, { meals: planet.peoples.table.served })).includes(who));
    return lost.length < here.length ? ` · ${lost.map((who) => peopleLabels[lang].names[who]).join(', ')}` : '';
  }

  // Growth uses a neutral factor when nobody works. It is not a measured shift.
  const working = hasBuildingShift(planet.demographics);
  const dialogRef = useDialogFocus(onClose);
  const populationPct = Math.min(
    100,
    Math.max(0, (planet.population / planet.popCap) * 100),
  );
  const census = planet.ageForecast.points[0]!.residents;
  const forged = worldForged(planet);
  const hasForged = forged.actives + forged.seniors > 0;
  const pyramid = [
    {
      key: 'children',
      label: t.planet.statsChildren,
      value: census.human.children + census.vess.children,
    },
    {
      key: 'actives',
      label: t.planet.statsActives,
      value: census.human.actives + census.vess.actives,
    },
    {
      key: 'seniors',
      label: t.planet.statsSeniors,
      value: census.human.seniors + census.vess.seniors,
    },
  ] as const;
  const forecasts = Object.values(planet.survivalForecasts).filter(
    (entry): entry is Forecast => entry !== null,
  );
  const powerRate = (id: string) => {
    const source = planet.power?.sites.find(s => s.buildingId === id);
    if (!source) return '—';
    return powerNumber(source.reading.now, lang) + ' ' + powerLabels[lang].unit;
  };
  const resources = (
    <>
      {planet.power && <GeneratorStats power={planet.power} lang={lang} />}
      <ResourceLedger world={planet} lang={lang} />
      <StorageCurve storage={planet} lang={lang} />
    </>
  );
  const workCounts = planet.demographics.onWorks != null && <>
    <div data-testid="on-works">
      <dt>{crewWords[lang].working}</dt>
      <dd>{formatPeople(lang, planet.demographics.onWorks)}</dd>
    </div>
    <div>
      <dt>{crewWords[lang].waitingCount}</dt>
      <dd>{formatPeople(lang, planet.demographics.waitingOnWorks ?? 0)}</dd>
    </div>
    <div>
      <dt>{crewWords[lang].free}</dt>
      <dd>{formatPeople(lang, planet.worksStore.freeWorkers ?? 0)}</dd>
    </div>
  </>;
  const population = (
    <>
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
          {workCounts && <dl className="ls-factor-list">{workCounts}</dl>}
        </article>

        <article className="hw-block" data-testid="population-pyramid">
          <div className="hw-block__title">
            <Baby size={14} aria-hidden /> {t.planet.statsPyramid}
          </div>
          {hasForged && <span className="ls-window-note">{peopleLabels[lang].chassis.living}</span>}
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
          {hasForged && <>
            <span className="hw-block__title">{peopleLabels[lang].names.forged}</span>
            <ForgedSplit lang={lang} counts={forged} share={percent(planet.population > 0
              ? (forged.actives + forged.seniors) / planet.population : 0)} />
          </>}
          <p className="ls-window-note">
            {t.planet.statsConsumingIdle}:{' '}
            <strong>
              {percent(planet.demographics.consumingIdleShare, 1)}
            </strong>
          </p>
        </article>
      </section>

      <ForgedNotice planet={planet} lang={lang} onWorkshop={onWorkshop} />
      <PopulationAges key={planet.id} forecast={planet.ageForecast} lang={lang} />
      <ColonyPeoples planet={planet} onOrdered={onOrdered} />

      <section className="ls-demographic-grid" data-cards="2">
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
                {levelMark(lang, planet.demographics.clinicLevel)} ·{' '}
                {clinicText(planet.demographics.clinicReduction, lang)}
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
            {birthRows(planet.demographics, lang).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            <div>
              <dt>{t.planet.statsBirths}</dt>
              <dd>
                {dailyFigure(lang, planet.demographics.birthsPerDay)}{' '}
                {t.planet.perDay}
              </dd>
            </div>
          </dl>
          <BirthSplit lang={lang} movements={planet.ageForecast.movements} />
        </article>
      </section>
    </>
  );
  const free = freePosts(planet);
  const work = (
    <>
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
          {workCounts}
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
                  {siteName(lang, building)}
                  {building.recipe && building.recipe !== GENERIC_MINE.recipe && building.works?.kind !== 'generic' ? ` · ${(building.lines?.map((line) => line.recipe) ?? [building.recipe]).map((recipe) => recipeName(lang, recipe)).join(', ')}` : ''}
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
                  {runsAlone(building.key) ? powerLabels[lang].alone :
                    formatPeople(lang, building.workforce) + ' / ' + formatPeople(lang, building.workforceOptimal)}
                </td>
                <td className="ls-data-table__number">
                  {building.workforceU !== null
                    ? percent(building.workforceU)
                    : '—'}
                </td>
                <td className="ls-data-table__number">
                  {building.workforceU !== null
                    ? percent((building.effBatchesPerDay !== null ? industryEfficiency : efficiency)(building.workforceU))
                    : '—'}
                </td>
                <td className="ls-data-table__number">
                  {isGenerator(building.key) ? powerRate(building.id) : building.effBatchesPerDay !== null
                    ? `${NUMBER.format(building.effBatchesPerDay)}${t.planet.perDay}`
                    : t.planet.statsService}
                </td>
                <td>
                  {building.lines && building.lines.length > 1 && building.status === 'active'
                    ? building.lines.map((line) => (
                      <span key={line.recipe} className="ls-data-table__line">{recipeName(lang, line.recipe)} · {limitingText(lang, line.limiting)}</span>
                    ))
                    : limitingText(lang, building.limiting)}
                  {building.limiting === 'no_team' && (
                    <span className="ls-data-table__line">{teamRemedy(lang, building.workforce, free)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {planet.buildings.filter(b => b.recipe === GENERIC_MINE.recipe).map(site =>
          <MineOutputs key={site.id} site={site} ledger={planet.ledger} lang={lang} />)}
      </section>
    </>
  );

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
                  <span className="ls-survival-alert__reading">
                    {NUMBER.format(forecast.amountT)} T ·{' '}
                    {signed(forecast.ratePerDay)} {t.planet.perDay}
                  </span>
                  {forecast.state !== 'stable' && <SupplyAdvice world={planet} family={forecast.family} lang={lang} />}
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

          <SchoolForecast planet={planet} lang={lang} />
          <WindowTabs label={words.tabs} open={tab} choose={setTab} tabs={[
            { key: 'resources', label: words.tab.resources, icon: Package, content: resources },
            { key: 'population', label: words.tab.population, icon: Users, content: population },
            { key: 'work', label: words.tab.work, icon: Activity, content: work },
          ]} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
