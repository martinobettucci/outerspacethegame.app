/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** What a team makes and uses now, beside what Apply will give. The figures are
 * the rule of the server (`shared/src/shiftRule.ts`), run on the order shown. */
import {
  draftShift, GENERIC_MINE, settleShift,
  type IndustryState, type RatesResult, type ResourceId, type ShiftInput,
} from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { formatPeople } from '../i18n/displayUnits';
import { noTeam, teamAdvice } from '../i18n/noTeam';
import { mineWords } from '../i18n/genericMine';
import { forecastCopy } from './forecastCopy';
import './shiftForecast.css';

interface Order { workforce: number; runPct: number }

export interface ShiftForecastProps {
  shift: ShiftInput | null;
  /** Industries under works. */
  idle: IndustryState[];
  buildingId: string;
  /** What the panel shows, applied or not. */
  order: Order;
  /** Also used by the marker on the curve. */
  preview?: RatesResult;
  /** The best team of this building, and how many people can be posted to it. */
  optimal?: number;
  limit?: number;
  limitWords?: (key: string) => string;
}

/** `null` stands for all the goods of a generic mine: its panel lists them once. */
interface Line { made: boolean; resource: ResourceId | null; tPerDay: number }

const hundredths = (n: number) => Math.round(n * 100) / 100;
const figure = (n: number, lang: Language) => routeValue(hundredths(n), lang);
const signed = (n: number, lang: Language) => {
  const value = hundredths(n);
  return value > 0 ? `+${figure(value, lang)}` : value < 0 ? `−${figure(-value, lang)}` : '0';
};

/** The goods of one building, made first. */
function goods(rates: RatesResult, id: string, generic: boolean): Map<string, Line> {
  const lines = rates.flows.filter((f) => f.source.kind === 'building' && f.source.id === id);
  if (generic && lines.length)
    return new Map([['all', { made: true, resource: null, tPerDay: lines.reduce((sum, f) => sum + (f.made ? f.tPerDay : 0), 0) }]]);
  return new Map(lines.sort((a, b) => Number(b.made) - Number(a.made))
    .map((f) => [`${f.made}:${f.resource}`, { made: f.made, resource: f.resource, tPerDay: f.tPerDay }]));
}

export function previewShift(shift: ShiftInput, buildingId: string, order: Order, idle?: IndustryState, trained = false) {
  const input = draftShift(shift, { buildingId, ...order }, idle);
  return settleShift(!trained ? input : { ...input,
    posts: input.posts.map(p => p.buildingId === buildingId ? { ...p, staffedDays: Infinity } : p) }).rates;
}

export function ShiftForecast({ shift, idle, buildingId, order, preview, optimal, limit, limitWords }: ShiftForecastProps) {
  const lang = useLanguage();
  const copy = forecastCopy[lang];
  const post = shift?.posts.find((p) => p.buildingId === buildingId);
  const nameOf = ({ resource }: Line) => resource ? resourceName(lang, resource) : mineWords[lang].perDay;
  const line = post ?? idle.find((p) => p.buildingId === buildingId);
  if (!shift || !line) return null;

  const generic = line.recipe === GENERIC_MINE.recipe;
  const run = (given: Order, trained = false) => previewShift(shift, buildingId, given, line, trained);
  const draft = preview ?? run(order);
  const empty = draft.industries.find(i => i.buildingId === buildingId)?.limiting === 'no_team';
  // A new stop shows the loss on every line. Only a standing pause
  // shows the potential at full speed, and it still needs a crew.
  const paused = order.runPct === 0 && !post?.runPct && !empty;
  const standing = !post || paused;
  const shown = paused ? { ...order, runPct: 100 } : order;
  // A recovery example must never replace the zero on the actual order.
  const best = Math.min(optimal ?? 0, limit ?? Infinity);
  const example = empty && best > 0
    ? [...goods(run({ workforce: best, runPct: 100 }), buildingId, generic).values()].filter(g => g.made && g.tPerDay > 0)
    : [];

  const now = goods(settleShift(shift).rates, buildingId, generic);
  const rates = paused ? run(shown) : draft;
  const next = goods(rates, buildingId, generic);
  const later = empty ? next : goods(run(shown, true), buildingId, generic);
  const keys = [...new Set([...now.keys(), ...next.keys()])];
  const of = (map: Map<string, Line>, key: string) => map.get(key)?.tPerDay ?? 0;
  const good = (key: string) => (next.get(key) ?? now.get(key))!;
  const limiting = rates.industries
    .find((i) => i.buildingId === buildingId)?.limiting;
  const grows = keys.filter((key) => Math.abs(of(later, key) - of(next, key)) >= 0.005);
  const why = empty ? teamAdvice(lang, order.workforce, limit)
    : !post ? copy.works
    : paused ? copy.paused : null;

  return (
    <div className="shift-forecast" role="group" aria-label={copy.title}>
      <strong className="shift-forecast__title">{copy.title}</strong>
      {why && <p className="shift-forecast__why">{why}</p>}
      {keys.length === 0 ? <p>{copy.nothing}</p> : (
        <table>
          <thead>
            <tr>
              <th scope="col">{copy.good}</th>
              <th scope="col">{copy.now}</th>
              <th scope="col">{standing ? copy.would : copy.after}</th>
              {!standing && <th scope="col">{copy.change}</th>}
            </tr>
          </thead>
          <tbody>
            {keys.map((key) => (
              <tr key={key} data-made={good(key).made}>
                <th scope="row">
                  {nameOf(good(key))}{good(key).resource && <> <small>{good(key).made ? copy.made : copy.used}</small></>}
                </th>
                <td>{figure(of(now, key), lang)}</td>
                <td>{figure(of(next, key), lang)}</td>
                {!standing && <td>{signed(of(next, key) - of(now, key), lang)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {example.length > 0 && <p className="shift-forecast__example">
        {noTeam[lang].example(formatPeople(lang, best))} · {example.map(g =>
          nameOf(g) + ' ' + figure(g.tPerDay, lang)).join(', ')}
      </p>}
      {!empty && limiting && limiting !== 'ok' && limitWords && (
        <p className="shift-forecast__limit">{copy.limit} {limitWords(limiting)}</p>
      )}
      {grows.length > 0 && (
        <p className="shift-forecast__training">
          {copy.training}{' '}
          {grows.map((key) => `${nameOf(good(key))} ${figure(of(later, key), lang)}`).join(', ')}
        </p>
      )}
    </div>
  );
}
