/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import { Armchair, ArrowLeftRight, Check, Circle, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  fits, lineId, portMass, resourceName, TABLE_LINES,
  type OwnGood, type TableGood, type TableReading, type TableShortage,
} from '@atg/shared';
import { HelpMark } from '../codex/help';
import { ResourceIcon } from '../components/InventoryVisuals';
import { useDialogFocus } from '../components/useDialogFocus';
import { remainingPair } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { formatPeople } from '../i18n/displayUnits';
import { tableWords } from '../i18n/exchangeTable';
import { localHull } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import { explain } from './orders';
import { plain, readGood, TablePicture } from './TableGoods';
import { TableHolds, type HoldKeys } from './TableHolds';
import { useTable, withLine, withoutLine } from './tableLink';
import './meetings.css';
import './exchangeTable.css';

/** « Fits », or what does not go through and in whose ships. */
export function Room({ short, mine }: { short: TableShortage; mine: boolean }) {
  const lang = useLanguage(), t = tableWords[lang];
  const amount = (key: keyof TableShortage, n: number) =>
    key === 'berths' ? formatPeople(lang, n) : key === 'vehicles' ? plain(lang, n) : portMass(lang, n);
  const lacks = (Object.keys(t.missing) as (keyof TableShortage)[]).filter(key => short[key]);
  return <div className="table-room" data-short={!fits(short) || undefined}>
    <span className="table-sr">{t.room}</span>
    {fits(short) ? <strong><Check size={16} aria-hidden /> {t.fits}</strong>
      : <ul>{lacks.map(key => <li key={key}>{t.missing[key](amount(key, short[key]!), mine)}</li>)}</ul>}
  </div>;
}

/** The one line under an offer: what it is worth, and whether it goes into the
 * holds of the captain who receives it. */
function Sum({ value, goods, short, mine }: { value: number; goods: number; short?: TableShortage; mine: boolean }) {
  const lang = useLanguage(), t = tableWords[lang];
  const room = short && (goods > 0 || !fits(short)) ? short : undefined;
  if (!goods && !room) return null;
  return <div className="table-sum">
    {goods > 0 && <p className="table-worth">
      <span>{t.worth}</span>
      <ResourceIcon resource="fuel_cells" size={18} decorative />
      <strong>{value > 0 ? portMass(lang, value) : t.worthless}</strong>
      {value > 0 && <span className="table-sr">{resourceName(lang, 'fuel_cells')}</span>}
    </p>}
    {room && <Room short={room} mine={mine} />}
  </div>;
}

/** A good on the table. With a key, the whole chip takes it off. */
type ChipPrice = { amount: string; left?: string };
function Chip({ good, ship, take, price, inHeading }: {
  good: TableGood; ship?: string; take?: () => void; price?: ChipPrice; inHeading?: boolean;
}) {
  const lang = useLanguage(), t = tableWords[lang], more = useId();
  const { name, amount, notes } = readGood(good, lang);
  const from = ship && `${t.from} ${ship}`;
  const body = <>
    <TablePicture good={good} size={32} />
    <span className="table-text" id={more}>
      <span><strong>{name}</strong>{!inHeading && <> <span className="table-amount">{price?.amount ?? amount}</span></>}</span>
      {price?.left && <span>{price.left}</span>}
      {notes.map(note => <span key={note}>{note}</span>)}
      {from && <span>{from}</span>}
    </span>
  </>;
  return <li>{take
    ? <button type="button" className="table-chip" aria-label={t.take(from ? `${name}, ${from}` : name)} aria-describedby={more}
      onClick={take}>{body}<X size={16} aria-hidden /></button>
    : <div className="table-chip">{body}</div>}</li>;
}

export function MyOffer({ offer, keys, stock = [], price, empty, heading, children }: {
  offer: OwnGood[]; keys: HoldKeys; stock?: TableReading['stock']; price?: (good: OwnGood) => ChipPrice | undefined;
  empty?: string; heading?: string; children?: ReactNode;
}) {
  const lang = useLanguage(), t = tableWords[lang];
  const title = useRef<HTMLHeadingElement>(null), list = useRef<HTMLUListElement>(null);
  const next = useRef<number>();
  const names = new Map(stock.map(s => [s.ship.id, localHull(s.ship, lang).name]));
  // The ship is named only where two lines would otherwise read the same.
  const called = offer.map(good => readGood(good, lang).name);
  const source = (good: OwnGood, i: number) =>
    good.line.kind !== 'character' && called.indexOf(called[i]!) !== called.lastIndexOf(called[i]!)
      ? names.get(good.line.ship) : undefined;
  // The key that was pressed has left with its good.
  useEffect(() => {
    if (next.current === undefined) return;
    const left = list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [];
    (left[Math.min(next.current, left.length - 1)] ?? title.current)?.focus();
    next.current = undefined;
  }, [offer.length]);
  const drop = async (id: string, i: number) => {
    next.current = i;
    if (!await keys.takeOff(id)) next.current = undefined;
  };
  return <section className="hw-block table-side" aria-labelledby="table-mine">
    <h3 id="table-mine" ref={title} tabIndex={-1}>{heading ?? t.mine}</h3>
    {offer.length ? <ul className="table-chips" ref={list}>{offer.map((good, i) => {
      const id = lineId(good.line);
      return <Chip key={id} good={good} ship={source(good, i)} price={price?.(good)} take={() => void drop(id, i)} />;
    })}</ul> : <p className="table-none">{empty ?? t.nothing}</p>}
    {children}
  </section>;
}

