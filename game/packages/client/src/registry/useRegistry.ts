/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { reviewedDocket, type CharterOffice, type CharterDocket, type NewCharter } from '@atg/shared';
import { visibleArchive } from './visibleArchive';
import { requestId } from '../hooks/requestId';
import { problemText } from '../i18n/problems';
import { call } from '../api';
import { useAppState } from '../state';
import { sameOrder, type Order } from './CharterDesk';
import type { Slip } from './slipRoll';
type Reply = { viewer: string; clockMs: number; docket: CharterDocket; simulated: true };
const url = '/registry/charters';
type RegistryProblem = { error: unknown; write: boolean };
/** A refusal of the service gives its reason. Any other fault means that the docket cannot be read. */
function describeProblem({ error, write }: RegistryProblem, lang: 'en' | 'fr'): string {
  if (typeof error === 'object' && error && 'status' in error) return problemText(error, lang, write);
  return lang === 'fr'
    ? 'Dossier indisponible. Relisez le registre.'
    : 'Docket unavailable. Refresh the registry.';
}
export function paper(d: CharterDocket): Slip {
  if (d.phase === 'pending') throw Error('An open ticket has no archive entry');
  return {
    id: d.id,
    count: d.quote.order.worlds,
    floor: d.quote.order.minimumGrade,
    opened: d.createdMs,
    closed: d.endedMs,
    totalCents: d.quote.totalCents,
    phase: d.phase,
    items: d.worlds.map((w) => ({
      id: w.id,
      name: w.name,
      climate: w.climate,
      grade: w.grade,
      current: w.control !== 'former',
    })),
  };
}
export function useRegistry(owner: string, lang: 'en' | 'fr') {
  const { refreshMe } = useAppState();
  const [data, set] = useState<CharterOffice | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setError] = useState<RegistryProblem | null>(null);
  const [order, select] = useState<Order>({ worlds: 1, minimumGrade: null });
  const [now, setNow] = useState(0);
  const base = useRef({ local: 0, server: 0 });
  const count = useRef(0),
    writing = useRef(false),
    request = useRef<NewCharter | null>(null);
  const accept = useCallback(
    (batch: CharterOffice | Reply) => {
      if (batch.viewer !== owner || !batch.simulated) throw Error('Unexpected register');
      base.current = { local: performance.now(), server: batch.clockMs };
      setNow(batch.clockMs);
    },
    [owner],
  );
  const read = useCallback(
    async (before?: string, through?: string) => {
      if (writing.current) return;
      const seq = ++count.current;
      setWorking(true);
      setError(null);
      try {
        const archive = await visibleArchive(
          async (cursor) => {
            const page = await call<CharterOffice>(
              'GET',
              url + (cursor ? '?before=' + encodeURIComponent(cursor) : ''),
              undefined,
              owner,
            );
            if (seq !== count.current || page.viewer !== owner || !page.simulated) throw Error('Unexpected register');
            return page;
          },
          through,
          before,
        );
        if (seq !== count.current) return;
        accept(archive);
        if (archive.pending) select(archive.pending.quote.order);
        set((prev) =>
          before && prev
            ? {
                ...archive,
                history: [
                  ...prev.history,
                  ...archive.history.filter((item) => !prev.history.some((p) => p.id === item.id)),
                ],
              }
            : archive,
        );
        if (!before) {
          request.current = null;
          void refreshMe();
        }
      } catch (e) {
        if (seq === count.current) setError({ error: e, write: false });
      } finally {
        if (seq === count.current) setWorking(false);
      }
    },
    [owner, accept, refreshMe],
  );
  useEffect(() => {
    void read();
    return () => {
      count.current++;
    };
  }, [read]);
  const open = data?.pending;
  useEffect(() => {
    if (!open) return;
    const update = () =>
      setNow((n) => Math.max(n, Math.floor(base.current.server + performance.now() - base.current.local)));
    const handle = window.setInterval(update, 500);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(handle);
      window.removeEventListener('focus', update);
    };
  }, [open]);
  async function send(action: 'quote' | 'confirm' | 'cancel') {
    if (!data || working || writing.current) return;
    let body: NewCharter | ReturnType<typeof reviewedDocket>;
    if (action === 'quote') {
      if (open) return;
      if (!request.current || !sameOrder(request.current, order))
        request.current = { ...order, requestId: requestId() };
      body = request.current;
    } else {
      if (!open) return;
      body = reviewedDocket(open);
    }
    writing.current = true;
    setWorking(true);
    setError(null);
    const seq = ++count.current;
    try {
      const result = await call<Reply>('POST', url + '/' + action, body, owner);
      if (seq !== count.current) {
        if (result.viewer === owner && result.simulated && result.docket.phase === 'awarded')
          void refreshMe();
        return;
      }
      accept(result);
      const d = result.docket;
      request.current = null;
      set((prev) =>
        prev
          ? {
              ...prev,
              pending: d.phase === 'pending' ? d : null,
              history:
                d.phase === 'pending'
                  ? prev.history
                  : [d, ...prev.history.filter((item) => item.id !== d.id)],
            }
          : prev,
      );
      select(d.quote.order);
      if (d.phase === 'awarded') await refreshMe();
      if (seq === count.current) return d;
    } catch (e) {
      if (seq === count.current) setError({ error: e, write: true });
    } finally {
      writing.current = false;
      if (seq === count.current) setWorking(false);
    }
  }
  const error = problem && describeProblem(problem, lang);
  return { data, working, error, read, order, select, open, now, send };
}
