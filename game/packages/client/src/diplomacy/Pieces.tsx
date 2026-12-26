/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { Switch as FlightSwitch } from '../components/Hardware';
import { SignalState } from '../components/SignalState';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Radio, RefreshCw, X, type LucideIcon } from 'lucide-react';
import type { FactionBanner, FactionCrest, NamedSovereign } from '@atg/shared';
import { wordCouncil } from './councilDecision.js';
import { date, type Decision } from './orders.js';

export function DecisionDialog({ decision }: { decision: Decision & { finish: (ok: boolean) => void } }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const question = wordCouncil(lang, decision.ask);
  const box = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');
  useEffect(() => {
    const node = box.current!;
    const previous = document.activeElement;
    node.showModal();
    node.querySelector<HTMLElement>('input,button')?.focus();
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  const ready = !decision.type || typed === decision.type;
  return (
    <dialog className="dip-dialog" ref={box} aria-modal="true" aria-labelledby="dip-decision"
      aria-describedby="dip-consequence" data-danger={decision.danger || undefined}
      onCancel={(event) => {
        event.preventDefault();
        decision.finish(false);
      }}>
      <form className="dip-stack" onSubmit={(event) => {
        event.preventDefault();
        if (ready) decision.finish(true);
      }}>
        <div className="dip-line">
          <AlertTriangle size={21} aria-hidden />
          <h2 id="dip-decision">{question.title}</h2>
        </div>
        <p id="dip-consequence">{question.detail}</p>
        {decision.type && (
          <label className="dip-field">
            <span>{legends.type} <strong>{decision.type}</strong> {legends.toConfirm}</span>
            <input autoComplete="off" spellCheck={false} value={typed}
              onChange={(e) => setTyped(e.target.value)} />
          </label>
        )}
        <div className="dip-actions dip-actions--end">
          <button type="button" className="dip-button" onClick={() => decision.finish(false)}>{legends.cancel}</button>
          <button type="submit" className="dip-button" data-tone={decision.danger ? 'danger' : 'gold'}
            disabled={!ready}>{question.accept}</button>
        </div>
      </form>
    </dialog>
  );
}

export function Notice({ message, dismiss }: {
  message: { text: string; error: boolean }; dismiss: () => void;
}) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const Icon = message.error ? AlertTriangle : CheckCircle2;
  return (
    <div className="dip-notice" data-error={message.error || undefined}>
      <Icon aria-hidden size={18} />
      <span role={message.error ? 'alert' : 'status'}>{message.text}</span>
      <button type="button" className="dip-icon" aria-label={legends.dismissNotice} onClick={dismiss}>
        <X size={15} aria-hidden />
      </button>
    </div>
  );
}

export function Waiting({ error, retry, label }: {
  error?: string; retry: () => void; label?: string;
}) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  return (
    <div className="dip-wait" aria-busy={!error}>
      {error ? (
        <SignalState
          kind="failed"
          actions={
            <button type="button" onClick={retry}>
              <RefreshCw size={15} aria-hidden /> {legends.tryAgain}
            </button>
          }
        >
          {error}
        </SignalState>
      ) : (
        <SignalState>{label ?? legends.openingRelay}…</SignalState>
      )}
    </div>
  );
}

export function Delayed({ error, retry }: { error?: string; retry: () => void }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  if (!error) return null;
  return (
    <div className="dip-delayed">
      <span role="alert">{error} {legends.showingTheLastReceivedUpdate}</span>
      <button type="button" className="dip-button" onClick={retry}>{legends.retry}</button>
    </div>
  );
}

/** Relief seals share a die and carry six different geometric emblems.
 * The text insignia remains legible at the smallest size and without color. */
