/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
import { ArrowLeftRight, Rocket, ShieldAlert, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ALL_RESOURCE_IDS, formatWatch, GAME_DAY_SECONDS, isExchangeResource, lineId,
  RESCUE, rescueParty, rescueStores, resourceName, SUPPLY_FORECAST_DAYS,
  type Language, type OwnGood, type RescueLine, type RescueOrder, type RescueReading, type RescueReply,
  type RescueState, type RescueTable as Table, type TableGood, type TableLine,
} from '@atg/shared';
import { call, type ApiError, type PlanetDetail } from '../api';
import { HelpMark } from '../codex/help';
import { ConfirmCheck } from '../components/ConfirmCheck';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { useDialogFocus } from '../components/useDialogFocus';
import { durationPair } from '../hooks/durations';
import { formatPeople } from '../i18n/displayUnits';
import { tableWords } from '../i18n/exchangeTable';
import { peopleLabels } from '../i18n/peopleLabels';
import { problemText } from '../i18n/problems';
import { rescueWords } from '../i18n/rescue';
import { useLanguage } from '../i18n/session';
import { statsLabels } from '../i18n/statsLabels';
import { MyOffer, TheirOffer } from './ExchangeTable';
import { TableCells, type HoldKeys } from './TableHolds';
import { gramMass } from './tableAmounts';
import { withLine, withoutLine } from './tableLink';
import './rescue.css';

function order(world: string, viewer: string, body: RescueOrder) {
  return call<RescueReply>('POST', `/planets/${world}/rescue`, body, viewer);
}

/** The one entrance, on the owner's census. */
export function RescueCall({ world, viewer, state, show }: {
  world: string; viewer: string; state: RescueState; show: (table: Table) => void;
}) {
  const lang = useLanguage(), t = rescueWords[lang];
  const [busy, setBusy] = useState(false), [error, fail] = useState<unknown>();
  const summon = async () => {
    if (busy) return;
    setBusy(true);
    fail(undefined);
    try {
      const reply = await order(world, viewer, { kind: 'call' });
      if (reply.kind === 'table') show(reply.table);
    } catch (reason) { fail(reason); }
    finally { setBusy(false); }
  };
  return <div className="rescue-state" data-testid="rescue-state" tabIndex={-1}>
    {state.lost && <strong>{t.loss}</strong>}
    {state.nextAt ? <p role="status">{t.next} · <time dateTime={state.nextAt}>
      {formatWatch(lang, Date.parse(state.nextAt), true)}</time></p>
      : state.blocked ? <p>{t[state.blocked]}</p>
      : state.lost && <button className="hw-key meet-main" type="button" data-testid="rescue-call"
        disabled={busy} onClick={() => void summon()}><Rocket size={18} aria-hidden />{t.call}</button>}
    {error != null && <p role="alert">{problemText(error, lang, true)}</p>}
  </div>;
}

const days = (n: number, scale: number, lang: Language) => durationPair(n * GAME_DAY_SECONDS * 1000, scale, lang);

function Outlook({ quote, scale }: { quote: RescueReading; scale: number }) {
  const lang = useLanguage(), t = rescueWords[lang], words = statsLabels[lang];
  const alarms = (['water', 'food', 'oxygen'] as const).flatMap(key => {
    const end = quote.warnings[key];
    return end ? [{ key, end }] : [];
  }).sort((a, b) => a.end.days - b.end.days);
  return <div data-testid="rescue-outlook" className="rescue-outlook" data-danger={!!alarms.length || undefined}>
    {alarms.length ? <>
      <strong><ShieldAlert size={18} aria-hidden />{t.short}</strong>
      <ul>{alarms.map(({ key, end }) => <li key={key}>
        <b>{words.supply[key]}</b>{end.hungry?.map(p => ' · ' + peopleLabels[lang].names[p])}
        {' · '}{end.days > 0 ? words.left(days(end.days, scale, lang)) : words.empty}
        {end.cause && <> · {words.needs(resourceName(lang, end.cause.resource))}</>}
      </li>)}</ul>
    </> : <strong>{t.safe(days(SUPPLY_FORECAST_DAYS, scale, lang))}</strong>}
    {quote.homeless && <p>{t.homes}</p>}
    {quote.crowded && <p>{t.crowd}</p>}
  </div>;
}

