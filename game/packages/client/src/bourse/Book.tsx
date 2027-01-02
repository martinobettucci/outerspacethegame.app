/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { useCallback, useId, useLayoutEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import { ArrowLeftRight, ChevronRight, Search, X } from 'lucide-react';
import { BOURSE_DEFAULT_SHARE_PCT, type BourseBook, type BourseLevel, type BoursePlaceRow } from '@atg/shared';
import { BOURSE_TERM_DAYS, type BourseTermDays } from '@atg/shared';
import { SeriesSwitch } from './SeriesSwitch';
import type { Ticket } from './api';
import { useReading } from './feed';
import { Blank, Material, NumberField, ResourceField, Risk, ShipField, Signal, Time, useMarket, useServerTime, validity, worldName } from './instruments';
import { decimal, depthPaths, fold, maximumMt, minimumMt, pair, placeLabel, titleFor, tradable, units, unpledged, validities } from './market';

export interface Selection {
  bodyId: string;
  query: string;
  give: string;
  get: string;
  quantity: string;
  limit: string;
  hours: Ticket['hours'];
  termDays?: BourseTermDays;
  selectedMaturity?: string;
  depot: string;
  shipId: string;
}
export interface Editor {
  selection: Selection;
  set: Dispatch<SetStateAction<Selection>>;
}

export function selectPlace(place: BoursePlaceRow, old: Selection): Selection {
  return {
    ...old, bodyId: place.bodyId, query: '',
    ...(place.bodyId === old.bodyId ? {} : { limit: '', depot: '', selectedMaturity: undefined }),
  };
}

export function PairStrip({ selection: s, set, comparing, compare, receiving }: Editor & {
  receiving?: boolean; comparing: boolean; compare: () => void;
}) {
  const { desk, f, t } = useMarket();
  const { base, quote } = pair(s.give, s.get);
  const mt = units(s.quantity, 3);
  const help = useId();
  const error = !mt || mt < minimumMt || mt > maximumMt
    ? t.orderSize + ' · ' + f.quantity(minimumMt) + ' – ' + f.quantity(maximumMt) + '. ' + t.exact : '';
  const legs = (give: string, get: string) => {
    set({ ...s, give, get, limit: '', depot: '', selectedMaturity: undefined });
  };
  return <div className="b4-pair">
    <ResourceField stockKey={!receiving} label={t.give} value={s.give} change={id => legs(id, id === s.get ? s.give : s.get)} />
    <button className="b4-icon" type="button" onClick={() => legs(s.get, s.give)} title={t.swap} aria-label={t.swap}>
      <ArrowLeftRight aria-hidden />
    </button>
    <ResourceField stockKey={receiving} label={t.get} value={s.get} change={id => legs(id === s.give ? s.get : s.give, id)} />
    <NumberField label={t.quantity + ' · ' + f.resource(base) + ' (T)'} value={s.quantity}
      change={quantity => set({ ...s, quantity })} externalError={error ? help : undefined} />
    {comparing ? <ShipField compact value={s.shipId} label={t.compareShip} ships={desk.ships}
      change={shipId => set({ ...s, shipId })} /> :
      <div className="b4-ratio"><small>{t.quote}</small><strong>{f.ratio(base, quote)}</strong></div>}
    {!comparing && <button type="button" onClick={compare}>{t.compare}<ChevronRight aria-hidden /></button>}
    {error && <small id={help} role="alert">{error}</small>}
  </div>;
}

function Places({ selection: s, set, places, selected, jump }: Editor & {
  places: BoursePlaceRow[]; selected?: BoursePlaceRow; jump?: () => void;
}) {
  const { desk, t, review } = useMarket();
  const field = useRef<HTMLInputElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = active.current;
    const bank = button?.parentElement;
    if (!button || !bank || s.query) return;
    // A search, a larger label or an error above the list can move the
    // selected place outside its window. Scroll only the place selector.
    const reveal = () => {
      const row = button.getBoundingClientRect();
      const bounds = bank.getBoundingClientRect();
      if (row.top < bounds.top) bank.scrollTop += row.top - bounds.top - 4;
      else if (row.bottom > bounds.bottom) bank.scrollTop += row.bottom - bounds.bottom + 4;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(bank);
    return () => observer.disconnect();
  }, [selected?.bodyId, s.query, places.length]);
  const clear = () => {
    set({ ...s, query: '' });
    field.current?.focus();
  };
  return <section className="b4-places b4-well">
    <h3>{t.places}<span>{places.length}</span></h3>
    {!!desk.places.length && <div className="b4-search">
      <Search size={16} aria-hidden />
      <input type="search" data-ls-focus="inset" value={s.query} ref={field} placeholder={t.search} aria-label={t.search}
        onChange={event => set({ ...s, query: event.target.value })}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape' && s.query) {
            event.preventDefault();
            event.stopPropagation();
            clear();
          } else if (event.key === 'Enter' && places[0]) {
            event.preventDefault();
            set(selectPlace(places[0], s));
          }
        }} />
      {s.query && <button type="button" aria-label={t.clear} onClick={clear}><X aria-hidden /></button>}
    </div>}
    {jump && <button className="b4-jump" type="button" onClick={jump}>{t.jump}</button>}
    <div className="b4-stations b4-scroll" role="group" aria-label={t.places}>
      {!places.length && <Blank>{t.noMatches}</Blank>}
      {places.map(p => <button key={p.bodyId} ref={selected?.bodyId === p.bodyId ? active : null}
        aria-pressed={selected?.bodyId === p.bodyId}
        type="button" onClick={() => set(selectPlace(p, s))}>
        <strong dir="auto">{placeLabel(p, desk.places)}</strong>
        <small data-open={tradable(p)}>{p.suspended ? t.suspended : p.open ? t.open : t.closed}
          {p.own && <b>{t.owned}</b>}</small>
      </button>)}
    </div>
    {selected?.own && <div className="b4-control">
      {!selected.open && !selected.canOpen && <p>{t.merchant}</p>}
      <button type="button" onClick={() => review({ kind: 'place', place: selected })}
        disabled={!selected.open && !selected.canOpen}>
        {selected.open ? t.closePlace : t.openPlace}
      </button>
    </div>}
  </section>;
}

