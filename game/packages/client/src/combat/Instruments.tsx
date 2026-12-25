/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import type { ReactNode } from 'react';
import {
  AlertTriangle, Ban, Check, ChevronRight, Clock3, Focus, HelpCircle,
  LockKeyhole, Shield, ShieldAlert, X, type LucideIcon,
} from 'lucide-react';
import type { CombatBoard, CombatOperation, HullIdentity, UnitKey } from '@atg/shared';
import { COMBAT } from '@atg/shared';
import { useDialogFocus } from '../components/useDialogFocus';
import { OperationTimer } from '../components/OperationTimer';
import { useCombatText } from './copy';

import type { Controls, PendingOrder } from './useDefense';

export function HullArt({ ship, size = 64 }: { ship: Pick<HullIdentity, 'category' | 'size' | 'probeLevel'>; size?: number }) {
  const model = ship.category === 'probe' ? 'probe_' + (ship.probeLevel ?? 1)
    : ship.category === 'personal' ? 'personal' : ship.category + '_' + ship.size;
  return <img alt="" className="def-art" src={'/generated/models/hull-' + model + '.webp'}
    width={size} height={size} decoding="async" />;
}

export function UnitArt({ kind, level, size = 64 }: { kind: UnitKey; level: number; size?: number }) {
  return <img alt="" className="def-art" src={`/generated/models/unit-${kind}-${level}.webp`}
    width={size} height={size} decoding="async" />;
}

export function UnitName({ kind, level }: { kind: UnitKey; level: number }) {
  const {unitNames, format}=useCombatText();
  return <span className="def-label">{unitNames[kind]} <b>{format.level(level)}</b></span>;
}

export function Readout({ label, children, icon: Icon, tone }: {
  label: string; children: ReactNode; icon?: LucideIcon; tone?: 'warm' | 'cold' | 'risk';
}) {
  return <div className="def-readout" data-tone={tone}>
    <span>{Icon && <Icon aria-hidden size={15} />}{label}</span>
    <strong>{children}</strong>
  </div>;
}

export function Meter({ label, current, max }: { label: string; current: number; max: number }) {
  return <span role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max}
    aria-valuenow={Math.min(max, current)} className="def-meter" data-low={current < max / 3 || undefined}>
    <i style={{ width: Math.min(100, Math.max(0, current / Math.max(1, max)) * 100) + '%' }} />
  </span>;
}

export function Inactive({ reason }: { reason?: string | null }) {
  return reason ? <p className="def-hint" data-locked><LockKeyhole size={15} aria-hidden />{reason}</p> : null;
}

export function State({ title, children, icon: Icon = Focus }: {
  title: string; children?: ReactNode; icon?: LucideIcon;
}) {
  return <div className="def-empty"><Icon aria-hidden size={31}/><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

export function Deadline({ at, label, tone }: {
  at: number; label: string; tone?: 'warning' | 'danger' | 'violet';
}) {
  return <OperationTimer compact completesAt={new Date(at).toISOString()} tone={tone} label={label} />;
}

export function AccountDefense({ board }: { board: CombatBoard }) {
  const {copy, format}=useCombatText();
  const fresh = board.nowMs < board.shieldUntil;
  const protectedNow = fresh && !!board.primary && !board.shieldVoided;
  const label = protectedNow ? copy.shield : fresh ? copy.shieldLost : copy.shieldExpired;
  const protection = protectedNow ? copy.shieldHint : fresh ? copy.shieldLostHint : copy.shieldExpiredHint;
  const Icon = protectedNow ? Shield : ShieldAlert;
  return <details className="def-shield">
    <summary aria-label={label}>
      <Icon aria-hidden size={22} />
      <span>{label}
        <small>{protectedNow ? format.distance(COMBAT.shieldPc) : fresh
          ? format.amount(Math.max(0, COMBAT.receiptLimitT - board.receivedToday)) : copy.noQuota}</small>
      </span>
      <HelpCircle size={16} aria-hidden />
    </summary>
    <div>
      <strong>{label}</strong>
      <p>{protection}</p>
      {board.primary && <span className="def-mono">{format.position(board.primary)}</span>}
      {fresh && <>
        <Deadline at={board.shieldUntil} label={copy.quota} />
        <p>{copy.quotaHint}</p>
        <Readout label={copy.quota}>{format.amount(board.receivedToday)} / {format.amount(COMBAT.receiptLimitT)}</Readout>
      </>}
    </div>
  </details>;
}

export function Operation({ hold, controls }: { hold: CombatOperation; controls: Controls }) {
  const {copy}=useCombatText();
  const title = hold.kind === 'board' ? copy.crossing : copy.control;
  return <div className="def-hold" data-hostile={!hold.own || undefined}>
    <div className="def-inline">
      <Clock3 size={17} aria-hidden />
      <strong>{hold.own ? title : copy.defending}</strong>
      <span>{hold.actorName}</span><ChevronRight size={14} aria-hidden /><span>{hold.targetName}</span>
    </div>
    {hold.interrupted ? <Inactive reason={copy.holdAtRisk} />
      : <Deadline label={copy.complete} at={hold.dueAt} tone={hold.own ? 'warning' : 'danger'} />}
    {hold.own && <button type="button" className="def-btn" disabled={controls.busy}
      onClick={() => controls.confirm({ heading: copy.cancelOp, target: hold.targetName, detail: copy.cancelOpHint,
        order: { action: 'cancel', operationId: hold.id } })}><Ban size={16} aria-hidden />{copy.cancelOp}</button>}
  </div>;
}

export function Confirmation({ pending, cancel, accept }: {
  pending: PendingOrder; cancel: () => void; accept: () => void;
}) {
  const {copy}=useCombatText();
  const ref = useDialogFocus(cancel);
  return <div className="def-cover" onMouseDown={(e) => { if (e.target === e.currentTarget) cancel(); }}>
    <div className="def-confirm" ref={ref} tabIndex={-1} role="dialog" aria-modal="true"
      aria-labelledby="def-order-title" aria-describedby="def-order-summary">
      <div className="def-head"><span className="def-kicker"><AlertTriangle size={18} aria-hidden />{copy.confirmTitle}</span>
        <button type="button" className="def-btn def-icon" aria-label={copy.dismiss} onClick={cancel}><X size={20} aria-hidden /></button>
      </div>
      <h2 id="def-order-title">{pending.heading}</h2>
      <div id="def-order-summary">
        <strong>{pending.target}</strong>
        <p>{pending.detail}</p>
      </div>
      <div className="def-actions">
        <button type="button" className="def-btn" onClick={cancel}>{copy.cancel}</button>
        <button type="button" className="def-btn def-danger" onClick={accept}><Check size={18} aria-hidden />{copy.confirm}</button>
      </div>
    </div>
  </div>;
}
