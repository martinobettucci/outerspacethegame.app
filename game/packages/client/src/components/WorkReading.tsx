/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** The Work tab, for people only: what the adults do, where they work, and the
 * workers to come. What a building makes or lacks stands in Industry. */
import type { CSSProperties } from 'react';
import { Activity, TrendingUp } from 'lucide-react';
import { PEOPLES, UNEMP_TOLERANCE } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { ageLabels } from '../i18n/ageLabels';
import { formatPeople } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { statsLabels } from '../i18n/statsLabels';
import { workLabels } from '../i18n/workLabels';
import { PEOPLE_ICONS } from './peopleIcons';
import { adultParts, employers, workersAhead } from './workforce';
import './populationAges.css';
import './workReading.css';

type Lang = 'en' | 'fr';
type Frame = { planet: PlanetDetail; lang: Lang };

function AdultsBar({ planet, lang }: Frame) {
  const words = workLabels[lang], parts = adultParts(planet), waiting = planet.demographics.waitingOnWorks ?? 0;
  const shown = (Object.keys(parts) as (keyof typeof parts)[]).filter((key) => parts[key] > 0);
  const total = shown.reduce((sum, key) => sum + parts[key], 0);
  const idle = planet.demographics.unemploymentRate > UNEMP_TOLERANCE;
  return (
    <ul className="adults-bar" aria-label={words.adults} data-testid="adults-bar">
      {shown.map((key) => (
        <li key={key} data-part={key} data-tone={key === 'free' && idle ? 'warning' : undefined} style={{ '--share': parts[key] / total } as CSSProperties}>
          <b>{formatPeople(lang, parts[key], 3)}</b> <span>{key === 'free' && idle ? words.idle : words.parts[key]}</span>
          {key === 'works' && waiting > 0 && <small>{words.waiting(formatPeople(lang, waiting, 1))}</small>}
        </li>
      ))}
    </ul>
  );
}

function Employers({ planet, lang }: Frame) {
  const words = workLabels[lang], { names } = peopleLabels[lang], rows = employers(planet);
  const largest = Math.max(...rows.map((row) => row.total));
  if (!rows.length) return null;
  return <>
    <h5 className="work-heading">{words.where}</h5>
    <ul className="employers" data-testid="employers">
      {rows.map(({ kind, by, total, standby }) => (
        <li key={kind} data-employer={kind}>
          <span>{words.employers[kind]}</span>
          <span className="employers__track"><span className="employers__bar" style={{ '--length': total / largest } as CSSProperties}>
            {PEOPLES.filter((who) => by[who] > 0).map((who) => {
              const Icon = PEOPLE_ICONS[who];
              return <span key={who} data-people={who} title={names[who]} style={{ flexGrow: by[who] }}>
                {who === 'forged' && standby > 0 && <span data-standby="" role="img"
                  aria-label={words.asleep(formatPeople(lang, standby, 3))} title={words.asleep(formatPeople(lang, standby, 3))}
                  style={{ width: Math.min(1, standby / by.forged) * 100 + '%' }} />}
                <Icon size={14} aria-hidden /> <span className="work-hidden">{names[who]} </span><b>{formatPeople(lang, by[who], 3)}</b>
              </span>;
            })}
          </span></span>
        </li>
      ))}
    </ul>
  </>;
}

function Ahead({ planet, lang }: Frame) {
  const words = workLabels[lang], { date, day: heading } = ageLabels[lang], ahead = workersAhead(planet);
  if (!ahead) return null;
  const { filled, best, points, present } = ahead;
  const top = Math.max(filled, best, ...points.map(({ adults }) => adults)) * 1.02 || 1;
  const at = (n: number) => ({ '--at': n / top }) as CSSProperties;
  const margin = (n: number) => Math.abs(n) < 0.5 ? words.just : (n > 0 ? words.spare : words.short)(formatPeople(lang, Math.abs(n)));
  const coming = points.filter((point) => !point.now);
  return (
    <section className="hw-block population-ages work-ahead" data-testid="work-ahead">
      <h4 className="hw-block__title"><TrendingUp size={14} aria-hidden /> {words.ahead}</h4>
      <p className="ls-window-note">{words.aheadIf}</p>
      <div className="ages-graphs"><div className="ages-chart">
        <div className="ages-plot" aria-hidden="true">
          <span className="ages-scale"><span>{formatPeople(lang, top / 2, top < 20 ? 1 : 0)}</span><span>0</span></span>
          <span className="work-line" data-line="filled" style={at(filled)} />
          <span className="work-line" data-line="best" style={at(best)} />
          {points.map(({ day, by, adults, now, margin: rest }) => (
            <span key={day} className="ages-column">
              <span className="ages-bar" style={at(adults)}>
                {!now && <b>{formatPeople(lang, adults)}</b>}
                {present.filter((who) => by[who] > 0).map((who) => <span key={who} data-folk={who} style={{ flexGrow: by[who] / adults }} />)}
              </span>
              <span className="ages-date">{date(day)}{!now && <small data-tone={adults < filled ? 'danger' : rest < 0 ? 'warning' : undefined}>{margin(rest)}</small>}</span>
            </span>
          ))}
        </div>
        <div className="ages-table"><table>
          <caption>{words.ahead}</caption>
          <thead><tr><th scope="col">{heading}</th><th scope="col">{words.adultsAt}</th><th scope="col">{words.against}</th></tr></thead>
          <tbody>{coming.map(({ day, adults, margin: rest }) => <tr key={day}>
            <th scope="row">{date(day)}</th><td>{formatPeople(lang, adults)}</td><td>{margin(rest)}</td>
          </tr>)}</tbody>
        </table></div>
      </div></div>
      <ul className="ages-key">
        {present.map((who) => <li key={who}><i data-folk={who} />{peopleLabels[lang].names[who]}</li>)}
        <li><i className="work-line" data-line="filled" />{words.filled}</li>
        <li><i className="work-line" data-line="best" />{words.best} <b>{formatPeople(lang, best)}</b></li>
      </ul>
    </section>
  );
}

export function WorkReading({ planet, lang }: Frame) {
  return <>
    <section className="hw-block" data-testid="work-adults">
      <h4 className="hw-block__title"><Activity size={14} aria-hidden /> {workLabels[lang].adults}</h4>
      {planet.pyramid.actives > 0 ? <AdultsBar planet={planet} lang={lang} /> : <p className="ls-window-note">{statsLabels[lang].nobody}</p>}
      <Employers planet={planet} lang={lang} />
    </section>
    <Ahead planet={planet} lang={lang} />
  </>;
}
