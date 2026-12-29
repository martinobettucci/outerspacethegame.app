/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { forgedParts, headcount, type AgeForecast, type People, type Pyramid } from '@atg/shared';
import { useId, useState } from 'react';
import { ageLabels } from '../i18n/ageLabels';
import { formatPeople, type L } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { dailyFigure as figure, ForgedPace, ForgedSplit } from './ForgedReading';
import './populationAges.css';

const order = ['human', 'vess', 'forged'] as const;
const ages = ['actives', 'children', 'seniors'] as const;
const livingFlows = ['born', 'toActives', 'toSeniors', 'seniorDeaths'] as const;
const chassisFlows = ['worn', 'overhauled', 'built'] as const;

function chartPoint(point: AgeForecast['points'][number]) {
  const { inService, wornOut } = forgedParts(point.residents.forged, point.forgedTotal);
  return { ...point, residents: { ...point.residents, forged: { children: 0, actives: inService, seniors: wornOut } } };
}

const totalLabel = (lang: L, n: number) => n >= 1 ? formatPeople(lang, n) : figure(lang, n);

export function PopulationAges({ forecast, lang }: { forecast: AgeForecast; lang: L }) {
  const { movements } = forecast;
  const points = forecast.points.map(chartPoint);
  const words = ageLabels[lang], names = peopleLabels[lang].names;
  const today = points[0]!, last = points.at(-1)!;
  const present = order.filter(who => headcount(today.residents[who]) > 0);
  const groups = order.filter(who => points.some(p => headcount(p.residents[who]) > 0));
  const range = (get: (p: Pyramid) => number) => {
    const start = figure(lang, get(today.residents.forged)), end = figure(lang, get(last.residents.forged));
    return start === end ? start : `${start} → ${end}`;
  };
  const maximum = Math.max(...points.flatMap(p => groups.map(who => headcount(p.residents[who]))));
  if (!groups.length) return <p className="ls-window-note">{words.empty}</p>;
  return (
    <section className="hw-block population-ages" aria-label={words.title} data-testid="population-ages">
      <h4>{words.daily}</h4>
      <div className="ages-groups">
        {present.map(who => {
          const rows = who === 'forged'
            ? [...chassisFlows.map(key => [words[key], movements.forged[key]] as const),
              ...(movements.forged.recycled ? [[words.recycled, movements.forged.recycled] as const] : [])]
            : livingFlows.map(key => [words[key], movements[who][key]] as const);
          return <div key={who} data-folk={who}>
            <strong className="ages-name">{names[who]}</strong>
            {who === 'forged' && <ForgedSplit lang={lang} counts={today.residents.forged} />}
            <dl>{rows.map(([label, amount]) =>
              <div key={label}><dt>{label}</dt><dd>{figure(lang, amount)}</dd></div>)}</dl>
            {who === 'forged' && <ForgedPace withWear={false} lang={lang} day={movements.forged} counts={today.residents.forged} />}
          </div>;
        })}
      </div>
      {groups.includes('forged') && <p>{peopleLabels[lang].chassis.work}</p>}
      <h4>{words.title}</h4>
      <p>{words.summary(totalLabel(lang, today.population), totalLabel(lang, last.population), last.day)}</p>
      {groups.includes('forged') && <p className="ages-forged-summary">
        {words.forged(range(headcount), range(p => p.actives), range(p => p.seniors), last.day)}
      </p>}
      <p>{words.conditions} {words.hint}</p>
      <div className="ages-groups ages-graphs">
        {groups.map(who => <AgeColumns key={who} who={who} points={points} maximum={maximum} lang={lang} />)}
      </div>
    </section>
  );
}

function AgeColumns({ who, points, maximum, lang }: {
  who: People; points: AgeForecast['points']; maximum: number; lang: L;
}) {
  const [opened, open] = useState<number | null>(null);
  const id = useId();
  const words = ageLabels[lang], people = peopleLabels[lang], name = people.names[who];
  const forged = who === 'forged';
  const parts = ages.filter(age => !forged || age !== 'children');
  const labels: Record<keyof Pyramid, string> = {
    actives: who === 'forged' ? words.service : words.adults,
    children: people.ages.children, seniors: who === 'forged' ? people.chassis.worn : people.ages.seniors,
  };
  const columns = points.map(({ day, residents }) => {
    const counts = residents[who], total = headcount(counts);
    const value = forged ? figure(lang, total) : totalLabel(lang, total);
    const spoken = forged
      ? [words.total + ' ' + value, ...parts.map(age => labels[age] + ' ' + figure(lang, counts[age]))].join(' · ')
      : value;
    return { day, counts, total, value, spoken };
  });
  const selected = columns.find(c => c.day === opened) ?? (forged ? columns[0] : undefined);
  return (
    <div data-folk={who} className="ages-chart" role="group" aria-label={name}>
      <strong className="ages-name">{name}</strong>
      <div className="ages-plot">
        <span className="ages-scale" aria-hidden>
          <span>{maximum < 2 ? figure(lang, maximum / 2) : formatPeople(lang, maximum / 2, 1)}</span>
          <span>0</span>
        </span>
        {columns.map(({ day, counts, total, value, spoken }) =>
          <button type="button" key={day} aria-label={`${name} · ${words.date(day)} · ${spoken}`}
            aria-expanded={day === opened} aria-controls={id} onClick={() => open(day === opened ? null : day)}>
            <span className="ages-bar" style={{ height: `${100 * total / maximum}%` }}>
              <b data-wide={value.length > 5 || undefined}>{value}</b>
              {parts.filter(age => counts[age] > 0).map(age =>
                <span key={age} data-age={age} style={{ flexGrow: counts[age] / total }} />)}
            </span>
            <span className="ages-date">{words.date(day)}</span>
          </button>)}
      </div>
      <div className="ages-key" id={id} aria-live="polite">
        {selected && <strong>{name} · {words.date(selected.day)} · {forged && words.total + ' '}{selected.value}</strong>}
        {parts.map(age => <span key={age}><i data-age={age} />{labels[age]}
          {selected && <b>{figure(lang, selected.counts[age])}</b>}</span>)}
      </div>
      <div className="ages-table"><table>
        <caption>{name} · {words.title}</caption>
        <thead><tr><th scope="col">{words.day}</th>
          {forged && <th scope="col">{words.total}</th>}
          {parts.map(age => <th key={age} scope="col">{labels[age]}</th>)}
          {!forged && <th scope="col">{words.total}</th>}
        </tr></thead>
        <tbody>{columns.map(({ day, counts, value }) =>
          <tr key={day}><th scope="row">{words.date(day)}</th>
            {forged && <td>{value}</td>}
            {parts.map(age => <td key={age}>{figure(lang, counts[age])}</td>)}
            {!forged && <td>{value}</td>}
          </tr>)}</tbody>
      </table></div>
    </div>
  );
}
