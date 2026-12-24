/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { call, type Me } from '../api';
import { PackAttempts, type PackOrder } from './packAttempts';
import type { Holding, Lang, Ticket } from './CustodyCounter';
import type { CustodyHistory, CustodyEntry } from './CustodyArchive';
import { describeHoldings } from './receiptNames';
export interface Held {
  id: string;
  revision: number;
  phase: 'packing' | 'sealed';
  orderedMs: number;
  dueMs: number;
  sealedMs: number | null;
  unlockMs: number | null;
}
export interface StoredCopy {
  id: string;
  key: string;
  label: string;
  warehouseTile: number | null;
  kind: 'article' | 'card';
  blocked: null | 'empty' | 'listed' | 'age' | 'displayed';
  receipt: Held | null;
}
export interface Magazine {
  id: string;
  name: string;
  now: number;
  eligibleMs: number;
  capacity: number;
  used: number;
  held: { packing: number; sealed: number };
  goods: StoredCopy[];
  recipients: { id: string; name: string }[];
}
export interface Archive extends CustodyHistory {
  entries: (CustodyEntry & { subjectId: string; hostId: string; transferred: boolean })[];
}
const path = '/registry/custody';
export const inventory = (owner: string, host: string) =>
  call<Magazine>('GET', path + '?hostId=' + encodeURIComponent(host), undefined, owner);
