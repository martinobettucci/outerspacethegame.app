/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react';
import { BOURSE_TERM_DAYS } from '@atg/shared';
import type { BoursePlaceRow, BourseQuoteRow } from '@atg/shared';
import { Blank, Signal, Time, useMarket } from './instruments';
import type { Editor } from './Book';
import { maximumMt, minimumMt, pair, placeLabel, rankQuotes, tradable, units, type Sorting } from './market';
import { useReading } from './feed';

function Route({ trip, selected }: { trip: BourseQuoteRow['trip']; selected: boolean }) {
  const { t, f } = useMarket();
  if (!trip) return <td colSpan={4}>{selected ? t.noRoute : t.selectShip}</td>;
  const tolls = Object.entries(trip.tolls);
  return <>
    <td>{f.number(trip.distancePc)} pc</td>
    <td>{f.number(trip.fuelU)} u<small>{f.fuel(trip.fuelType)}</small></td>
    <td>{f.number(trip.days)}</td>
    <td>{tolls.length ? tolls.map(([id, mt]) => <span key={id}>{f.material(mt, id)}</span>) : t.none}</td>
  </>;
}

export function Comparison({ selection, set, open }: Editor & { open: (place: BoursePlaceRow) => void }) {
  const { api, t, f, lang, desk, refresh, revision } = useMarket();
  const { give, get, quantity, shipId, termDays } = selection;
  const { base, quote, side } = pair(give, get);
  const mt = units(quantity, 3);
  const valid = mt && mt >= minimumMt && mt <= maximumMt;
  const [sort, sortBy] = useState<Sorting>({ by: 'averagePrice', ascending: side === 'buy' });
  useEffect(() => {
    sortBy(s => s.by === 'averagePrice' ? { ...s, ascending: side === 'buy' } : s);
  }, [side]);
  const read = useCallback((signal: AbortSignal) =>
    api.compare(give, get, mt!, shipId, signal, termDays), [api, give, get, mt, shipId, termDays]);
  const reading = useReading(valid ? read : null, revision);
  const rows = reading.state === 'ready' ? reading.data : null;
  const sorted = useMemo(() => rows && rankQuotes(rows, sort), [rows, sort]);
  const places = new Map(desk.places.filter(tradable).map(p => [p.bodyId, p]));
  const quotes = sorted?.filter(row => places.has(row.bodyId));
  function column(by: Sorting['by'], label: string) {
    const current = sort.by === by;
    const Icon = !current ? ArrowUpDown : sort.ascending ? ArrowUp : ArrowDown;
    return <th scope="col" aria-sort={current ? (sort.ascending ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => sortBy({ by, ascending: current ? !sort.ascending : by === 'distancePc' || side === 'buy' })}>
        {label}<Icon aria-hidden />
      </button>
    </th>;
  }
  return <section className="b4-comparison b4-well">
    <h3>{t[side]} · {mt && f.material(mt, base)}<label className="b4-compare-term">{t.term}
      <select value={termDays ?? 0} onChange={e=>set({...selection,termDays:BOURSE_TERM_DAYS.find(d=>d===Number(e.target.value)),
        limit:'',depot:selection.depot==='title'?'':selection.depot,selectedMaturity:undefined})}>
        <option value="0">{t.spot}</option>
        {BOURSE_TERM_DAYS.map(n=><option key={n} value={n}>{n} {t.day}</option>)}
      </select>
    </label><small>{t.quote} · {f.ratio(base, quote)}</small></h3>
    <p>{t.compareHint} {!shipId && t.compareNoShip}</p>
    {!valid ? <Blank>{t.orderSize}</Blank> :
      reading.state === 'loading' ? <Signal lang={lang} text={t.loadingQuotes} /> :
      reading.state === 'error' ? <Signal lang={lang} error={reading.error} retry={refresh} /> :
      !quotes?.length ? <Blank>{t.noPrices}</Blank> :
      <div className="b4-scroll" role="region" aria-label={t.voyage} tabIndex={0}>
        <table aria-label={t.compare}>
          <thead><tr>
            <th scope="col">{t.place}</th>{column('averagePrice', t.average)}
            <th scope="col">{t.executable}</th><th scope="col">{t.last}</th><th scope="col">{t.fee}</th>
            {column('distancePc', t.distance)}<th scope="col">{t.fuel}</th>
            <th scope="col">{t.days}</th><th scope="col">{t.tolls}</th>
          </tr></thead>
          <tbody>{quotes.map(q => {
            const place = places.get(q.bodyId)!;
            const label = placeLabel(place, desk.places);
            return <tr key={q.bodyId}>
              <th scope="row"><button type="button" onClick={() => open(place)} aria-label={t.readBook + ' · ' + label}>
                <span dir="auto">{label}</span><ChevronRight aria-hidden />
              </button>
              {termDays && <small>{q.maturityAt ? <Time value={q.maturityAt} /> : t.noSeries}</small>}</th>
              <td><strong>{q.averagePrice === null ? t.noFill : f.price(q.averagePrice)}</strong></td>
              <td>{f.quantity(q.executableMt)}
                {q.executableMt > 0 && <small>{t.netReceipt} · {f.material(q.netMt, get)}</small>}
              </td>
              <td>{q.last ? <>{f.price(q.last.price)}<Time past value={q.last.at} /></> : t.noTrade}</td>
              <td>{f.fee(q.feeBp)}{q.executableMt > 0 && <small>{f.material(q.feeMt, get)}</small>}</td>
              <Route trip={q.trip} selected={!!shipId} />
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </section>;
}