export function TheirOffer({ goods, title, empty, pinParty, children }: {
  goods?: TableGood[]; title?: string; empty?: ReactNode; pinParty?: boolean; children?: ReactNode;
}) {
  const lang = useLanguage(), t = tableWords[lang];
  const party = pinParty && goods?.[0]?.kind === 'people' ? readGood(goods[0], lang) : undefined;
  return <section className="hw-block table-side" aria-labelledby="table-theirs">
    <h3 id="table-theirs" aria-live={pinParty ? 'polite' : undefined}>
      {title ?? t.theirs}{party && <> · <span className="table-amount">{party.amount}</span></>}
    </h3>
    {!goods ? <p className="table-chair"><Armchair size={40} aria-hidden /></p>
      : goods.length ? <ul className="table-chips" tabIndex={0} aria-labelledby="table-theirs">{goods.map((good, i) =>
        <Chip key={'key' in good ? good.kind + good.key + i : good.kind + i} good={good} inHeading={!!party && i === 0} />)}</ul>
        : <p className="table-none">{empty ?? t.nothingYet}</p>}
    {children}
  </section>;
}

/** Why my key takes no order. The server checks the same things again. */
export function obstacle(r: TableReading): 'alone' | 'empty' | 'short' | null {
  if (!r.here || !r.theirs) return 'alone';
  if (!r.mine.offer.length && !r.theirs.offer.length) return 'empty';
  return fits(r.mine.short) && fits(r.theirs.short) ? null : 'short';
}

export function Agreements({ reading, agree }: { reading: TableReading; agree: (yes: boolean) => void }) {
  const t = tableWords[useLanguage()];
  const { mine, theirs } = reading;
  const stop = mine.agreed ? null : obstacle(reading);
  const note = mine.agreed ? t.takeBack : stop && t[stop];
  return <div className="table-accord">
    <div className="table-mine-accord">
      <button type="button" className={'hw-key table-agree' + (mine.agreed || stop ? '' : ' meet-main')} aria-pressed={mine.agreed}
        aria-disabled={!!stop || undefined} aria-describedby={note ? 'table-note' : undefined}
        onClick={() => { if (!stop) agree(!mine.agreed); }}>
        {mine.agreed && <Check size={22} aria-hidden />}{mine.agreed ? t.agreed : t.agree}
      </button>
      {/* The two offers already show an empty chair, an empty table or what does not fit. */}
      {note && <p id="table-note" className={stop ? 'table-sr' : undefined}>{note}</p>}
    </div>
    <p className="table-plate" role="status" data-agreed={theirs?.agreed || undefined}>
      {!theirs ? null : theirs.agreed ? <Check size={22} aria-hidden /> : <Circle size={20} aria-hidden />}
      <strong>{!theirs ? t.away : theirs.agreed ? t.yes : t.no}</strong>
    </p>
  </div>;
}

/** The second hand turns here alone, not over both holds. */
function TimeLeft({ until, scale }: { until: number; scale: number }) {
  const lang = useLanguage(), now = useCalendarClock();
  return <p className="table-left">{tableWords[lang].left} {remainingPair(Math.max(0, until - now), scale, lang)}</p>;
}