const cause = {
  en: {
    empty: 'Land the founding crew before using this magazine.',
    listed: 'Withdraw this planet from sale first.',
    age: 'The registration date controls access. Game speed does not change it.',
    displayed: 'Take this copy off public display first.',
  },
  fr: {
    empty: 'Débarquez les premiers colons pour ouvrir cette réserve.',
    listed: 'Retirez cette planète de la vente.',
    age: 'La date d’inscription détermine l’accès. Accélérer le jeu ne change pas cette date.',
    displayed: 'Retirez cet exemplaire de la vitrine publique.',
  },
};
export const serial = (id: string) => id.replaceAll('-', '').slice(0, 8).toUpperCase();
export function register(m: Magazine, owner: Me['player'], lang: Lang): Holding[] {
  const named = describeHoldings(
    m.goods.map((g) => ({
      ...g,
      location: m.name,
      disposition: g.receipt ? ('locked' as const) : g.blocked ? ('denied' as const) : ('ready' as const),
    })),
    lang,
  );
  const recipients = m.recipients.map((r) => ({ ...r, available: true }));
  return named.map((g) => {
    const r = g.receipt;
    return {
      id: g.id,
      serial: g.shortCode,
      version: r ? r.id + '.' + r.revision : g.key,
      revisionLabel: r ? 'R' + r.revision : '–',
      kind: g.typeName,
      location:
        m.name +
        ' · ' +
        (g.warehouseTile === null
          ? lang === 'fr'
            ? 'Réserve au sol'
            : 'Surface store'
          : (lang === 'fr' ? 'Entrepôt · case ' : 'Warehouse · tile ') + g.warehouseTile),
      label: g.label + ' · ' + g.shortCode,
      phase: r?.phase ?? (g.blocked ? 'blocked' : 'available'),
      ...(g.blocked ? { note: cause[lang][g.blocked] } : {}),
      ...(g.blocked === 'age' ? { restrictedUntil: m.eligibleMs } : {}),
      ...(r
        ? {
            receipt: serial(r.id),
            since: r.sealedMs ?? r.orderedMs,
            ...(r.phase === 'packing' ? { due: r.dueMs } : {}),
          }
        : {}),
      ...(r?.phase === 'sealed' && r.unlockMs !== null
        ? {
            transfer: {
              owner: { id: owner.id, name: owner.displayName },
              recipients,
              unlockMs: r.unlockMs,
            },
          }
        : {}),
    };
  });
}
export function useCustody(me: Me, host: string, page: number | null, lang: Lang) {
  const [state, set] = useState<{
    owner: string;
    host: string;
    stock: Magazine;
    archive?: Archive;
    offset: number;
  }>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const [local, tick] = useState(Date.now);
  const owner = me.player.id;
  const fr = lang === 'fr';
  const current = state?.owner === owner && state.host === host ? state : undefined;
  const serialNo = useRef(0),
    locked = useRef(false);
  const [orders] = useState(() => new PackAttempts(() => crypto.randomUUID()));
  const [fault, retry] = useState(false);
  const last = useRef('');
  const reason = fr
    ? 'Relevé indisponible. Actualisez le registre.'
    : 'Reading unavailable. Refresh the registry.';
  const read = useCallback(
    async (manual = false) => {
      const seq = ++serialNo.current;
      try {
        const [stock, archive] = await Promise.all([
          inventory(owner, host),
          page === null
            ? undefined
            : call<Archive>('GET', path + '/history?page=' + page + '&limit=24', undefined, owner),
        ]);
        if (seq !== serialNo.current) return;
        if (stock.id !== host) throw Error(reason);
        const at = Date.now();
        const offset = stock.now - at;
        tick(at);
        set({ owner, host, stock, archive, offset });
        retry(false);
        if (manual) warn('');
      } catch {
        if (seq === serialNo.current) {
          retry(true);
          warn(reason);
        }
      }
    },
    [host, page, owner, reason],
  );
  useEffect(() => {
    warn('');
    let pending = false;
    const pull = async () => {
      if (pending || locked.current || document.hidden) return;
      pending = true;
      try {
        await read();
      } finally {
        pending = false;
      }
    };
    void pull();
    const interval = window.setInterval(pull, 4000);
    const seconds = window.setInterval(() => {
      if (!document.hidden) tick(Date.now());
    }, 500);
    document.addEventListener('visibilitychange', pull);
    return () => {
      ++serialNo.current;
      clearInterval(interval);
      clearInterval(seconds);
      document.removeEventListener('visibilitychange', pull);
    };
  }, [read]);
  const now = local + (current?.offset ?? 0);
  const next = current?.stock.goods.find(
    (g) => g.receipt?.phase === 'packing' && g.receipt.dueMs <= now,
  )?.receipt;
  useEffect(() => {
    if (!next || last.current === next.id || locked.current) return;
    last.current = next.id;
    void read();
  }, [next, read]);
  const records = current ? register(current.stock, me.player, lang) : [];
  async function order(t: Ticket) {
    if (locked.current || !current || fault) return;
    const good = current.stock.goods.find((g) => g.id === t.id);
    const record = records.find((g) => g.id === t.id);
    if (!good || !record || record.version !== t.version) return;
    locked.current = true;
    ++serialNo.current;
    wait(true);
    warn('');
    let attempt: PackOrder | undefined;
    try {
      if (t.action === 'pack') {
        const send = orders.begin(owner, { kind: good.kind, subjectId: t.id, hostId: host });
        if (!send.ok || send.disposition === 'duplicate') throw Error(reason);
        attempt = send.order;
        await call('POST', path + '/pack', { ...attempt.target, requestId: attempt.requestId }, owner);
        orders.finish(attempt);
      } else {
        const r = good.receipt;
        if (!r || !t.recipientId || r.phase !== 'sealed') throw Error(reason);
        await call(
          'POST',
          path + '/release',
          { receiptId: r.id, revision: r.revision, recipientId: t.recipientId },
          owner,
        );
      }
    } catch (e) {
      const known =
        typeof e === 'object' && !!e && 'status' in e && typeof e.status === 'number' && e.status < 500;
      if (attempt) orders.fail(attempt, !known);
      warn(
        known && 'message' in e && typeof e.message === 'string'
          ? e.message
          : fr
            ? 'Ordre incertain. Vérifiez le reçu avant de recommencer.'
            : 'Order unconfirmed. Check the receipt before retrying.',
      );
    } finally {
      await read();
      locked.current = false;
      wait(false);
    }
  }
  return {
    stock: current?.stock,
    archive: current?.archive?.page === page ? current.archive : undefined,
    error,
    busy,
    fault,
    now,
    read,
    order,
    records,
  };
}