export function Depth({ book, setLimit }: { book: BourseBook; setLimit: (n: number) => void }) {
  const { t, f } = useMarket();
  const { bids, asks, base, quote } = book;
  const paths = useMemo(() => depthPaths(bids, asks), [bids, asks]);
  const cells = (level: BourseLevel | undefined, side: 'bid' | 'ask') => {
    if (!level) return <td colSpan={2} />;
    const price = <td key="price"><button type="button" data-ls-focus="inset" data-side={side} title={t.chooseLimit}
      aria-label={[t.chooseLimit, t[side === 'bid' ? 'bids' : 'asks'], f.price(level.price), f.ratio(base, quote)].join(' · ')}
      onClick={() => setLimit(level.price)}>{f.price(level.price)}</button></td>;
    const size = <td key="size">{f.quantity(level.mT)}</td>;
    return side === 'bid' ? [size, price] : [price, size];
  };
  return <>
    <dl className="b4-ticker">
      <div data-side="bid"><dt>{t.bid}</dt><dd>{bids[0] ? f.price(bids[0].price) : t.noBid}</dd></div>
      <div><dt>{t.last}</dt><dd>{book.last ? f.price(book.last.price) : t.noTrade}</dd>
        {book.last && <dd><Time value={book.last.at} past /></dd>}</div>
      <div data-side="ask"><dt>{t.ask}</dt><dd>{asks[0] ? f.price(asks[0].price) : t.noAsk}</dd></div>
    </dl>
    {!bids.length && !asks.length ? <Blank>{t.noDepth}</Blank> : <>
      <div className="b4-scope">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 480 94" preserveAspectRatio="none">
          {(['bids', 'asks'] as const).map(side => paths[side] &&
            <g key={side} data-side={side === 'bids' ? 'bid' : 'ask'}>
              <path d={paths[side] + 'V92Z'} fill="currentColor" fillOpacity=".2" />
              <path d={paths[side]} fill="none" stroke="currentColor" strokeWidth="2"
                vectorEffect="non-scaling-stroke" />
            </g>)}
        </svg>
        <small>{t.depthScale} · {f.quantity(paths.height)}</small>
      </div>
      <div className="b4-scroll b4-ladder" tabIndex={0} role="region" aria-label={t.depth}>
        <table aria-label={t.depth + ' · ' + f.ratio(base, quote)}>
          <thead><tr>
            <th scope="col">{f.resource(base)}</th>
            <th scope="col" data-side="bid">{t.bids}</th>
            <th scope="col" data-side="ask">{t.asks}</th>
            <th scope="col">{f.resource(base)}</th>
          </tr></thead>
          <tbody>{Array.from({ length: Math.max(bids.length, asks.length) }, (_, index) =>
            <tr key={index}>{cells(bids[index], 'bid')}{cells(asks[index], 'ask')}</tr>)}</tbody>
        </table>
      </div>
    </>}
    <div className="b4-vault"><strong>{t.reserve}</strong>
      {[base, quote].map(id => <Material key={id} id={id} mt={book.vault[id] ?? 0} />)}
    </div>
  </>;
}

