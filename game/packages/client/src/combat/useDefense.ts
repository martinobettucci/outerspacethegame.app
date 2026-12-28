/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import {problemText} from '../i18n/problems';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type CombatOrder, type CombatReport } from '@atg/shared';
import { api, call, type ApiError } from '../api';
import { useCombatText,english } from './copy';

type Refit = { action: 'install' | 'remove'; shipId: string; key: string };
export type DefenseOrder = CombatOrder | Refit;
export interface PendingOrder {
  order: DefenseOrder;
  heading: string;
  target: string;
  detail: string;
}
export interface Controls {
  reload?: () => void;
  busy: boolean;
  /** Resolves with the refusal, if any. The station also shows it. */
  send: (action: DefenseOrder) => Promise<{ refusal: unknown } | void> | void;
  confirm: (request: PendingOrder) => void;
}

function refusal(error: unknown, copy:typeof english.copy,write=false) {
  const err = error as ApiError;
  if (err?.language || write && !err?.status) return problemText(error,copy===english.copy?'en':'fr',write);
  if (!err?.status) return copy.unavailable;
  if (err.error === 'insufficient_resources') return copy.needStock;
  if (err.error === 'mask_denied') return copy.noPolitics;
  return copy===english.copy && err.message || copy.refused;
}

export function sessionDenied(error: unknown) {
  return [401,403].includes((error as ApiError)?.status);
}

/** One active read per projection. Late responses from a previous world
 * or a previous order cannot replace the selection that followed it. */
export function useDefenseFeed<T>(path: string | null, revision: number, interval: number,
  viewer?: string, loseSession?: () => void) {
  const {copy}=useCombatText();
  const [snapshot, setSnapshot] = useState<{ path: string; value: T; revision: number }>();
  const [problem, setProblem] = useState<{ path: string; error: unknown }>();
  useEffect(() => {
    if (!path) {
      setSnapshot(undefined);
      setProblem(undefined);
      return;
    }
    let active = true;
    let timer: number | undefined;
    let reading = false;
    async function read() {
      if (!path || !active || reading || document.hidden) return;
      reading = true;
      window.clearTimeout(timer);
      try {
        const value = await call<T>('GET', path, undefined, viewer);
        if (!active) return;
        setSnapshot({ path, value, revision });
        setProblem(undefined);
      } catch (error) {
        if (active) {
          setProblem({ path, error });
          if (sessionDenied(error)) {
            setSnapshot(undefined);
            loseSession?.();
          } else if ((error as ApiError)?.status === 404) setSnapshot(undefined);
        }
      } finally {
        reading = false;
        if (active && interval > 0) timer = window.setTimeout(read, interval);
      }
    }
    function visible() {
      if (document.hidden) window.clearTimeout(timer);
      else void read();
    }
    void read();
    document.addEventListener('visibilitychange', visible);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [path, revision, interval, viewer, loseSession]);
  return {
    denied: problem?.path === path && sessionDenied(problem?.error),
    value: snapshot && snapshot.path === path ? snapshot.value : null,
    error: problem && problem.path === path ? refusal(problem.error, copy) : null,
    stale: !snapshot || snapshot.path !== path || snapshot.revision !== revision || problem?.path === path,
  };
}

export function useDefenseOrders() {
  const {copy,success}=useCombatText();
  const [revision, setRevision] = useState(0);
  const [pending, confirm] = useState<PendingOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setNotice] = useState<{ done: DefenseOrder['action'] } | { refusal: unknown } | null>(null);
  const notice = outcome && ('done' in outcome
    ? { message: success[outcome.done], refused: false }
    : { message: refusal(outcome.refusal, copy, true), refused: true });
  const inFlight = useRef(false);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  const clear = useCallback(() => setNotice(null), []);
  useEffect(() => {
    if (!outcome || 'refusal' in outcome) return;
    const timeout = window.setTimeout(clear, 6000);
    return () => window.clearTimeout(timeout);
  }, [outcome, clear]);
  async function send(order: DefenseOrder): Promise<{ refusal: unknown } | void> {
    if (inFlight.current) return { refusal: { status: 409, error: 'not_available' } };
    inFlight.current = true;
    setBusy(true);
    clear();
    confirm(null);
    try {
      if (order.action === 'install') await api.installItem(order.shipId, order.key);
      else if (order.action === 'remove') await api.uninstallItem(order.shipId, order.key);
      else await call('POST', '/combat/orders', order);
      setNotice({ done: order.action });
    } catch (error) {
      setNotice({ refusal: error });
      return { refusal: error };
    } finally {
      inFlight.current = false;
      setBusy(false);
      reload();
    }
  }
  return { revision, pending, notice, clear, reload, confirm, send, busy };
}

export function mergeReports(fresh: CombatReport[], previous: CombatReport[]) {
  const latest = new Map(previous.map((report) => [report.id, report]));
  for (const report of fresh) latest.set(report.id, report);
  return [...latest.values()].sort((a,b) => b.eventAt - a.eventAt ||
    b.id.length - a.id.length || b.id.localeCompare(a.id));
}
