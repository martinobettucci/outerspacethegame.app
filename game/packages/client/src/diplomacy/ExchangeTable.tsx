/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import { Armchair, ArrowLeftRight, Check, Circle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  fits, lineId, portMass, TABLE_LINES,
  type TableGood, type TableReading, type TableShortage,
} from '@atg/shared';
import { HelpMark } from '../codex/help';
import { useDialogFocus } from '../components/useDialogFocus';
import { remainingPair } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { formatPeople } from '../i18n/displayUnits';
import { tableWords } from '../i18n/exchangeTable';
import { localHull } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import { explain } from './orders';
import { GoodText, plain, readGood, TablePicture, TableReceipt, TableValue } from './TableGoods';
import { TableHolds, type HoldKeys } from './TableHolds';
import { useTable, withLine, withoutLine } from './tableLink';
import './meetings.css';
import './exchangeTable.css';

/** « Fits », or what is missing and nothing else of the hold. */
export function Room({ short }: { short: TableShortage }) {
  const lang = useLanguage(), t = tableWords[lang];
  const amount = (key: keyof TableShortage, n: number) =>
    key === 'berths' ? formatPeople(lang, n) : key === 'vehicles' ? plain(lang, n) : portMass(lang, n);
  const lacks = (Object.keys(t.missing) as (keyof TableShortage)[]).filter(key => short[key]);
  return <div className="table-room" data-short={!fits(short) || undefined}>
    <span>{t.room}</span>
    {fits(short) ? <strong><Check size={16} aria-hidden /> {t.fits}</strong>
      : <ul>{lacks.map(key => <li key={key}>{t.missing[key](amount(key, short[key]!))}</li>)}</ul>}
  </div>;
}

function MyOffer({ reading, keys }: { reading: TableReading; keys: HoldKeys }) {
  const lang = useLanguage(), t = tableWords[lang];
  const { offer } = reading.mine;
  const title = useRef<HTMLHeadingElement>(null), list = useRef<HTMLUListElement>(null);
  const next = useRef<number>();
  const names = new Map(reading.stock.map(s => [s.ship.id, localHull(s.ship, lang).name]));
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
    <h3 id="table-mine" ref={title} tabIndex={-1}>{t.mine}</h3>
    {offer.length ? <ul className="table-goods" ref={list}>{offer.map((good, i) => {
      const id = lineId(good.line);
      return <li key={id} className="table-good"><TablePicture good={good} />
        <GoodText good={good} source={good.line.kind === 'character' ? undefined : names.get(good.line.ship)} />
        <button type="button" className="hw-key" aria-label={t.take(readGood(good, lang).name)} onClick={() => void drop(id, i)}>
          <X size={18} aria-hidden /></button>
      </li>;
    })}</ul> : <p>{t.nothing}</p>}
    <div className="table-sum"><TableValue value={reading.mine.value} goods={offer} />
      {reading.here && <Room short={reading.mine.short} />}</div>
  </section>;
}

function TheirOffer({ theirs }: { theirs: TableReading['theirs'] }) {
  const t = tableWords[useLanguage()];
  const goods: TableGood[] = theirs?.offer ?? [];
  return <section className="hw-block table-side" aria-labelledby="table-theirs">
    <h3 id="table-theirs">{t.theirs}</h3>
    {!theirs ? <p className="table-chair"><Armchair size={26} aria-hidden /> {t.chair}</p>
      : goods.length ? <ul className="table-goods">{goods.map((good, i) =>
        <li key={'key' in good ? good.kind + good.key + i : good.kind + i} className="table-good">
          <TablePicture good={good} /><GoodText good={good} /></li>)}</ul>
        : <p>{t.nothingYet}</p>}
    {theirs && <div className="table-sum"><TableValue value={theirs.value} goods={goods} /><Room short={theirs.short} /></div>}
  </section>;
}

/** Why my key takes no order. The server checks the same things again. */
export function obstacle(r: TableReading): 'alone' | 'empty' | 'short' | null {
  if (!r.here || !r.theirs) return 'alone';
  if (!r.mine.offer.length && !r.theirs.offer.length) return 'empty';
  return fits(r.mine.short) && fits(r.theirs.short) ? null : 'short';
}