function OrderPad({ selection: s, set, place, book }: Editor & { place: BoursePlaceRow; book:BourseBook }) {
  const market = useMarket();
  const { desk, t, f, review } = market;
  const { base, quote, side } = pair(s.give, s.get);
  const price = units(s.limit, 6);
  const mT = units(s.quantity, 3);
  const world = desk.depots.find(d => d.bodyId === s.depot);
  const now = useServerTime();
  const stale = (!!s.selectedMaturity && book.maturityAt !== s.selectedMaturity) ||
    (!!book.maturityAt && Date.parse(book.maturityAt) <= now);
  const title = s.termDays && !book.maturityAt ? undefined : titleFor(desk, place.bodyId, s.give, book.maturityAt);
  const depot = world ? { kind: 'world' as const, bodyId: world.bodyId }
    : s.depot === 'title' && title ? { kind: 'title' as const } : null;
  const canPreview = !stale && !!(mT && mT >= minimumMt && mT <= maximumMt && price && depot);
  return <form className="b4-pad b4-well b4-scroll" aria-label={t.draft} onSubmit={event => {
    event.preventDefault();
    if (!canPreview || !price || !mT || !depot) return;
    review({ kind: 'order', place, ticket: {
      bodyId: place.bodyId, give: s.give, get: s.get, mT, price, hours: s.hours, depot,
      ...(s.termDays ? {termDays:s.termDays, expectedMaturityAt:book.maturityAt} : {}),
    } });
  }}>
    <h3>{t[side]} · {f.resource(base)}</h3>
    <Risk />
    {s.termDays && <small>{book.maturityAt ? t.endsEarly : t.opensWithOrder}</small>}
    {stale && <button type="button" onClick={()=>set({...s,selectedMaturity:undefined,depot:'',limit:''})}>{t.staleReceipt} · {t.back}</button>}
    <NumberField label={(side === 'buy' ? t.ceiling : t.floor) + ' · ' + f.ratio(base, quote)}
      value={s.limit} change={limit => set({ ...s, limit })}
      error={s.limit && !price ? t.priceHint : ''} hint={s.limit ? '' : t.priceHint} />
    <label className="b4-field">
      <span>{t.duration}</span>
      <select data-ls-focus="inset" value={s.hours} onChange={event => set({ ...s, hours: Number(event.target.value) as Ticket['hours'] })}>
        {validities.map(h => <option key={h} value={h}>{validity(h, market)}</option>)}
      </select>
    </label>
    <label className="b4-field">
      <span>{t.depot} · {f.resource(s.give)}</span>
      <select data-ls-focus="inset" value={depot ? s.depot : ''} onChange={event => set({ ...s, depot: event.target.value })}>
        <option value="">{desk.depots.length || title ? t.selectDepot : t.noDepot}</option>
        {desk.depots.map(d => <option key={d.bodyId} value={d.bodyId}>
          {worldName(desk, d.bodyId, t)} · {f.quantity(d.free[s.give] ?? 0)}
        </option>)}
        {title && <option value="title">{t.giveTitle} · {f.quantity(unpledged(title))}</option>}
      </select>
    </label>
    {world && <small>{t.available} · {f.quantity(world.free[s.give] ?? 0)} · {world.bodyId === place.bodyId
      ? t.here : t.share + ' ' + f.percent(world.sharePct[s.give] ?? BOURSE_DEFAULT_SHARE_PCT)}</small>}
    {title && depot?.kind === 'title' && <small>{t.giveTitle} · {f.material(unpledged(title), s.give)}</small>}
    <button type="submit" className="b4-primary" disabled={!canPreview}>{t.review}<ChevronRight aria-hidden /></button>
  </form>;
}

export function Book({ selection: s, set }: Editor) {
  const { desk, api, revision, lang, refresh, t, f } = useMarket();
  const panel = useRef<HTMLDivElement>(null);
  const now=useServerTime();
  const jump = () => panel.current?.querySelector<HTMLInputElement>('.b4-pad input')?.focus();
  const query = fold(s.query);
  const places = desk.places.filter(p => fold(p.name).includes(query));
  const place = places.find(p => p.bodyId === s.bodyId);
  const bodyId = place && tradable(place) ? place.bodyId : '';
  const { base, quote } = pair(s.give, s.get);
  const request = useCallback((signal: AbortSignal) => api.book(bodyId, base, quote, signal, s.termDays),
    [api, bodyId, base, quote, s.termDays]);
  const book = useReading(bodyId ? request : null, revision);
  if (!desk.places.length) return <div className="b4-blank b4-well"><Blank>{t.noPlaces}</Blank></div>;
  return <div className="b4-book" ref={panel}>
    <Places selection={s} set={set} places={places} selected={place} jump={book.state === 'ready' ? jump : undefined} />
    <section className="b4-glass b4-well">
      {!place ? <Blank>{t.pick}</Blank> : <>
        <h3><span dir="auto">{placeLabel(place, desk.places)}</span>
          {book.state === 'ready' && <small>{t.fee} · {f.fee(book.data.feeBp)}</small>}</h3>
        {bodyId && <SeriesSwitch lang={lang} days={BOURSE_TERM_DAYS} value={s.termDays ?? 0}
            maturityAt={book.state==='ready'?book.data.maturityAt:null} busy={book.state==='loading'} nowMs={now}
            onChange={value=>set({...s,termDays:BOURSE_TERM_DAYS.find(d=>d===value),
              selectedMaturity:undefined,limit:'',depot:s.depot==='title'?'':s.depot})} />}
        {!bodyId ? <Blank>{t.suspendedHint}</Blank> :
          book.state === 'loading' ? <Signal lang={lang} text={t.loadingBook} /> :
          book.state === 'error' ? <Signal lang={lang} error={book.error} retry={refresh} /> :
          <Depth book={book.data} setLimit={price => {
            set({ ...s, limit: decimal(price, 6, lang) });
            jump();
          }} />}
      </>}
    </section>
    {place && bodyId && book.state === 'ready' && <OrderPad selection={s} set={set} place={place} book={book.data} />}
  </div>;
}
