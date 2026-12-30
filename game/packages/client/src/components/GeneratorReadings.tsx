/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.151.1 | docs/MANUAL_PLAN.md §10.125.1 */
import { Pause, Play, Sun, Wind } from 'lucide-react';
import {
  GENERATOR_CELLS, SOLAR_HOURS, UNIT_UPKEEP_CELLS_PER_DAY, generatorOutput,
  type GeneratorKey, type PowerSiteSummary, type PowerSummary, type PowerReading, type Language, type PowerForecast, type PowerPeriod,
} from '@atg/shared';
import { levelMark, titleTerm } from '../i18n/catalogue';
import { formatDuration } from '../i18n/displayUnits';
import { powerLabels, powerNumber, powerShare } from '../i18n/powerLabels';
import { skyLabels } from '../i18n/skyLabels';
import { PanelBlock } from './panel/PanelBlock';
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

function Comparison({ sites, lang }: { lang: Language; sites: PowerSiteSummary[] }) {
  const copy = powerLabels[lang];
  return (
    <table className="sky-output">
      <thead><tr><th scope="col">{copy.unit}</th>
        {copy.fields.map(f => <th key={f} scope="col">{f}</th>)}
      </tr></thead>
      <tbody>{sites.map(({ buildingId, key, level, reading }) => (
        <tr key={buildingId + level} data-output={key}>
          <th scope="row">{levelMark(lang, level)}</th>
          {values(reading, lang).map((value, i) => <td key={i}>{value}</td>)}
        </tr>
      ))}</tbody>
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
  // What holds the machine under its full output. A share of 100 % says nothing.
  const limits: [string, number][] = key === 'solar_field' ? [
    [copy.sunlight(formatDuration(lang, site.sunMinutes * 60, 'short'), formatDuration(lang, SOLAR_HOURS * 3600, 'short')), reasons.sun],
    [weather, reasons.cover],
  ] : [[weather, reasons.wind]];
  const halted = stop === 'paused';
  const Switch = halted ? Play : Pause;
  return (
    <PanelBlock id="power" icon={Icon} open help="power" target="power" warn={!!stop && !halted}
      figure={powerNumber(site.reading.now, lang) + ' ' + copy.unit}>
      <div className="sky-machine" data-generator={key}>
      <Comparison sites={rows} lang={lang} />
      {reasons.stop && <strong role="status">{copy.reasons[reasons.stop]}</strong>}
      <dl className="sky-machine__limits">
        <div><dt>{copy.max}</dt><dd>{powerNumber(GENERATOR_CELLS[level - 1]!, lang)}</dd></div>
        {limits.map(([name, share]) => (
          <div key={name}><dt>{name}</dt>{share < 1 && <dd>× {powerShare(share, lang)}</dd>}</div>
        ))}
      </dl>
      <small>{copy.units(powerNumber(UNIT_UPKEEP_CELLS_PER_DAY, lang))}</small>
      {onRun && <button type="button" className="ls-button ls-button--block" data-use-key onClick={() => onRun(halted ? 100 : 0)}>
        <Switch size={14} aria-hidden />{halted ? copy.start : copy.stop}
      </button>}
      </div>
    </PanelBlock>
  );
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
