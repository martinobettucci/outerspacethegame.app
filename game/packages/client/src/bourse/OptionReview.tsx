/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { useState, useRef, useId, useCallback, useEffect, useLayoutEffect } from 'react';
import { BadgeCheck, ChevronLeft, X } from 'lucide-react';
import type { BourseOptionInput, BourseOptionReceipt, FuelSignature, ResourceId } from '@atg/shared';
import { FuelTender } from '../payment/FuelTender';
import { useQuotedFuel } from '../payment/tender';
import { useAudio } from '../audio/useAudio';
import { Refusal } from './api';
import { useReading } from './feed';
import { currentContract, optionCopy, type OptionDraft } from './options';
import { protectionNote } from './refusals';
import { Signal, useMarket, useServerTime, worldName } from './instruments';
import { AgreementReceipt } from './AgreementReceipt';
import { FirstMineNotice } from '../components/FirstMineNotice';

export function OptionReview({ draft, close }: { draft: OptionDraft; close: () => void }) {
  const { lang, t, desk, f, refresh, api } = useMarket();
  const words = optionCopy(lang);
  const now = useServerTime();
  const { manager } = useAudio();
  const { input, terms } = draft;
  const panel = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const sending = useRef<AbortController>();
  const [done, setDone] = useState<BourseOptionReceipt>();
  const [pending, setPending] = useState(false);
  const [failed, setFailure] = useState<unknown>();
  const preview = useCallback((signal: AbortSignal) => api.option(input, signal, true), [api, input]);
  const read = useReading(done || failed ? null : preview, 0, false);
  const unsigned = read.state === 'ready' ? read.data : null;
  const quote = unsigned?.fuel;
  const depot = 'depot' in input ? input.depot : undefined;
  // The holder of a call pays the quote good, that of a put gives the base good.
  const asked = input.action === 'exercise' ? (terms.kind === 'call' ? terms.quote : terms.base) : terms.premium.resource;
  const tender = useQuotedFuel({
    quote, missingMt: unsigned?.missingMt, resource: asked as ResourceId, title: depot?.kind === 'title',
  });
  const fuel: FuelSignature | undefined = quote ? tender.signature : undefined;
  const signedInput = fuel ? { ...input, fuel } as BourseOptionInput : input;
  const readSigned = useCallback((signal: AbortSignal) => api.option(signedInput, signal, true),
    [api, input, fuel?.resource, fuel?.maxT]);
  const signedRead = useReading(done || failed || !fuel ? null : readSigned, 0, false);
  // With fuel, the terms are those of the signed preview.
  const checked = !quote ? unsigned : signedRead.state === 'ready' ? signedRead.data : null;
  const value = done ?? checked;
  const refusal =
    failed ??
    (read.state === 'error'
      ? read.error
      : signedRead.state === 'error'
        ? signedRead.error
        : value && !value.ok
          ? new Refusal(value.refusal ?? 'refused', '', value.missingMt)
          : undefined);
  const allowed = !!value && !done && !refusal && !pending && currentContract(draft, desk, now, value);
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
    if (!pending) {
      title.current?.focus({ preventScroll: true });
      panel.current?.scrollTo({ top: 0 });
    }
  }, [done, failed, pending]);
  useEffect(() => {
    if (done)
      manager.exchange(input.action === 'exercise' || input.action === 'buy' ? 'bell' : 'teletype');
  }, [done, manager, input.action]);
  async function sign() {
    if (!allowed || sending.current) return;
    const ctrl = new AbortController();
    sending.current = ctrl;
    setPending(true);
    const timer = window.setTimeout(() => ctrl.abort(), 15000);
    try {
      const signed = await api.option(signedInput, ctrl.signal, false);
      if (!signed.ok) throw new Refusal(signed.refusal ?? 'refused', '', signed.missingMt);
      setDone(signed);
    } catch (e) {
      setFailure(e ?? new Refusal('unavailable'));
    } finally {
      window.clearTimeout(timer);
      sending.current = undefined;
      setPending(false);
      refresh();
    }
  }
  const oreLine = value?.paid ? value.paid.find((line) => line.resource === 'ore')
    : value?.lock?.resource === 'ore' ? value.lock : undefined;
  const resourceName = (r: string) => f.resource(r);
  return (
    <dialog
      ref={panel}
      className="b4-dialog b4-contract b4-scroll"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        if (!sending.current) close();
      }}
    >
      <header>
        <h3 ref={title} tabIndex={-1} id={titleId}>
          {done && <BadgeCheck aria-hidden />}
          {done ? words.done : words.review}
        </h3>
        <button
          type="button"
          className="b4-icon"
          aria-label={t.dismiss}
          disabled={pending}
          onClick={close}
        >
          <X aria-hidden />
        </button>
      </header>
      <div className="b4-review-body">
        {quote && !done && !failed && (
          <>
            {!fuel && <Signal error={new Refusal(unsigned!.refusal ?? 'refused', '', unsigned!.missingMt)}
              lang={lang} resource={asked} />}
            <FuelTender tender={tender} />
          </>
        )}
        {refusal ? (
          <Signal error={refusal} write={!!failed} lang={lang} resource={fuel?.resource ?? value?.lock?.resource} />
        ) : !value ? (
          quote && !fuel ? <p role="status" id={titleId + '-fuel'}>{tender.reason}</p>
            : <Signal lang={lang} text={t.loading} />
        ) : (
          <>
            {!done && !pending && !allowed && <p role="alert">{t.staleReceipt}</p>}
            {input.action === 'write' && (
              <small>
                {input.days} {words.days} · {words.reserve}
              </small>
            )}
            {done?.pending && <p role="status">{words.queue}</p>}
            <AgreementReceipt
              lang={lang}
              action={input.action}
              resale={terms.resale}
              kind={terms.kind}
              place={draft.place}
              base={resourceName(terms.base)}
              quote={resourceName(terms.quote)}
              mT={terms.mT}
              quoteMt={terms.quoteMt}
              premium={{ ...terms.premium, resource: resourceName(terms.premium.resource) }}
              expiresAt={value.expiresAt}
              dueAt={value.dueAt}
              lock={value.lock && { ...value.lock, resource: resourceName(value.lock.resource) }}
              paid={value.paid?.map((line) => ({ ...line, resource: resourceName(line.resource) }))}
              receive={
                value.receive && { ...value.receive, resource: resourceName(value.receive.resource) }
              }
              depotName={
                depot?.kind === 'world'
                  ? worldName(desk, depot.bodyId, t)
                  : depot
                    ? t.giveTitle
                    : undefined
              }
              protection={value.protection ? protectionNote(value.protection, lang) : null}
              pending={pending}
              recorded={!!done}
            />
            {value.optionId && (
              <small>
                {words.ref} · {value.optionId}
              </small>
            )}
          </>
        )}
        {allowed && depot?.kind === 'world' && oreLine && (
          <FirstMineNotice
            id={titleId + '-ore'}
            worldId={depot.bodyId}
            oreT={(oreLine.principalMt + oreLine.bondMt) / 1000}
          />
        )}
        {pending && <p role="status">{t.pending}</p>}
      </div>
      <footer>
        <button type="button" disabled={pending} onClick={close}>
          {!done && <ChevronLeft aria-hidden />}
          {done ? t.dismiss : t.back}
        </button>
        {!done && !refusal && (
          <button
            type="button"
            disabled={!allowed}
            className={input.action === 'cancel' ? 'b4-danger' : 'b4-primary'}
            aria-describedby={quote && !fuel ? titleId + '-fuel' : titleId + '-ore'}
            onClick={sign}
          >
            {words.seal}
          </button>
        )}
      </footer>
    </dialog>
  );
}
