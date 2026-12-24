/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §11 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { BourseReceipt } from '@atg/shared';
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
  const preview = useCallback((signal: AbortSignal): Promise<BourseReceipt> => {
    if (item.kind !== 'order') throw Error('Not an order');
    return api.preview(item.ticket, signal);
  }, [api, item]);
  const reading = useReading(item.kind === 'order' && valid && !result ? preview : null, revision, false);
  const receipt = reading.state === 'ready' ? reading.data : null;
  const now = useServerTime();
  const elapsed = !!receipt?.ok && !pending && !result && Date.parse(receipt.maturityAt ?? receipt.dueAt) <= now;
  const stopped = !!failure || !valid || pending || elapsed;
  const canSign = !stopped && (item.kind === 'order' ? receipt?.ok && !receipt.refusal : !!command);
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
        const signed = await api.order(item.ticket, controller.signal);
        const r = signed.receipt;
        if (!r.ok || r.refusal) throw new Refusal(r.refusal || 'refused', '', r.missingMt);
        record(signed);
      } else if (command) {
        record(await api.submit(command, controller.signal));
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

  const declined = item.kind === 'order' && !done && (elapsed || reading.state === 'error' || receipt?.ok === false || !!failure);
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
        </> : item.kind === 'order' ? <>
          {reading.state === 'loading' && <Signal text={t.preview} lang={lang} />}
          {reading.state === 'error' && <Signal error={reading.error} lang={lang} resource={item.ticket.give} />}
          {elapsed ? <p role="alert">{t.staleReceipt}</p> : receipt && <Receipt item={item} value={receipt} signed={false} />}
        </> : editing ? <Edit item={item} fields={fields} change={change} /> :
          <CommandSummary item={item} fields={fields} />}
      {!discard && !!failure && <Signal error={failure} lang={lang} write
        resource={item.kind === 'order' ? item.ticket.give : item.kind === 'offer' ? fields.resource :
          'position' in item ? item.position.resource : 'trip' in item ? item.trip.resource : undefined} />}
      {!discard && ore && <FirstMineNotice id={id + '-ore'} worldId={ore.worldId} oreT={ore.tons} />}
      {pending && <p role="status">{t.pending}</p>}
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
              aria-describedby={ore && id + '-ore'} onClick={sign}>{item.kind === 'order' ? t.sign : t.confirm + ' · ' + label}</button>}
        </>}
    </footer>
  </dialog>;
}
