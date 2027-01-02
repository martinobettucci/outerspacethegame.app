/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §11 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { BourseOfferReceipt, BourseReceipt, FuelSignature, ResourceId } from '@atg/shared';
import { FuelTender } from '../payment/FuelTender';
import { useQuotedFuel } from '../payment/tender';
import { useAudio } from '../audio/useAudio';
import { Refusal, type Acknowledgement, type SignedOrder } from './api';
import { uncertain } from './refusals';
import { useReading } from './feed';
import { Facts, type Review, Signal, Time, useMarket, useServerTime } from './instruments';
import { CommandSummary, Edit } from './Command';
import { CargoMonitor } from './CargoMonitor';
import { Receipt } from './Receipt';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { confirmedCue, current, editable, heading, initialFields, instruction, oreTaken } from './review';

export function Approval({ item, close }: { item: Review; close: () => void }) {
  const market = useMarket();
  const { manager } = useAudio();
  const { desk, api, f, t, lang, refresh } = market;
  const panel = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const [original] = useState(() => initialFields(item, market));
  const [fields, change] = useState(original);
  const [editing, edit] = useState(editable(item));
  const [discard, ask] = useState(false);
  const [revision, retry] = useState(0);
  const [result, record] = useState<SignedOrder | Acknowledgement>();
  const [pending, busy] = useState(false);
  const [failure, fail] = useState<unknown>();
  const sending = useRef<AbortController>();
  const command = item.kind !== 'order' ? instruction(item, fields, desk) : null;
  const valid = current(item, fields, desk) && (editing || item.kind === 'order' || !!command);
  const dirty = JSON.stringify(fields) !== JSON.stringify(original);
  // An order and a freight offer are sized by the server before the signature:
  // it says what the depot gives, and what fuel would complete it.
  const offer = !editing && command?.kind === 'offer' ? command.body : null;
  const asked = item.kind === 'order' ? 'order' : offer ? JSON.stringify(offer) : '';
  const read = useCallback((signal: AbortSignal, fuel?: FuelSignature): Promise<BourseReceipt | BourseOfferReceipt> =>
    item.kind === 'order' ? api.preview(fuel ? { ...item.ticket, fuel } : item.ticket, signal)
      : api.offerPreview(fuel ? { ...offer!, fuel } : offer!, signal), [api, item, asked]);
  const quoting = !!asked && valid && !result;
  const reading = useReading(quoting ? read : null, revision, false);
  const unsigned = reading.state === 'ready' ? reading.data : null;
  const quote = unsigned?.fuel;
  const tender = useQuotedFuel({
    quote, missingMt: unsigned?.missingMt,
    resource: (item.kind === 'order' ? item.ticket.give : fields.resource) as ResourceId,
    title: item.kind === 'order' && item.ticket.depot.kind === 'title',
  });
  const fuel = quote ? tender.signature : undefined;
  const readSigned = useCallback((signal: AbortSignal) => read(signal, fuel), [read, fuel?.resource, fuel?.maxT]);
  const signedReading = useReading(quoting && fuel ? readSigned : null, revision, false);
  // With fuel, the terms are those of the signed preview.
  const checked = !quote ? unsigned : signedReading.state === 'ready' ? signedReading.data : null;
  const receipt = item.kind === 'order' ? checked as BourseReceipt | null : null;
  const offered = item.kind === 'offer' ? checked as BourseOfferReceipt | null : null;
  const now = useServerTime();
  const elapsed = !!receipt?.ok && !pending && !result && Date.parse(receipt.maturityAt ?? receipt.dueAt) <= now;
  const stopped = !!failure || !valid || pending || elapsed;
  const canSign = !stopped && (item.kind === 'order' ? receipt?.ok && !receipt.refusal
    : !!command && (command.kind !== 'offer' || !!offered?.ok));
  const dangerous = item.kind === 'cancel' || item.kind === 'place' && item.place.open;
  const label = heading(item, market);
  const done = !!result;
  const ore = done || editing || !canSign ? undefined : oreTaken(item, command, receipt);
  const checkDesk = !!failure && uncertain(failure);

  // Keep sound outside the write. A missing recording cannot change the receipt.
  useEffect(() => {
    const cue = confirmedCue(item.kind, result);
    if (cue) manager.exchange(cue);
  }, [manager, item.kind, result]);

  useLayoutEffect(() => {
    const dialog = panel.current!;
    const origin = document.activeElement;
    dialog.showModal();
    return () => {
      sending.current?.abort();
      dialog.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    const dialog = panel.current!;
    dialog.scrollTop = 0;
    const target = discard ? dialog.querySelector<HTMLElement>('[data-keep]') :
      editing && !failure ? dialog.querySelector<HTMLElement>('input,select') : null;
    (target ?? title.current)?.focus({ preventScroll: true });
  }, [editing, discard, done, failure, valid]);

  function back() {
    if (pending) return;
    if (discard) ask(false);
    else if (done || checkDesk || !valid) close();
    else if (!editing && editable(item)) {
      fail(undefined);
      edit(true);
    } else if (dirty) ask(true);
    else close();
  }

  async function sign() {
    if (!canSign || sending.current || done || editing || discard) return;
    const controller = new AbortController();
    sending.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    busy(true);
    try {
      if (item.kind === 'order') {
        const signed = await api.order(fuel ? { ...item.ticket, fuel } : item.ticket, controller.signal);
        const r = signed.receipt;
        if (!r.ok || r.refusal) throw new Refusal(r.refusal || 'refused', '', r.missingMt);
        record(signed);
      } else if (command) {
        record(await api.submit(command.kind === 'offer' && fuel
          ? { kind: 'offer', body: { ...command.body, fuel } } : command, controller.signal));
      }
    } catch (reason) {
      fail(reason ?? new Refusal('unavailable'));
    } finally {
      window.clearTimeout(timeout);
      sending.current = undefined;
      busy(false);
      refresh();
    }
  }

  const unread = reading.state === 'error' || (!!fuel && signedReading.state === 'error');
  const declined = !!asked && !done && (elapsed || unread || checked?.ok === false && (!quote || !!fuel) || !!failure);
  const price = item.kind === 'order' ? item.ticket.give : fields.resource;
  // The plate keeps its place while the figures of the chosen fuel are read.
  const paying = !!quote && !declined && !elapsed;
  const figures = <>
    {reading.state === 'loading' && <Signal text={t.preview} lang={lang} />}
    {reading.state === 'error' && <Signal error={reading.error} lang={lang} resource={price} />}
    {item.kind === 'order' && quote && unsigned && !fuel && !unsigned.ok &&
      <Receipt item={item} value={unsigned as BourseReceipt} signed={false} />}
    {item.kind === 'offer' && !!offer && unsigned && !unsigned.ok && !fuel && <Signal lang={lang} resource={price}
      error={new Refusal(unsigned.refusal ?? 'refused', '', unsigned.missingMt)} />}
    {quote && <FuelTender tender={tender} />}
    {fuel && signedReading.state === 'loading' && <Signal text={t.preview} lang={lang} />}
    {fuel && signedReading.state === 'error' && <Signal error={signedReading.error} lang={lang} resource={price} />}
    {elapsed ? <p role="alert">{t.staleReceipt}</p>
      : item.kind === 'order' ? receipt && <Receipt item={item} value={receipt} signed={false} />
        : fuel && offered && !offered.ok && <Signal lang={lang} resource={fuel.resource}
          error={new Refusal(offered.refusal ?? 'refused', '', offered.missingMt)} />}
  </>;
  return <dialog ref={panel} className="b4-dialog b4-scroll" aria-modal="true" aria-labelledby={id}
    onKeyDown={e => e.stopPropagation()} onCancel={e => { e.preventDefault(); back(); }}>
    <header>
      <h3 id={id} ref={title} tabIndex={-1}>
        {done && <BadgeCheck aria-hidden />}
        {done && item.kind === 'order' ? t.executed : label}
      </h3>
      <button type="button" className="b4-icon" aria-label={t.dismiss} disabled={pending}
        onClick={() => dirty && !done && !checkDesk && valid ? ask(true) : close()}><X aria-hidden /></button>
    </header>
    <div className="b4-sheet" aria-busy={pending}>
      {!discard && !failure && (valid || done || pending) && 'trip' in item &&
        <CargoMonitor item={item} confirmed={!!done} />}
      {discard ? <p role="alert">{t.abandon}</p> : failure ? null :
        !valid && !done && !pending ? <p role="alert">{t.expired}</p> :
        done ? <>
          <p role="status">{t.completed}</p>
          {item.kind === 'order' && 'receipt' in result &&
            <Receipt item={item} value={result.receipt} orderId={result.orderId} signed />}
          {'position' in item && 'mT' in result && result.mT !== undefined &&
            <Facts rows={[[t.collected, f.material(result.mT, item.position.resource)]]} />}
          {'loadUntil' in result && result.loadUntil &&
            <Facts rows={[[t.loadBy, <Time value={result.loadUntil} />]]} />}
        </> : item.kind === 'order' ? figures : editing ? <Edit item={item} fields={fields} change={change} /> :
          <><CommandSummary item={item} fields={fields} paid={offered?.paid} />{item.kind === 'offer' && figures}</>}
      {!discard && !!failure && <Signal error={failure} lang={lang} write
        resource={item.kind === 'order' ? item.ticket.give : item.kind === 'offer' ? fields.resource :
          'position' in item ? item.position.resource : 'trip' in item ? item.trip.resource : undefined} />}
      {!discard && ore && <FirstMineNotice id={id + '-ore'} worldId={ore.worldId} oreT={ore.tons} />}
      {pending && <p role="status">{t.pending}</p>}
      {paying && !done && !pending && tender.reason && <p role="status" id={id + '-fuel'}>{tender.reason}</p>}
    </div>
    <footer>
      {discard ? <>
        <button type="button" data-keep="" onClick={() => ask(false)}>{t.keep}</button>
        <button type="button" className="b4-danger" onClick={close}>{t.discard}</button>
      </> : done || checkDesk || !valid ? <button type="button" disabled={pending} onClick={close}>{t.dismiss}</button> :
        <>
          <button type="button" disabled={pending} onClick={back}><ChevronLeft aria-hidden />{t.back}</button>
          {editing ? <button type="button" className="b4-primary" disabled={!command || (item.kind === 'share' && !dirty)}
            onClick={() => edit(false)}>{t.check}<ChevronRight aria-hidden /></button> :
            declined ? <button type="button" onClick={() => { fail(undefined); retry(n => n + 1); }}>{t.reviewAgain}</button> :
            <button type="button" className={dangerous ? 'b4-danger' : 'b4-primary'} disabled={!canSign}
              aria-describedby={ore ? id + '-ore' : paying && tender.reason ? id + '-fuel' : undefined} onClick={sign}>{item.kind === 'order' ? t.sign : t.confirm + ' · ' + label}</button>}
        </>}
    </footer>
  </dialog>;
}
