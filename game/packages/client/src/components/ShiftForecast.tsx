/** @spec docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** What a team makes and uses now, beside what Apply will give. When the world
 * holds the order back, a missing good or a full store, the table also says what
 * the order is worth once supplied. The figures are the rule of the server
 * (`shared/src/shiftRule.ts`), run on the order shown. */
import {
  draftShift, GENERIC_MINE, settleShift, suppliedRates,
  type IndustryState, type RatesResult, type ResourceId, type ShiftInput,
} from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { teamAdvice } from '../i18n/noTeam';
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
  /** How many people can be posted to this building. */
  limit?: number;
  limitWords?: (key: string) => string;
  /** The reason that the head of the panel already gives. */
  known?: string | null;
  /** The panel gives the present figures beside each line: the table has no
   * column for them. */
  shown?: boolean;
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

/** The world of the order shown, with its team as new as Apply leaves it, or trained. */
function orderShift(shift: ShiftInput, buildingId: string, order: Order, idle?: IndustryState, trained = false): ShiftInput {
  const input = draftShift(shift, { buildingId, ...order }, idle);
  return !trained ? input : { ...input,
    posts: input.posts.map(p => p.buildingId === buildingId ? { ...p, staffedDays: Infinity } : p) };
}

export function previewShift(shift: ShiftInput, buildingId: string, order: Order, idle?: IndustryState) {
  return settleShift(orderShift(shift, buildingId, order, idle)).rates;
}

export function ShiftForecast({ shift, idle, buildingId, order, preview, limit, limitWords, known, shown: listed }: ShiftForecastProps) {
  const lang = useLanguage();
  const copy = forecastCopy[lang];
  const post = shift?.posts.find((p) => p.buildingId === buildingId);
  const nameOf = ({ resource }: Line) => resource ? resourceName(lang, resource) : mineWords[lang].perDay;
  const line = post ?? idle.find((p) => p.buildingId === buildingId);
  if (!shift || !line) return null;

  const generic = line.recipe === GENERIC_MINE.recipe;
  const run = (given: Order, trained = false) => settleShift(orderShift(shift, buildingId, given, line, trained)).rates;
  const supply = (given: Order, trained = false) => suppliedRates(orderShift(shift, buildingId, given, line, trained), buildingId);
  const draft = preview ?? run(order);
  const empty = draft.industries.find(i => i.buildingId === buildingId)?.limiting === 'no_team';
  // A new stop shows the loss on every line. Only a standing pause
  // shows the potential at full speed, and it still needs a crew.
  const paused = order.runPct === 0 && !post?.runPct && !empty;
  const standing = !post || paused;
  const shown = paused ? { ...order, runPct: 100 } : order;
  const today = settleShift(shift).rates;
  const now = goods(today, buildingId, generic);
  const rates = paused ? run(shown) : draft;
  const next = goods(rates, buildingId, generic);
  const supplied = empty ? next : goods(supply(shown), buildingId, generic);
  const of = (map: Map<string, Line>, key: string) => map.get(key)?.tPerDay ?? 0;
  const differ = (a: Map<string, Line>, b: Map<string, Line>) =>
    [...new Set([...a.keys(), ...b.keys()])].filter((key) => Math.abs(of(a, key) - of(b, key)) >= 0.005);
  // The world holds the order back, not its own setting (§14.216).
  const world = differ(supplied, next).length > 0;
  const worth = world ? supplied : next;
  const later = empty ? next : goods(world ? supply(shown, true) : run(shown, true), buildingId, generic);
  const good = (key: string) => (next.get(key) ?? now.get(key) ?? supplied.get(key))!;
  const keys = [...new Set([...now.keys(), ...next.keys(), ...supplied.keys()])]
    .sort((a, b) => Number(good(b).made) - Number(good(a).made));
  const limiting = rates.industries
    .find((i) => i.buildingId === buildingId)?.limiting;
  const grows = differ(later, worth);
  // A building already without a crew says so at the top of its panel.
  const deserted = today.industries.find((i) => i.buildingId === buildingId)?.limiting === 'no_team';
  const why = empty ? (deserted ? null : teamAdvice(lang, order.workforce, limit))
    : !post ? copy.works
    : paused ? copy.paused : null;

  // A closed site without a crew: its works say the rest.
  if (!post && empty) return null;

  // Nothing to compare before the draft changes something.
  const steady = !standing && !world && differ(next, now).length === 0;
  const held = !empty && limiting && limiting !== 'ok' && limiting !== known && limitWords ? limitWords(limiting) : null;
  if (steady && listed && !why && !held && !grows.length) return null;

  // Where the panel already gives the present beside each line, the table does not.
  const columns = [
    ...(listed ? [] : [{ name: copy.now, figures: now }]),
    ...(world && !standing && differ(next, now).length > 0 ? [{ name: copy.after, figures: next }] : []),
    ...(steady ? [] : [{ name: standing ? copy.would : world ? copy.atSetting : copy.after, figures: worth }]),
  ];
  const change = !standing && !world && !steady;

  return (
    <div className="shift-forecast" role="group" aria-label={copy.title}>
      <strong className="shift-forecast__title">{copy.title}</strong>
      {why && <p className="shift-forecast__why">{why}</p>}
      {keys.length === 0 ? <p>{copy.nothing}</p> : columns.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">{copy.good}</th>
              {columns.map(({ name }) => <th key={name} scope="col">{name}</th>)}
              {change && <th scope="col">{copy.change}</th>}
            </tr>
          </thead>
          <tbody>
            {keys.map((key) => (
              <tr key={key} data-made={good(key).made}>
                <th scope="row">
                  {nameOf(good(key))}{good(key).resource && <> <small>{good(key).made ? copy.made : copy.used}</small></>}
                </th>
                {columns.map(({ name, figures }) => <td key={name}>{figure(of(figures, key), lang)}</td>)}
                {change && <td>{signed(of(next, key) - of(now, key), lang)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {held && <p className="shift-forecast__limit">{copy.limit} · {held}</p>}
      {grows.length > 0 && (
        <p className="shift-forecast__training">
          {copy.training}{' '}
          {grows.map((key) => `${nameOf(good(key))} ${figure(of(later, key), lang)}`).join(', ')}
        </p>
      )}
    </div>
  );
}
