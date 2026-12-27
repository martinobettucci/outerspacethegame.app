/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.151.1 | docs/MANUAL_PLAN.md §10.125.1 */
import { Pause, Play, Sun, Wind } from 'lucide-react';
import {
  GENERATOR_CELLS, SOLAR_HOURS, UNIT_UPKEEP_CELLS_PER_DAY, generatorOutput,
  type GeneratorKey, type PowerSiteSummary, type PowerSummary, type PowerReading, type Language, type PowerForecast, type PowerPeriod,
} from '@atg/shared';
import { HelpMark } from '../codex/help';
import { levelMark, titleTerm } from '../i18n/catalogue';
import { formatDuration } from '../i18n/displayUnits';
import { powerLabels, powerNumber, powerShare } from '../i18n/powerLabels';
import { skyLabels } from '../i18n/skyLabels';
import './generatorReadings.css';

type Frame = { power: PowerSummary; lang: Language };
const instrument = { solar_field: Sun, wind_turbine: Wind };
const values = (reading: PowerReading, lang: Language) =>
  [reading.now, reading.average, reading.units].map(value => powerNumber(value, lang));

export function GeneratorCard({ id, kind, power, lang }: Frame & { id?: string; kind: GeneratorKey }) {
  const copy = powerLabels[lang];
  const reading = power.preview[kind], numbers = values(reading, lang);
  const label = copy.preview(numbers[0]!, numbers[1]!, numbers[2]!);
  return (
    <dl id={id} className="sky-yield" data-preview-power={kind} aria-label={label} title={label}>
      {numbers.map((value, i) => <div key={i}><dt>{copy.compact[i]}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

function Comparison({ sites, lang, levels }: { lang: Language; sites: PowerSiteSummary[]; levels?: boolean }) {
  const copy = powerLabels[lang];
  return (
    <table className="sky-output">
      <thead><tr><th scope="col">{copy.unit}</th>
        {copy.fields.map(f => <th key={f} scope="col">{f}</th>)}
      </tr></thead>
      <tbody>{sites.map(site => {
        const { key, level, reading } = site;
        return (
          <tr key={site.buildingId + level} data-output={key}>
            <th scope="row">{!levels && titleTerm(lang, key) + ' '}{levelMark(lang, level)}</th>
            {values(reading, lang).map((value, i) => <td key={i}>{value}</td>)}
          </tr>
        );
      })}</tbody>
    </table>
  );
}

export function GeneratorPanel({ site, lang, onRun }: {
  site: PowerSiteSummary; lang: Language; onRun?: (pct: 0 | 100) => void;
}) {
  const { level, key, stop } = site;
  const copy = powerLabels[lang], Icon = instrument[key];
  const weather = skyLabels[lang].weather[site.weather];
  const { reasons } = site.reading;
  const rows = [site];
  if (site.next) rows.push({ ...site, reading: site.next, level: level === 1 ? 2 : 3 });
  const halted = stop === 'paused';
  const Switch = halted ? Play : Pause;
  return (
    <section className="ls-section sky-machine" aria-label={copy.now} data-generator={key}>
      <div className="ls-section-heading"><Icon size={16} aria-hidden />{copy.now}<HelpMark topic="power" /></div>
      <Comparison sites={rows} levels lang={lang} />
      {reasons.stop && <strong role="status">{copy.reasons[reasons.stop]}</strong>}
      <p>{copy.max} · <b>{powerNumber(GENERATOR_CELLS[level - 1]!, lang)} {copy.unit}</b></p>
      {key === 'solar_field' && <p>{copy.sunlight(formatDuration(lang, site.sunMinutes * 60, 'short'),
        formatDuration(lang, SOLAR_HOURS * 3600, 'short'), powerShare(reasons.sun, lang))}</p>}
      <p>{key === 'solar_field' ? copy.sky(weather, powerShare(reasons.cover, lang))
        : copy.wind(weather, powerShare(reasons.wind, lang))}</p>
      <small>{copy.average} {copy.units(powerNumber(UNIT_UPKEEP_CELLS_PER_DAY, lang))}</small>
      {onRun && <button type="button" className="ls-button ls-button--block" onClick={() => onRun(halted ? 100 : 0)}>
        <Switch size={14} aria-hidden />{halted ? copy.start : copy.stop}
      </button>}
    </section>
  );
}

export function GeneratorStats({ power, lang }: Frame) {
  if (!power.sites.length) return null;
  const copy = powerLabels[lang];
  return <section className="hw-block sky-machine" aria-label={copy.heading}>
    <h3 className="hw-block__title">{copy.heading}</h3>
    <Comparison sites={power.sites} lang={lang} />
    <small>{copy.average} {copy.units(powerNumber(UNIT_UPKEEP_CELLS_PER_DAY, lang))}</small>
  </section>;
}

export function SpellOutput({ period, power, lang }: { period: PowerPeriod; power: PowerForecast; lang: Language }) {
  return <div className="sky-spell-rate">
    {power.sites.map(({ key, level, stop }) => {
      const Icon = instrument[key];
      return <div key={key} data-output={key}>
        <Icon size={14} aria-hidden /><span>{titleTerm(lang, key)}
          {key === 'wind_turbine' && <small>{powerLabels[lang].windSpeed(powerShare(period.windSpeed, lang))}</small>}
        </span>
        <b>{powerNumber(generatorOutput[key](level, period, stop), lang)}</b>
      </div>;
    })}
  </div>;
}
