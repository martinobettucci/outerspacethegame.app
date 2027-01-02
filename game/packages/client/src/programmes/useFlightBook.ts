/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type PlanetDetail } from '../api';
import type { FlightRecord } from '@atg/shared';

type Roll = { viewer: string; programmes: FlightRecord[] };
export function useFlightBook(viewer: string | undefined, open: boolean) {
  const reads = useRef(0);
  const [book, setBook] = useState<Roll>();
  const [fault, setFault] = useState(false);
  const alive = useRef(false);
  const pending = useRef(false);
  const read = useCallback(async () => {
    if (!viewer || document.hidden || !alive.current || pending.current) return;
    const seq = ++reads.current;
    pending.current = true;
    try {
      const fresh = await api.programmes();
      if (!alive.current || reads.current !== seq) return;
      if (fresh.viewer !== viewer) {
        setBook(undefined);
        setFault(true);
        return;
      }
      setBook((old) => (JSON.stringify(old) === JSON.stringify(fresh) ? old : fresh));
      setFault(false);
    } catch {
      if (alive.current && reads.current === seq) setFault(true);
    } finally {
      if (reads.current === seq) pending.current = false;
    }
  }, [viewer]);
  const amend = useCallback(
    (ship: string, r: FlightRecord | null) => {
      if (!viewer || !alive.current) return;
      reads.current++;
      pending.current = false;
      setBook((current) => {
        const list = current?.viewer === viewer ? current.programmes.filter((t) => t.shipId !== ship) : [];
        return { viewer, programmes: r ? [...list, r] : list };
      });
      setFault(false);
    },
    [viewer],
  );
  useEffect(() => {
    alive.current = true;
    setBook((previous) => (previous?.viewer === viewer ? previous : undefined));
    void read();
    const timer = setInterval(read, open ? 1100 : 6000);
    document.addEventListener('visibilitychange', read);
    return () => {
      alive.current = false;
      reads.current++;
      pending.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [read, open, viewer]);
  const fresh = viewer && book?.viewer === viewer ? book.programmes : undefined;
  return { rows: fresh, ready: fresh !== undefined && !fault, fault, read, amend };
}

/** Only request a ledger when a newly selected berth actually belongs to the viewer. */
export function useHarbour(id: string | undefined, viewer: string) {
  const [page, setPage] = useState<{ viewer: string; body: PlanetDetail }>();
  const [problem, setProblem] = useState<string>();
  const [edition, setEdition] = useState(0);
  useEffect(() => {
    setProblem(undefined);
    setPage(undefined);
    if (!id) return;
    let stale = false;
    api.planet(id).then(
      (body) => {
        if (!stale && body.id === id) setPage({ viewer, body });
      },
      () => {
        if (!stale) setProblem(id);
      },
    );
    return () => {
      stale = true;
    };
  }, [id, edition, viewer]);
  const data = page?.viewer === viewer && page?.body.id === id ? page?.body : undefined;
  return { data, fault: !!id && id === problem, refresh: () => setEdition((n) => n + 1) };
}
