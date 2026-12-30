/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 | docs/MANUAL_PLAN.md §10.192 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-3 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
import { useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { ConfirmCheck } from '../components/ConfirmCheck';
import { HailPlace, type Hailing } from '../diplomacy/HailPlace';
import { ArrowLeft, BadgeCheck, CircleAlert, LoaderCircle, X } from 'lucide-react';
import { Details } from './controls';
import { usePortText } from './portText';
import {type Decision} from './desk';

import { TransferAdvice } from './TransferAdvice';
import { FirstMineNotice } from '../components/FirstMineNotice';
import './exchange.css';
export interface Overlay {
  title: string;
  body?: ReactNode;
  decision?: Decision;
  /** The signature opens a hail: the sentence replaces the key while one awaits. */
  hail?: Hailing;
}

export function ExchangeDialog({
  overlay,
  back,
  close,
  complete,
}: {
  overlay: Overlay;
  back: () => void;
  close: () => void;
  complete: (action: Decision, answer: unknown) => void;
}) {
  const {exchangeError, exchangeText: t}=usePortText();
  const panel = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const action = overlay.decision;
  const heading = useId();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<{ reason: unknown } | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const canGoBack = !!action && !!overlay.body;
  const valid = !action?.worldName || sure;
  const exit = () => {
    if (pending) return;
    if (canGoBack) {
      setSure(false);
      setError(null);
      back();
    } else close();
  };
  useLayoutEffect(() => {
    const current = panel.current!;
    const origin = document.activeElement;
    current.showModal();
    return () => {
      current.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    panel.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [action]);
  const sign = async () => {
    if (!action || submitting.current || !valid) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      const answer = await action.execute();
      complete(action, answer);
    } catch (reason) {
      submitting.current = false;
      setPending(false);
      if (!overlay.hail?.refused(reason)) setError({ reason });
    }
  };

  const submit = (key?: Ref<HTMLButtonElement>) => action && (
    <button
      ref={key}
      type="submit"
      aria-describedby="exchange-first-mine"
      className={action.dangerous ? 'ex-action ex-danger' : 'ex-action ex-primary'}
      disabled={!valid || pending}
    >
      {pending ? (
        <LoaderCircle aria-hidden size={17} className="ex-spin" />
      ) : (
        <BadgeCheck aria-hidden size={17} />
      )}
      {pending ? t.submitting : action.confirm}
    </button>
  );

  return (
    <dialog
      ref={panel}
      className="ex-dialog"
      aria-labelledby={heading}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        exit();
      }}
    >
      <header>
        <div>
          <span className="ex-kicker">{action ? t.signature : t.service}</span>
          <h2 id={heading} ref={title} tabIndex={-1}>
            {action?.title ?? overlay.title}
          </h2>
        </div>
        <button type="button" className="ex-icon" aria-label={t.close} disabled={pending} onClick={close}>
          <X aria-hidden size={21} />
        </button>
      </header>
      {overlay.body && (
        <div className="ex-dialog__body" hidden={!!action}>
          {overlay.body}
        </div>
      )}
      {action && (
        <form
          className="ex-dialog__body ex-form"
          aria-busy={pending}
          onSubmit={(event) => {
            event.preventDefault();
            void sign();
          }}
        >
          <Details rows={action.rows} className="ex-receipt" />
          {action.note && <div className="ex-hint">{action.note}</div>}
          {action.ore && (
            <FirstMineNotice
              id="exchange-first-mine"
              worldId={action.ore.worldId}
              oreT={action.ore.tons}
              loadingShipId={action.ore.loadingShipId}
            />
          )}
          {action.transfer && (
            <p className="ex-warning">
              <CircleAlert aria-hidden size={17} />
              <TransferAdvice />
            </p>
          )}
          {action.worldName && (
            <ConfirmCheck checked={sure} onChange={setSure} disabled={pending} />
          )}
          {error && (
            <p className="ex-error" role="alert">
              {exchangeError(error.reason)}
            </p>
          )}
          <div className="ex-submit">
            <button type="button" disabled={pending} className="ex-action" onClick={exit}>
              <ArrowLeft size={17} aria-hidden />
              {canGoBack ? t.previousStep : t.cancel}
            </button>
            {overlay.hail ? <HailPlace state={overlay.hail}>{key => submit(key)}</HailPlace> : submit()}
          </div>
        </form>
      )}
    </dialog>
  );
}
