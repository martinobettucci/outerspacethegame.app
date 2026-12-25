/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { localeFor } from '../i18n/catalogue';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { readCouncil, type CouncilNotice } from './councilNotice';
import type { CouncilQuestion } from './councilDecision';
import { formatWatch } from '../i18n/displayUnits';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { CommunicationTab, DiplomaticOrder, SignalDesk } from '@atg/shared';
import { call, type ApiError } from '../api.js';

/** The answer to the last order, as received. `useOrders` words it in the active language. */
type Outcome = { success: CouncilNotice } | { refusal: unknown };
export interface Decision {
  /** The question as a key and raw arguments. The dialog words it in the active language. */
  ask: CouncilQuestion;
  /** A permanent change requires the exact faction name or target label. */
  type?: string;
  danger?: boolean;
}

export type Answer = { ok: true; id?: string };
export function explain(error: unknown, lang: Language, write = false) {
  const err = error as ApiError;
  if (lang==='fr'||err?.language||write) return problemText(error,lang,write);
  if (err?.status === 401) return 'Session ended. Sign in again to restore your channels.';
  if (err?.status >= 500) return 'The relay is unavailable. Check again in a moment.';
  if (err?.message && !(error instanceof TypeError)) return err.message;
  return 'The relay could not be reached. Check the connection and try again.';
}

/** No per-account data lives outside React state. Only the invalidation
 * signal is global, so a ribbon and an open dossier can refresh together. */
const pulse = 'atg:diplomacy-changed';
export function requestUpdate() {
  window.dispatchEvent(new Event(pulse));
}

interface Snapshot<T> { path: string; data?: T; fault?: { reason: unknown } }

export function useFeed<T>(path: string | null, intervalMs = 5_000) {
  const lang = useLanguage();
  const [snapshot, set] = useState<Snapshot<T>>();
  const refresh = useRef<() => void>(() => undefined);
  const retry = useCallback(() => refresh.current(), []);
  useEffect(() => {
    if (!path) return;
    let closed = false;
    let loading = false;
    let again = false;
    let timer: number | undefined;
    async function read() {
      if (!path || closed) return;
      clearTimeout(timer);
      if (loading) {
        again = true;
        return;
      }
      loading = true;
      try {
        const data = await call<T>('GET', path);
        if (!closed && !again) set({ path, data });
      } catch (error) {
        if (!closed && !again) {
          const denied = [401, 403, 404].includes((error as ApiError)?.status);
          set((last) => ({ path, data: !denied && last?.path === path ? last.data : undefined,
            fault: { reason: error } }));
        }
      } finally {
        loading = false;
        if (!closed && again) {
          again = false;
          void read();
        } else if (!closed && intervalMs > 0) timer = window.setTimeout(whenVisible, intervalMs);
      }
    }
    function whenVisible() {
      if (document.visibilityState !== 'hidden') void read();
    }
    refresh.current = whenVisible;
    void read();
    window.addEventListener(pulse, whenVisible);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      closed = true;
      clearTimeout(timer);
      window.removeEventListener(pulse, whenVisible);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [path, intervalMs]);
  const current = snapshot?.path === path ? snapshot : null;
  return { data: current?.data, error: current?.fault && explain(current.fault.reason, lang), retry };
}

export const post = (order: DiplomaticOrder) =>
  call<Answer>('POST', '/diplomacy/orders', order);

export function useOrders() {
  const blocked = useRef(false);
  const [busy, setBusy] = useState(false);
  const lang = useLanguage();
  const [outcome, setNotice] = useState<Outcome | null>(null);
  const notice = outcome && ('success' in outcome
    ? { text: readCouncil(lang, outcome.success), error: false }
    : { text: explain(outcome.refusal, lang, true), error: true });
  const [decision, setDecision] = useState<(Decision & { finish: (ok: boolean) => void }) | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);
  const run = useCallback(async (task: () => Promise<Answer>, success: CouncilNotice | null, confirm?: Decision) => {
    if (blocked.current) return null;
    blocked.current = true;
    try {
      if (confirm) {
        const accepted = await new Promise<boolean>((finish) => setDecision({ ...confirm, finish }));
        setDecision(null);
        if (!accepted) return null;
      }
      setBusy(true);
      clearNotice();
      const result = await task();
      if (success) setNotice({ success });
      requestUpdate();
      return result;
    } catch (error) {
      setNotice({ refusal: error });
      return null;
    } finally {
      setBusy(false);
      blocked.current = false;
    }
  }, [clearNotice]);
  const issue = useCallback((order: DiplomaticOrder, success: CouncilNotice | null, confirm?: Decision) =>
    run(() => post(order), success, confirm), [run]);
  return { issue, run, busy, decision, notice, clearNotice };
}

export interface Selection {
  bodyId?: string;
  peerId?: string;
  tableId?: string;
}

export interface CouncilValue extends Selection, Pick<ReturnType<typeof useOrders>, 'issue' | 'run' | 'busy'> {
  channels: SignalDesk['channels'];
  allowance: SignalDesk['allowance'];
  drafts: Map<string, string>;
  navigate: (tab: CommunicationTab, selection?: Selection) => void;
}

export const Council = createContext<CouncilValue | null>(null);
export function useCouncil() {
  const context = useContext(Council);
  if (!context) throw new Error('Diplomatic controls require a Comms screen.');
  return context;
}

const figures = (digits: number) => {
  const books = {
    en: new Intl.NumberFormat(localeFor('en'), { maximumFractionDigits: digits }),
    fr: new Intl.NumberFormat(localeFor('fr'), { maximumFractionDigits: digits }),
  };
  return (value: number, lang: Language) => books[lang].format(value);
};
export const count = figures(2);
export const quantity = figures(6);
export const date = (iso: string, lang: Language) => formatWatch(lang, Date.parse(iso), false, false);