const NAMED = 3;
export function TableNews({ reading, finished }: { reading: TableReading; finished: boolean }) {
  const lang = useLanguage(), t = tableWords[lang];
  const { cancelled, last, wayHome } = reading;
  const names = (ids: string[]) => {
    const known = reading.stock.filter(s => ids.includes(s.ship.id)).map(s => localHull(s.ship, lang).name);
    return known.slice(0, NAMED).join(', ') + (known.length > NAMED ? ' ' + t.others(known.length - NAMED) : '');
  };
  // The confirmation leaves with the first good of a new offer.
  const done = finished && !!last && !reading.mine.offer.length && !reading.theirs?.offer.length;
  return <div role="status" className="table-news">
    {done && <p className="table-done"><Check size={18} aria-hidden /> {t.done}</p>}
    {cancelled && <p className="meet-warning table-lost">
      {t.cancelled[cancelled.reason][cancelled.mine === null ? 'any' : cancelled.mine ? 'mine' : 'theirs']} {t.lostAgreement}</p>}
    {wayHome.fuel.length > 0 && <p className="meet-warning">{t.fuelHome} <strong>{names(wayHome.fuel)}</strong></p>}
    {wayHome.supplies.length > 0 && <p className="meet-warning">{t.storesHome} <strong>{names(wayHome.supplies)}</strong></p>}
  </div>;
}

type BoardState = Pick<ReturnType<typeof useTable>, 'reading' | 'fault' | 'refusal' | 'closed' | 'finished'>;
/** Everything the window shows, from a reading alone. */
export function TableBoard({ reading, fault, refusal, closed, finished, full, partner, scale, keys, agree, close, exit }: BoardState & {
  full: boolean; partner: string; scale: number; keys: HoldKeys; agree: (yes: boolean) => void; close: () => void;
  exit?: Ref<HTMLButtonElement>;
}) {
  const lang = useLanguage(), t = tableWords[lang];
  return <>
    <header className="hw-window__header">
      <ArrowLeftRight size={22} aria-hidden />
      <div className="hw-window__name">
        <h2 id="table-title">{t.title}</h2>
        <p dir="auto">{partner}</p>
        {reading && !closed && <TimeLeft until={reading.until} scale={scale} />}
      </div>
      <HelpMark topic="table" />
      <button ref={exit} type="button" className="hw-key" aria-label={t.back} onClick={close}><X size={18} aria-hidden /></button>
    </header>
    {closed || !reading ? <div className="hw-window__glass meet-stack">
      {closed ? <>
        <p role="alert">{t.closed}</p>
        {finished && <p className="table-done"><Check size={18} aria-hidden /> {t.done}</p>}
        <button type="button" className="hw-key" onClick={close}>{t.back}</button>
      </> : <p role={fault ? 'alert' : 'status'}>{fault ? explain(fault.reason, lang) : t.loading}</p>}
    </div> : <>
      <div className="table-head">
        <div className="table-sides">
          <MyOffer offer={reading.mine.offer} stock={reading.stock} keys={keys}>
            <Sum value={reading.mine.value} goods={reading.mine.offer.length} short={reading.theirs?.short} mine={false} />
          </MyOffer>
          <TheirOffer goods={reading.theirs?.offer}>
            {reading.theirs && <Sum value={reading.theirs.value} goods={reading.theirs.offer.length} short={reading.mine.short} mine />}
          </TheirOffer>
        </div>
        <Agreements reading={reading} agree={agree} />
        <div className="table-alerts">
          {fault && <p role="alert" className="meet-warning">{t.lost}</p>}
          {refusal && <p role="alert" className="meet-warning">{explain(refusal.reason, lang, true)}</p>}
          {full && <p role="alert" className="meet-warning">{t.full}</p>}
          <TableNews reading={reading} finished={finished} />
        </div>
      </div>
      <div className="hw-window__glass"><TableHolds reading={reading} keys={keys} /></div>
    </>}
  </>;
}

export function TableWindow({ channel, partner, viewer, scale, close }: {
  channel: string; partner: string; viewer: string; scale: number; close: () => void;
}) {
  const { reading, fault, refusal, closed, busy, finished, offer, agree } = useTable(channel, viewer);
  const [full, setFull] = useState(false);
  const panel = useDialogFocus(close);
  const exit = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (closed) exit.current?.focus(); }, [closed]);
  const keys: HoldKeys = {
    put: async line => {
      const lines = reading?.mine.offer ?? [];
      const over = lines.length >= TABLE_LINES && !lines.some(g => lineId(g.line) === lineId(line));
      setFull(over);
      return !over && offer(was => withLine(was, line));
    },
    takeOff: id => { setFull(false); return offer(was => withoutLine(was, id)); },
  };
  return <div className="hw-window-layer meet-layer">
    <div className="hw-window meet-window table-window" role="dialog" aria-modal="true" tabIndex={-1}
      aria-labelledby="table-title" aria-busy={busy} ref={panel}>
      <TableBoard {...{ reading, fault, refusal, closed, finished, full, partner, scale, keys, close, exit }}
        agree={yes => void agree(yes)} />
    </div>
  </div>;
}
