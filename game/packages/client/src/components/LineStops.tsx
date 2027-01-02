/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
import { formatDeadline } from '../i18n/devClock';
import { useId, useState } from 'react';
import { ArrowRight, CornerUpLeft, MapPin, Pause, Play } from 'lucide-react';
import {
  ALL_RESOURCE_IDS, GAME_DAY_SECONDS, KG_PER_TONNE, LINE_STOP_DAYS,
  isExchangeResource, validExchangeQuantity, portMass, resourceName, type Language, type LineJourney, type LineOrder, type LineToll,
  type LineWorld, type lineReserves, type ResourceId,
} from '@atg/shared';
import { HelpMark } from '../codex/help';
import { api, type GalaxyBody, type ShipView } from '../api';
import { durationPair, remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { routeValue } from '../i18n/issuedNames';
import { linePlace, linePrice, lineWords } from '../i18n/lineStops';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { FuelTender } from '../payment/FuelTender';
import { purseOf, useFuelTender } from '../payment/tender';
import '../styles/lineStops.css';

const units = (amount: number, lang: Language) => routeValue(amount, lang, 3) + '\u00a0u';
const days = (count: number, scale: number | null, lang: Language) =>
  durationPair(count * GAME_DAY_SECONDS * 1000, scale, lang);

export function StopList({ lang, stops, reserve, scale, warning, arrival, crew = true }: {
  lang: Language; stops: LineWorld[]; reserve?: ReturnType<typeof lineReserves>; scale: number | null;
  warning?: boolean; arrival?: number | null; crew?: boolean;
}) {
  const t = lineWords[lang];
  return <section className="line-stops" aria-label={t.stops}>
    {warning && <p className="line-warning">{t.warning}</p>}
    {!!stops.length && <>
      <strong><MapPin size={15} aria-hidden /> {t.stops}</strong>
      <ol>{stops.map(w => <li key={w.id}>
        <b>{w.name}</b>
        <span>{days(LINE_STOP_DAYS, scale, lang)}</span>
        <span>{w.toll ? linePrice(w.toll, lang) + ' ' + t.each : t.free}</span>
      </li>)}</ol>
    </>}
    {arrival != null && <span>{t.eta} · {formatDeadline(lang, arrival, true)}</span>}
    {reserve && <StopSupplies lang={lang} reserve={reserve} scale={scale} crew={crew} />}
  </section>;
}

export function StopSupplies({ reserve, lang, scale, crew }: {
  reserve: ReturnType<typeof lineReserves>; lang: Language; scale: number | null; crew: boolean;
}) {
  const t = lineWords[lang];
  return <div className="line-supplies">
    {reserve.days > 0 && <span>{t.hover} · {units(reserve.hover, lang)}</span>}
    {reserve.spareHover > 0 && <span>{t.spare} · {units(reserve.spareHover, lang)}</span>}
    {crew && <span>{t.pack} · {days(reserve.packDays, scale, lang)}</span>}
  </div>;
}

export function StopSummary({ line, lang, now }: { line: LineJourney; lang: Language; now: number }) {
  const t = lineWords[lang], scale = useTimeBasis(), held = line.held;
  return <div className="line-summary" role="status">
    {held && <>
      <strong>{t.at} {held.world.name}</strong>
      {now < held.until && <>
        <span>{t.until} · {formatDeadline(lang, held.until, true)}</span>
        <span>{remainingPair(held.until - now, scale, lang)}</span>
        {held.surprise && <span>{t.protected}</span>}
      </>}
      <span data-alert={held.reason !== 'day' || undefined}>
        {held.returning ? t.returning : held.reason === 'day' && now >= held.until ? t.loading : t.reason[held.reason]}
        {held.returning && held.reason !== 'day' && <> {t.reason[held.reason]}</>}
      </span>
      {held.together && <span>{t.group}</span>}
      <span>{t.goal} · {linePlace(line.to, lang)}</span>
      {(held.onwardFuel > 0 || held.returnFuel > 0) &&
        <span>{t.onward} · {units(held.onwardFuel, lang)}<br/>{t.home} · {units(held.returnFuel, lang)}</span>}
    </>}
    {line.free && <strong>{t.free}</strong>}
    {(line.stops.length > 0 || held && line.arrival != null) &&
      <StopList lang={lang} stops={line.stops} scale={scale} arrival={line.arrival} />}
  </div>;
}

type Send = (order: LineOrder) => Promise<void>;

function StopPayment({ ship, ticket, price, bodyId, busy, send, required }: {
  ship: ShipView; ticket: string; price: LineToll; bodyId: string; busy: boolean; send: Send; required: number;
}) {
  const lang = useLanguage(), t = lineWords[lang];
  const tender = useFuelTender({ bodyId, resource: price.resource, dueT: price.tons, purse: purseOf(ship), service: true,
    mass: tons => portMass(lang, tons) });
  const charges = [
    ...(tender.goodT ? [linePrice({ resource: price.resource, tons: tender.goodT }, lang)] : []),
    ...(tender.signature ? [linePrice({ resource: tender.signature.resource, tons: tender.signature.maxT }, lang)] : []),
  ];
  const [signature, review] = useState('');
  const current = JSON.stringify([ticket, price, tender.goodT, tender.signature]);
  const signing = current === signature && !tender.reason;
  const amount = charges.join(' + ') || linePrice(price, lang);
  return <div className="line-payment">
    <strong>{t.price} · {linePrice(price, lang)}</strong>
    <FuelTender tender={tender} />
    {tender.reason && <small>{tender.reason}</small>}
    {tender.picked && tender.picked.parts.fromTankT > 0 && tender.leftT < required &&
      <span data-alert>{t.change}</span>}
    <button type="button" className="chart-key" disabled={busy || !!tender.reason}
      onClick={() => review(signing ? '' : current)}>
      {signing ? t.cancelPay : t.pay + ' ' + amount}
    </button>
    {signing && <button type="button" className="chart-key chart-key--hot" disabled={busy}
      onClick={() => {
        review('');
        void send({ action: 'pay', ticket, price, fuel: tender.signature });
      }}>
      {t.confirm} {amount}
    </button>}
  </div>;
}

export function LinePanel({ ship, refresh }: { ship: ShipView; refresh: () => Promise<void> }) {
  const lang = useLanguage(), t = lineWords[lang], now = useGameClock();
  const [busy, setBusy] = useState(false);
  const [error, failed] = useState<unknown>();
  const [sent, setSent] = useState(false);
  const { line } = ship;
  if (!line || (!line.held && !line.stops.length && !line.free)) return null;
  const held = line.held;
  const send: Send = async order => {
    if (busy) return;
    setBusy(true);
    failed(undefined);
    try {
      await api.lineOrder(ship.id, order);
      setSent(true);
    } catch (reason) { failed(reason); }
    finally { await refresh(); setBusy(false); }
  };
  return <section className="line-panel" tabIndex={-1} aria-label={t.orders} aria-busy={busy}>
    <div className="ls-help-title"><strong>{t.orders}</strong><HelpMark topic="lineStops"/></div>
    <StopSummary line={line} lang={lang} now={now}/>
    {held && <>
      {!held.paid && held.world.toll && !held.returning && <StopPayment
        key={held.ticket + held.world.toll.resource + held.world.toll.tons}
        price={held.world.toll} ship={ship} ticket={held.ticket} bodyId={held.world.id}
        required={held.onwardFuel} busy={busy} send={send}/>}
      {held.paid && !line.free && <strong>{held.world.toll ? t.paid + ' · ' + linePrice(held.world.toll, lang) : t.free}</strong>}
      {!held.returning && <button type="button" className="chart-key" disabled={busy}
        onClick={() => void send({ action: 'return', ticket: held.ticket })}>
        <CornerUpLeft size={16} aria-hidden /> {held.paid ? t.back : t.refuse} {linePlace(line.from, lang)}
      </button>}
      {held.returning && held.reason !== 'day' &&
        <button type="button" className="chart-key" disabled={busy}
          onClick={() => void send({ action: 'return', ticket: held.ticket })}>
          <CornerUpLeft size={16} aria-hidden /> {t.retry} {linePlace(line.from, lang)}
        </button>}
      {!held.extended && <button type="button" className="chart-key" disabled={busy}
        onClick={() => void send({ action: 'wait', ticket: held.ticket })}>
        <Pause size={15} aria-hidden /> {held.returning ? t.withdraw : t.wait}
      </button>}
      {held.paid && !held.returning && (held.extended || now >= held.until) &&
        <button type="button" className="chart-key chart-key--hot" disabled={busy}
          onClick={() => void send({ action: 'continue', ticket: held.ticket })}>
          <Play size={15} aria-hidden /> {t.continue}
        </button>}
      {held.paid && held.reason !== 'fleet' && now >= held.until && !held.returning && <>
        <span>{t.manual}</span>
        <button className="chart-key" type="button" disabled={busy}
          onClick={() => void send({ action: 'release', ticket: held.ticket })}>
          <ArrowRight size={15} aria-hidden /> {t.release}
        </button>
      </>}
      {error ? <p role="alert">{problemText(error, lang, true)}</p> :
        (busy || sent) && <small role="status">{busy ? t.pending : t.sent}</small>}
    </>}
  </section>;
}

export function WorldToll({ world, refresh }: {
  world: Pick<GalaxyBody, 'id' | 'owned' | 'lineToll'>; refresh: () => void;
}) {
  const lang = useLanguage(), t = lineWords[lang];
  const price = world.lineToll, errorId = useId();
  const [good, choose] = useState<ResourceId>(price?.resource ?? 'ore');
  const [mass, setMass] = useState<string>();
  const field = mass ?? (price ? routeValue(price.tons * KG_PER_TONNE, lang) : '');
  const [busy, setBusy] = useState(false);
  const [error, failed] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  const kg = Number(field.replace(',', '.'));
  const next = { resource: good, tons: kg / KG_PER_TONNE };
  const valid = /^(?:\d+(?:[,.]\d*)?|[,.]\d+)$/.test(field) && validExchangeQuantity(next.tons) && isExchangeResource(good);
  const invalid = !!field && !valid;
  const submit = async (target: LineToll | null) => {
    if (busy) return;
    failed(undefined);
    setBusy(true);
    try {
      await api.postLineToll(world.id, target);
      setSaved(true);
      if (!target) setMass('');
      refresh();
    } catch (reason) { failed(reason); }
    finally { setBusy(false); }
  };
  const reading = t.price + ' · ' + (price ? linePrice(price, lang) : t.free);
  if (!world.owned) return price ? <p className="line-price">{reading}</p> : null;
  return <details className="line-price">
    <summary>{reading}</summary>
    <p className="ls-help-title">{t.priceNote}<HelpMark topic="lineStops"/></p>
    <label>{t.good}
      <select value={good} onChange={e => { choose(e.currentTarget.value as ResourceId); setSaved(false); }}>
        {ALL_RESOURCE_IDS.filter(isExchangeResource).map(id => <option value={id} key={id}>{resourceName(lang, id)}</option>)}
      </select>
    </label>
    <label>{t.amount}
      <input inputMode="decimal" value={field} aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined} onChange={e => { setMass(e.currentTarget.value); setSaved(false); }} />
    </label>
    {invalid && <p role="alert" id={errorId}>{t.range}</p>}
    <button type="button" className="chart-key" disabled={!valid || busy} onClick={() => void submit(next)}>
      {t.post}{valid && ' · ' + linePrice(next, lang)}
    </button>
    {price && <button type="button" className="chart-key" disabled={busy} onClick={() => void submit(null)}>{t.clear}</button>}
    {error ? <p role="alert">{problemText(error, lang, true)}</p> :
      (busy || saved) && <p role="status">{busy ? t.pending : t.saved}</p>}
  </details>;
}
