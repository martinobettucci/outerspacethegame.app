/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.186 | docs/MANUAL_PLAN.md §10.165 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { lineId, TABLE_POLL_MS, type TableLine, type TableOrder, type TableReading } from '@atg/shared';
import { call, type ApiError } from '../api';
import { sound } from '../audio/effects';
import { requestUpdate } from './orders';

/** One line replaces the line of the same source. Its place does not move. */
export function withLine(lines: readonly TableLine[], line: TableLine): TableLine[] {
  const id = lineId(line);
  return lines.some(l => lineId(l) === id) ? lines.map(l => lineId(l) === id ? line : l) : [...lines, line];
}
export const withoutLine = (lines: readonly TableLine[], id: string) => lines.filter(l => lineId(l) !== id);

const because = (error: unknown) => (error as ApiError | undefined)?.detail?.key;
/** The docking has ended, or this channel is no longer ours. */
export const tableGone = (error: unknown) =>
  because(error) === 'tableClosed' || [401, 403, 404].includes((error as ApiError)?.status);

/** One request at a time, so that an older reading never lands on a newer one,
 * and a departure never overtakes the arrival of the next window. */
let line: Promise<unknown> = Promise.resolve();
function inLine<T>(task: () => Promise<T>): Promise<T> {
  const next = line.then(task);
  line = next.catch(() => undefined);
  return next;
}

/** Tries of an offer whose revision was overtaken by the other captain. */
const TRIES = 4;

export function useTable(channel: string, viewer: string) {
  const [reading, setReading] = useState<TableReading>();
  const [fault, setFault] = useState<{ reason: unknown }>();
  const [refusal, setRefusal] = useState<{ reason: unknown }>();
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef<TableReading>();
  const sending = useRef(false);
  /** The record already on the table when this captain sat down. */
  const known = useRef<string | null>();
  const refresh = useRef<() => Promise<void>>(async () => undefined);
  const present = useRef(false);
  const ended = useRef(false);
  const post = useCallback((order: TableOrder) => call<TableReading>('POST', `/channels/${channel}/table`, order, viewer), [channel, viewer]);

  const end = useCallback(() => { ended.current = true; setClosed(true); }, []);

  const take = useCallback((next: TableReading) => {
    if (!present.current) return;
    if (known.current === undefined) known.current = next.last?.id ?? null;
    if (latest.current && latest.current.last?.id !== next.last?.id) requestUpdate();
    latest.current = next;
    setReading(next);
    setFault(undefined);
  }, []);

  useEffect(() => {
    let timer: number | undefined;
    let left = false;
    present.current = true;
    async function sit(): Promise<void> {
      clearTimeout(timer);
      try {
        await inLine(async () => { if (!left) take(await post({ kind: 'sit' })); });
      } catch (reason) {
        if (left) return;
        if (tableGone(reason)) { end(); return; }
        setFault({ reason });
      }
      clearTimeout(timer);
      if (!left) timer = window.setTimeout(() => void sit(), TABLE_POLL_MS);
    }
    refresh.current = sit;
    void sit();
    return () => {
      left = true;
      present.current = false;
      clearTimeout(timer);
      // Without this sign the server waits for the grace of a lost connection.
      void inLine(async () => {
        const at = latest.current;
        if (at && !ended.current) await post({ kind: 'leave', meeting: at.meeting, revision: at.revision });
      }).catch(() => undefined);
    };
  }, [post, take, end]);

  /** An offer that meets a newer revision is asked again over it: it speaks of
   * my side alone. An agreement never is, since it speaks of what was read. */
  const order = useCallback(async (make: (at: TableReading) => TableOrder, again = false): Promise<boolean> => {
    if (sending.current || !latest.current) return false;
    sending.current = true;
    setBusy(true);
    setRefusal(undefined);
    try {
      for (let n = 1; ; n++) {
        try {
          await inLine(async () => take(await post(make(latest.current!))));
          sound('accept');
          return true;
        } catch (reason) {
          if (tableGone(reason)) { end(); return false; }
          await refresh.current();
          if (again && because(reason) === 'tableChanged' && n < TRIES) continue;
          sound('reject');
          setRefusal({ reason });
          return false;
        }
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }, [post, take, end]);

  const offer = useCallback((edit: (lines: TableLine[]) => TableLine[]) => order(at => ({
    kind: 'offer', meeting: at.meeting, revision: at.revision, lines: edit(at.mine.offer.map(g => g.line)),
  }), true), [order]);
  const agree = useCallback((yes: boolean) => {
    const { meeting, revision } = latest.current!;
    return order(() => ({ kind: yes ? 'agree' : 'retract', meeting, revision }));
  }, [order]);
  const finished = !!reading?.last && known.current !== undefined && reading.last.id !== known.current;
  return { reading, fault, refusal, closed, busy, finished, offer, agree };
}
