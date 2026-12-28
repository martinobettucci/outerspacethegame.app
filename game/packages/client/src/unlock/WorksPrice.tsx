/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_SYSTEM_APP.md §§14.142, 14.149 | docs/MANUAL_PLAN.md §10.127 */
import { orderWords } from '../i18n/orderWorks';
import { CircleCheck, Coins, TriangleAlert } from 'lucide-react';
import type { ResourceId } from '@atg/shared';
import { ResourceIcon } from '../components/InventoryVisuals';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { accountLabels, workMass } from '../i18n/accountLabels';
import { resourceName, type Language } from '../i18n/terms';
import type { MaterialLine } from './unlockBrief';
import { paceOf, type WorksForecast } from './worksForecast';
import '../styles/works-account.css';

export const goodsList = (goods: readonly ResourceId[], lang: Language) =>
  goods.map((good) => resourceName(lang, good)).join(', ');

/** What a new work lacks for its first hour, or null: it is ordered all the same, and waits. */
export function startsWaitingText({ short }: Pick<WorksForecast, 'short'>, lang: Language): string | null {
  const words = accountLabels[lang];
  if (!short.length) return null;
  return words.startsWaiting(short.map(({ good, need, have }) =>
    words.lacks(resourceName(lang, good), workMass(need, lang, 'price'), workMass(have, lang, 'stock'))).join(', '));
}

/** The warning again, beside the key that orders: a short screen hides the price block. */
export function ShortSoon({ works: { stop, short }, lang }: { works: WorksForecast; lang: Language }) {
  const words = accountLabels[lang], scale = useTimeBasis();
  if (!stop && !short.length) return null;
  const goods = goodsList(stop?.goods ?? [], lang);
  return (
    <p className="works-short-soon" data-testid="works-short-soon">
      <TriangleAlert size={15} aria-hidden />
      <span>
        {short.length ? words.waitsFor(goodsList(short.map((s) => s.good), lang))
          : stop && stop.atMs > 0 ? words.runsShort(goods, remainingPair(stop.atMs, scale, lang)) : words.shortSoon(goods)}
      </span>
    </p>
  );
}

/** The same daily draw in the review and when trying a new crew on site. */
export function takeAtPace(perDay: number, totalMs: number, dayMs: number, lang: Language, daily = true) {
  const { unit, amount } = paceOf(perDay, totalMs, dayMs);
  const { pace } = accountLabels[lang];
  const format = (value: number) => workMass(value, lang);
  const rate = pace[unit](format(amount));
  return daily && unit === 'hour' ? pace.day(format(perDay)) + ' · ' + rate : rate;
}

/** The price of a construction or a level: whole, by day or hour, and against
 * what the store can give. Running short warns and never refuses. */
export function WorksPrice({ works, lines, lang, id }: {
  works: WorksForecast; lines: readonly MaterialLine[]; lang: Language; id: string;
}) {
  const words = accountLabels[lang], scale = useTimeBasis();
  const time = (ms: number) => remainingPair(ms, scale, lang);
  const { stop, endMs } = works, waits = startsWaitingText(works, lang);
  return (
    <section className="unlock-block" data-wide data-part="spend" id={id}>
      <h3><Coins size={15} aria-hidden /> {words.price}</h3>
      <ul className="unlock-bill">
        {lines.map((line) => {
          const rate = takeAtPace(works.perDay[line.key] ?? 0, works.totalMs, works.dayMs, lang);
          return (
            <li key={line.key}>
              <ResourceIcon resource={line.key} size={26} decorative />
              <span>{resourceName(lang, line.key)}</span>
              <strong>{workMass(line.need, lang, 'price')}</strong>
              <small>
                {rate} · {words.free(workMass(works.free(line.key), lang, 'stock'))}
              </small>
            </li>
          );
        })}
      </ul>
      {works.queued && <p>{orderWords[lang].queueHint}</p>}
      {stop || waits ? (
        <p role="note" className="unlock-warning" data-testid="works-short">
          <TriangleAlert size={16} aria-hidden />
          <span>
            {waits ?? (stop && (stop.atMs > 0 ? words.short(goodsList(stop.goods, lang), time(stop.atMs)) : words.shortNow(goodsList(stop.goods, lang))))}{' '}
            {endMs === null ? words.noEnd : words.end(time(endMs))}
          </span>
        </p>
      ) : endMs !== null && (
        <p className="works-covered" data-testid="works-covered"><CircleCheck size={15} aria-hidden /> {words.covers}</p>
      )}
      {works.reserve && <p>{words.reserve}</p>}
      <p className="unlock-final">{words.rule}</p>
    </section>
  );
}