const dies: Record<FactionCrest, ReactNode> = {
  dawn: <><path d="M12 37h40M17 43h30M22 48h20M16 31a16 16 0 0 1 32 0" />
    <path d="M32 10v6m-15-2 4 5m26-5-4 5M10 24l5 2m39-2-5 2" /></>,
  orbit: <><circle cx="32" cy="31" r="13" />
    <ellipse cx="32" cy="31" rx="24" ry="7" transform="rotate(-32 32 31)" />
    <circle cx="18" cy="16" r="2" fill="currentColor" /></>,
  spire: <><path d="m32 10 13 32-13-7-13 7Zm0 5v20m-11 13 11-6 11 6" />
    <path d="M14 30l4-9M50 30l-4-9" /></>,
  wing: <><path d="m11 18 17 7 4 20 4-20 17-7-5 12-10 4m-24-4 10 4m-7 2 7 3m23-3-7 3" />
    <path d="m29 16 3-4 3 4-3 4Z" fill="currentColor" /></>,
  comet: <><circle cx="24" cy="39" r="9" />
    <path d="m18 27 21-14m-9 13L50 12M37 33l13-10M35 42l11-8" /></>,
  eclipse: <><path d="M36 13a18 18 0 1 0 14 22A16 16 0 0 1 36 13Z" />
    <path d="m43 11 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" /></>,
};

export function Seal({ crest, size = 40 }: { crest: FactionCrest; size?: number }) {
  return (
    <svg className="dip-seal" width={size} height={size * 1.125} viewBox="0 0 64 72"
      data-die={crest} fill="none" stroke="currentColor" strokeLinejoin="round"
      strokeLinecap="round" strokeWidth="2.4" aria-hidden="true">
      <path d="M3 9 32 2l29 7v24q0 21-29 36Q3 54 3 33Z" fill="var(--bg-base)" strokeWidth="2" />
      <path d="M7 12 32 6l25 6v21q0 19-25 31Q7 52 7 33Z" fill="currentColor" opacity=".14" />
      <path d="M8 16v17q0 17 24 30 24-13 24-30V16" opacity=".65" strokeWidth="1.3" />
      {dies[crest]}
      <path d="m29 55 3-3 3 3-3 3Z" strokeWidth=".8" fill="currentColor" />
    </svg>
  );
}

export function Banner({ banner, compact }: { banner: FactionBanner; compact?: boolean }) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  const retirement = banner.retiredUntil ? legends.retiredUntil(date(banner.retiredUntil, lang)) : null;
  return (
    <span className="dip-banner" data-retired={!!retirement || undefined}
      title={[banner.name, legends.crests[banner.crest], retirement].filter(Boolean).join(' · ')}>
      <Seal crest={banner.crest} size={compact ? 19 : 30} />
      <span>
        <strong>{banner.tag}</strong>
        {!compact && ` · ${banner.name}`}
        {retirement && <small>{compact ? ` ${legends.retired}` : retirement}</small>}
      </span>
    </span>
  );
}

export function Heading({ icon: Icon, children, note }: { icon: LucideIcon; children: ReactNode; note?: ReactNode }) {
  return (
    <header className="dip-heading">
      <span className="ops-icon-well"><Icon size={20} aria-hidden /></span>
      <div>
        <h2>{children}</h2>
        {note && <p>{note}</p>}
      </div>
    </header>
  );
}

export function Empty({ title, children, icon: Icon = Radio, onAction, action }: {
  title: string; children: ReactNode; icon?: LucideIcon; onAction?: () => void; action?: string;
}) {
  return (
    <section className="dip-empty">
      <span className="ops-icon-well ops-icon-well--accent"><Icon size={21} aria-hidden /></span>
      <h3>{title}</h3>
      <p>{children}</p>
      {onAction && action && (
        <button type="button" className="dip-button" onClick={onAction}>
          {action} <ArrowRight size={15} aria-hidden />
        </button>
      )}
    </section>
  );
}

export function Picker({ label, items, value, onChange, placeholder, disabled = false }: {
  label: string; items: readonly NamedSovereign[]; value: string; onChange: (id: string) => void;
  placeholder?: string; disabled?: boolean;
}) {
  const lang = usePanelLanguage();
  const legends = diplomacyLabels[lang];
  return (
    <label className="dip-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        disabled={disabled || items.length === 0} required>
        <option value="" disabled>{placeholder ?? legends.choose}</option>
        {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
  );
}

export function Switch({ label, detail, checked, onChange, disabled }: {
  label: string; detail?: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className="dip-switch">
      <FlightSwitch checked={checked} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)} />
      <span><strong>{label}</strong>{detail && <small>{detail}</small>}</span>
    </label>
  );
}
