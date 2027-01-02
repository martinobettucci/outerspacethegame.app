/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { FORECAST_DAYS, forgedParts, headcount, PEOPLES, type AgeForecast, type People, type Pyramid } from '@atg/shared';
import { CalendarDays } from 'lucide-react';
import { useId, useState } from 'react';
import { ageLabels } from '../i18n/ageLabels';
import { formatPeople, type L } from '../i18n/displayUnits';
import { flowLabels } from '../i18n/flowLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { dailyFigure as figure } from './PeopleFlow';
import './populationAges.css';

/** From the bottom of a column to its top. */
const ages = ['actives', 'children', 'seniors'] as const;

function chartPoint(point: AgeForecast['points'][number]) {
  const { inService, wornOut } = forgedParts(point.residents.forged, point.forgedTotal);
  return { ...point, residents: { ...point.residents, forged: { children: 0, actives: inService, seniors: wornOut } } };
}
const totalLabel = (lang: L, n: number) => n >= 10 ? formatPeople(lang, n) : figure(lang, n);
const bandsOf = (who: People) => ages.filter(age => who !== 'forged' || age !== 'children');
const bandNames = (lang: L, who: People) => flowLabels[lang][who === 'forged' ? 'chassis' : 'ages'];

/** The columns to come. Today stands in the residents above and keeps only its shape here. */
export function PopulationAges({ forecast, lang }: { forecast: AgeForecast; lang: L }) {
  const points = forecast.points.map(chartPoint);
  const words = ageLabels[lang];
  const groups = PEOPLES.filter(who => points.some(p => headcount(p.residents[who]) > 0));
  const maximum = Math.max(...points.flatMap(p => groups.map(who => headcount(p.residents[who]))));
  if (!groups.length) return null;
  return (
    <section className="hw-block population-ages" aria-label={words.title} data-testid="population-ages">
      <h4 className="hw-block__title"><CalendarDays size={14} aria-hidden /> {words.title}</h4>
      <p className="ls-window-note">{words.conditions}</p>
      <div className="ages-graphs">
        {groups.map(who => <AgeColumns key={who} who={who} points={points} maximum={maximum} lang={lang} />)}
      </div>
      <ul className="ages-key">
        {ages.filter(age => groups.some(who => bandsOf(who).includes(age))).map(age => <li key={age}>
          {groups.filter(who => bandsOf(who).includes(age)).map(who => <i key={who} data-folk={who} data-age={age} />)}
          {[...new Set(groups.filter(who => bandsOf(who).includes(age)).map(who => bandNames(lang, who)[age]))].join(' · ')}
        </li>)}
      </ul>
    </section>
  );
}

function AgeColumns({ who, points, maximum, lang }: {
  who: People; points: AgeForecast['points']; maximum: number; lang: L;
}) {
  const [opened, open] = useState<number | null>(null);
  const id = useId();
  const words = ageLabels[lang], name = peopleLabels[lang].names[who];
  const parts = bandsOf(who), labels = bandNames(lang, who);
  const columns = points.map(({ day, residents }) => {
    const counts = residents[who], total = headcount(counts);
    return { day, counts, total, value: totalLabel(lang, total) };
  });
  const coming = columns.filter(c => c.day !== FORECAST_DAYS[0]);
  const selected = coming.find(c => c.day === opened);
  const bar = (counts: Pyramid, total: number, value?: string) => (
    <span className="ages-bar" style={{ height: `${maximum > 0 ? 100 * total / maximum : 0}%` }}>
      {value && <b data-wide={value.length > 5 || undefined}>{value}</b>}
      {parts.filter(age => counts[age] > 0).map(age =>
        <span key={age} data-age={age} style={{ flexGrow: counts[age] / total }} />)}
    </span>
  );
  return (
    <div data-folk={who} className="ages-chart" role="group" aria-label={name}>
      <strong className="ages-name">{name}</strong>
      <div className="ages-plot">
        <span className="ages-scale" aria-hidden>
          <span>{maximum < 2 ? figure(lang, maximum / 2) : formatPeople(lang, maximum / 2, 1)}</span>
          <span>0</span>
        </span>
        {columns.map(({ day, counts, total, value }) => day === FORECAST_DAYS[0]
          ? <span key={day} className="ages-column" aria-hidden="true">{bar(counts, total)}<span className="ages-date">{words.date(day)}</span></span>
          : <button type="button" key={day} className="ages-column" aria-label={`${name} · ${words.date(day)} · ${value}`}
            aria-expanded={day === opened} aria-controls={id} onClick={() => open(day === opened ? null : day)}>
            {bar(counts, total, value)}
            <span className="ages-date">{words.date(day)}</span>
          </button>)}
      </div>
      <p className="ages-reading" id={id} aria-live="polite">
        {selected && <>{words.date(selected.day)} · {parts.map((age, i) => <span key={age}>{i > 0 && ' · '}
          {labels[age]} <b>{figure(lang, selected.counts[age])}</b></span>)}</>}
      </p>
      <div className="ages-table"><table>
        <caption>{name} · {words.title}</caption>
        <thead><tr><th scope="col">{words.day}</th>
          {parts.map(age => <th key={age} scope="col">{labels[age]}</th>)}
          <th scope="col">{words.total}</th>
        </tr></thead>
        <tbody>{coming.map(({ day, counts, value }) =>
          <tr key={day}><th scope="row">{words.date(day)}</th>
            {parts.map(age => <td key={age}>{figure(lang, counts[age])}</td>)}
            <td>{value}</td>
          </tr>)}</tbody>
      </table></div>
    </div>
  );
}