function group(n: number): TableGood[] {
  return !n ? [] : [{ kind: 'people', people: rescueParty(n), trades: {} },
    ...Object.entries(rescueStores(n)).map(([key, tons]) => ({ kind: 'resource' as const, key, tons }))];
}

function own(world: string, { key, tons }: RescueLine): OwnGood {
  return { kind: 'resource', key, tons, line: { kind: 'resource', ship: world, key, tons } };
}

function stockOf(table: Table, id: string) {
  return ALL_RESOURCE_IDS.flatMap(key => {
    const tons = table.stock[key] ?? 0;
    return tons > 0 ? [own(id, { key, tons })] : [];
  });
}

/** Use the two offers and the hold editor of the table. The other
 * side is a firm quote. Only the server can replace its ticket. */
export function RescueTable({ initial, planet, viewer, scale, onLanding, done }: {
  initial: Table; planet: PlanetDetail; viewer: string; scale: number;
  onLanding?: (show: boolean) => void; done: (nextAt?: string, refresh?: boolean) => void;
}) {
  const lang = useLanguage(), t = rescueWords[lang], words = tableWords[lang];
  const [landing, land] = useState(!!onLanding);
  const [table, read] = useState(initial);
  const offer = table.offered.map(item => own(planet.id, item));
  const [checked, check] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState<unknown>();
  const [expired, expire] = useState(false);
  const [editors, edit] = useState<string[]>([]);
  const lock = useRef(false), finished = useRef(false);
  const exit = useRef<HTMLButtonElement>(null), warning = useRef<HTMLDivElement>(null);
  const reason = error as ApiError | undefined;
  const retired = [401, 403, 404].includes(reason?.status ?? 0) ||
    ['rescueGone', 'rescueWaiting', 'rescueUnavailable'].includes(reason?.detail?.key ?? '');
  const closed = expired || retired;
  const { visit, until, quote, minimum } = table;
  const count = quote?.count ?? 0;
  const send = (request: RescueOrder) => order(planet.id, viewer, request);
  const leave = () => {
    if (lock.current || finished.current) return;
    finished.current = true;
    if (!closed) void send({ kind: 'leave', visit }).catch(() => undefined);
    done(undefined, closed);
  };
  const dialog = useDialogFocus(leave);
  const confirm = useId(), review = useId();
  useEffect(() => {
    if (!landing || !onLanding) return;
    onLanding(true);
    const end = setTimeout(() => land(false), 3200);
    return () => { clearTimeout(end); onLanding(false); };
  }, [landing, onLanding]);
  useEffect(() => {
    const end = setTimeout(() => { check(false); expire(true); }, table.remainingMs);
    return () => clearTimeout(end);
  }, [table.remainingMs]);
  useEffect(() => { if (!landing) exit.current?.focus(); }, [landing, closed]);
  useEffect(() => { if (warning.current) warning.current.scrollTop = 0; }, [table, error]);
  const editing = useCallback((id: string, open: boolean) => {
    if (open) check(false);
    edit(was => open ? [...was, id] : was.filter(other => other !== id));
  }, []);

  const change = async (lines: TableLine[]) => {
    if (lock.current || closed) return false;
    const items = lines.flatMap(line => line.kind === 'resource' && isExchangeResource(line.key)
      ? [{ key: line.key, tons: line.tons }] : []);
    lock.current = true;
    check(false);
    setBusy(true);
    fail(undefined);
    try {
      const reply = await send({ kind: 'offer', visit, lines: items });
      if (reply.kind !== 'table') return false;
      read(reply.table);
      return true;
    } catch (reason) { fail(reason); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const lines = offer.map(g => g.line);
  const keys: HoldKeys = {
    wholeGrams: true, editing,
    put: line => change(withLine(lines, line)),
    takeOff: id => change(withoutLine(lines, id)),
  };
  const ready = !!quote?.ticket && !busy && !closed && !editors.length && error == null;
  const agree = async () => {
    if (lock.current || !ready || !checked || !quote?.ticket) return;
    lock.current = true;
    setBusy(true);
    check(false);
    try {
      const reply = await send({ kind: 'agree', visit, ticket: quote.ticket, confirmed: true });
      if (reply.kind === 'landed') { finished.current = true; done(reply.nextAt); }
    } catch (reason) { fail(reason); }
    finally { lock.current = false; setBusy(false); }
  };

  const goods = stockOf(table, planet.id);
  const price = (good: OwnGood) => {
    if (good.kind !== 'resource') return;
    if (!count) return { amount: gramMass(good.tons, lang) };
    const due = quote?.paid.find(line => line.key === good.key)?.tons ?? 0;
    return { amount: gramMass(due, lang), left: due < good.tons ? t.keep(gramMass(good.tons - due, lang)) : undefined };
  };
  const oreT = quote?.paid.find(line => line.key === 'ore')?.tons ?? 0;
  const groupSize = t.group(formatPeople(lang, RESCUE.min), formatPeople(lang, RESCUE.max));
  return <div ref={dialog} role="dialog" aria-modal="true" tabIndex={-1} aria-busy={busy}
    aria-label={landing ? t.landing : words.title} className={landing ? 'rescue-arrival' : 'hw-window-layer meet-layer'}>
    {landing ? <div className="rescue-caption" data-testid="rescue-landing">
      <strong role="status">{t.landing} · {planet.name}</strong>
      <button type="button" className="hw-key" onClick={() => land(false)}>{t.show}</button>
    </div> : <div className="hw-window meet-window table-window rescue-table">
      <header className="hw-window__header">
        <ArrowLeftRight size={22} aria-hidden />
        <div className="hw-window__name">
          <h2>{words.title}</h2>
          {!closed && <p className="table-left">{t.leaves} · <time dateTime={until}>
            {formatWatch(lang, Date.parse(until), true, false)}</time></p>}
        </div>
        <HelpMark topic="rescue" />
        <button ref={exit} type="button" className="hw-key" disabled={busy} aria-label={words.back} onClick={leave}>
          <X size={18} aria-hidden /></button>
      </header>
      {closed ? <div className="hw-window__glass">
        <p role="alert">{retired ? problemText(error, lang, true) : t.left}</p>
      </div> : <>
        <div className="table-head">
          <div className="table-sides">
            <MyOffer offer={offer} keys={keys} price={price} empty={goods.length ? t.choose : words.emptyHold} heading={count ? t.paid : words.mine} />
            <TheirOffer pinParty title={t.ship} goods={group(count)} empty={<>
              {groupSize}<br />{t.example(resourceName(lang, minimum.key), gramMass(minimum.tons, lang))}
            </>}>
              {!!count && <div className="table-sum">{t.supplies(days(RESCUE.supplyDays, scale, lang))}</div>}
            </TheirOffer>
          </div>
          <div ref={warning} className="rescue-reading" id={review} aria-live="polite" tabIndex={0}>
            {error != null ? <div className="rescue-refusal"><p role="alert">{problemText(error, lang, true)}</p>
              <button type="button" className="hw-key" onClick={() => void change(lines)}>{t.again}</button></div>
              : busy ? <p role="status">{t.wait}</p>
              : quote && !!count ? <>
                <Outlook quote={quote} scale={scale} />
                <FirstMineNotice world={planet} oreT={oreT} />
              </> : offer.length > 0 && <p role="status" className="meet-warning">{t.low}</p>}
            <p className="rescue-limit">{t.limit(RESCUE.cooldownHours)}</p>
          </div>
          <div className="rescue-accord">
            <ConfirmCheck id={confirm} checked={checked} disabled={!ready} onChange={check} />
            <button type="button" data-testid="rescue-agree" className="hw-key meet-main" disabled={!ready || !checked}
              aria-describedby={confirm + ' ' + review} onClick={() => void agree()}>{t.buy}</button>
          </div>
        </div>
        <div className="hw-window__glass">
          <section className="table-holds" aria-labelledby="rescue-holds">
            <h3 id="rescue-holds">{t.stock} · {planet.name}</h3>
            {goods.length ? <TableCells goods={goods} laid={new Map(offer.map(g => [lineId(g.line), g]))} keys={keys} />
              : <p>{t.none}</p>}
          </section>
        </div>
      </>}
    </div>}
  </div>;
}