export function Agreements({ reading, partner, agree }: { reading: TableReading; partner: string; agree: (yes: boolean) => void }) {
  const t = tableWords[useLanguage()];
  const { mine, theirs } = reading;
  const stop = mine.agreed ? null : obstacle(reading);
  const note = mine.agreed ? t.takeBack : stop ? t[stop] : theirs?.agreed ? t.second : t.first;
  return <footer className="hw-window__footer table-footer">
    <div>
      <button type="button" className={'hw-key table-agree' + (mine.agreed || stop ? '' : ' meet-main')} aria-pressed={mine.agreed}
        aria-disabled={!!stop || undefined} aria-describedby="table-note" onClick={() => { if (!stop) agree(!mine.agreed); }}>
        {mine.agreed && <Check size={22} aria-hidden />}{mine.agreed ? t.agreed : t.agree}
      </button>
      <p id="table-note">{note}</p>
    </div>
    <div>
      <p className="table-plate" role="status" data-agreed={theirs?.agreed || undefined}>
        {!theirs ? <Armchair size={22} aria-hidden /> : theirs.agreed ? <Check size={22} aria-hidden /> : <Circle size={20} aria-hidden />}
        <strong>{!theirs ? t.away : theirs.agreed ? t.yes : t.no}</strong>
      </p>
      <p dir="auto">{partner}</p>
    </div>
  </footer>;
}

/** The second hand turns here alone, not over both holds. */
function TimeLeft({ until, scale }: { until: number; scale: number }) {
  const lang = useLanguage(), now = useCalendarClock();
  return <p className="table-left">{tableWords[lang].left} · {remainingPair(Math.max(0, until - now), scale, lang)}</p>;
}

const NAMED = 3;
export function TableNews({ reading, finished }: { reading: TableReading; finished: boolean }) {
  const lang = useLanguage(), t = tableWords[lang];
  const { cancelled, last, wayHome } = reading;
  const names = (ids: string[]) => {
    const known = reading.stock.filter(s => ids.includes(s.ship.id)).map(s => localHull(s.ship, lang).name);
    return known.slice(0, NAMED).join(', ') + (known.length > NAMED ? ' ' + t.others(known.length - NAMED) : '');
  };
  return <div role="status" className="table-news">
    {finished && last && <div className="table-done"><p><Check size={18} aria-hidden /> {t.done}</p><TableReceipt exchange={last} /></div>}
    {cancelled && <p className="meet-warning table-lost">
      {t.cancelled[cancelled.reason][cancelled.mine === null ? 'any' : cancelled.mine ? 'mine' : 'theirs']} {t.lostAgreement}</p>}
    {wayHome.fuel.length > 0 && <p className="meet-warning">{t.fuelHome} <strong>{names(wayHome.fuel)}</strong></p>}
    {wayHome.supplies.length > 0 && <p className="meet-warning">{t.storesHome} <strong>{names(wayHome.supplies)}</strong></p>}
  </div>;
}

export function TableWindow({ channel, partner, viewer, scale, close }: {
  channel: string; partner: string; viewer: string; scale: number; close: () => void;
}) {
  const lang = useLanguage(), t = tableWords[lang];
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
      <div className="hw-window__glass meet-stack">
        {closed ? <>
          <p role="alert">{t.closed}</p>
          {finished && reading?.last && <TableReceipt exchange={reading.last} />}
          <button type="button" className="hw-key" onClick={close}>{t.back}</button>
        </> : !reading ? <p role={fault ? 'alert' : 'status'}>{fault ? explain(fault.reason, lang) : t.loading}</p> : <>
          {fault && <p role="alert" className="meet-warning">{t.lost}</p>}
          {refusal && <p role="alert" className="meet-warning">{explain(refusal.reason, lang, true)}</p>}
          {full && <p role="alert" className="meet-warning">{t.full}</p>}
          <TableNews reading={reading} finished={finished} />
          <div className="table-sides"><MyOffer reading={reading} keys={keys} /><TheirOffer theirs={reading.theirs} /></div>
          <p>{t.valueHint}</p>
          <TableHolds reading={reading} keys={keys} />
        </>}
      </div>
      {reading && !closed && <Agreements reading={reading} partner={partner} agree={yes => void agree(yes)} />}
    </div>
  </div>;
}
