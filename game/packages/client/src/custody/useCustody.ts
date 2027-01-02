/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM.md | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { gameNow, useClockSetting } from '../hooks/devClock';
import { localHull } from '../i18n/issuedNames';
import { heldLabel } from '../i18n/storedLabels';
import { requestId } from '../hooks/requestId';
import { problemText } from '../i18n/problems';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Gender, IssuedName, makerShare } from '@atg/shared';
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
  maker: makerShare.MakerTerms;
  id: string;
  key: string;
  label: string;
  warehouseTile: number | null;
  kind: 'article' | 'card';
  blocked: null | 'hibernation' | 'empty' | 'listed' | 'age' | 'displayed';
  receipt: Held | null;
}
export type PlanetStop = {
  maker: makerShare.MakerTerms;
  population: number;
  receipt: Held | null;
  blocked:
    | 'age'
    | 'home'
    | 'dead'
    | 'pending'
    | 'titleLost'
    | 'underAttack'
    | 'inTransfer'
    | 'inCustody'
    | 'pledges'
    | 'openMarket'
    | 'outstandingContract'
    | 'alreadyHeld'
    | null;
  calendar: { total: number; nextMs: number | null; groups: import('./SleepWork').SleepWorkGroup[] };
  appearance: {
    climate: 'temperate' | 'cold' | 'hot' | 'poison';
    size: 's' | 'm' | 'l';
    quality: string;
    x: number;
    y: number;
    artificial: boolean;
    starter: boolean;
  };
};
export type Drawer = 'world' | 'goods' | 'ship' | 'unit' | 'npc';
type Reason =
  | 'hibernation'
  | 'empty'
  | 'listed'
  | 'age'
  | 'displayed'
  | 'busy'
  | 'hold'
  | 'bound'
  | 'crewed'
  | 'full'
  | 'yard'
  | 'sale'
  | 'damaged';
export interface MobileCard {
  /** Present while the server's own name still stands. */
  issuedName?: IssuedName;
  maker: makerShare.MakerTerms;
  id: string;
  kind: 'ship' | 'unit' | 'npc';
  key: string;
  label: string;
  warehouseTile: number | null;
  blocked: Reason | null;
  receipt: Held | null;
  vehicle?: {
    size: 's' | 'm' | 'l';
    hp: number;
    maxHp: number;
    berth: { name: string; used: number; capacity: number } | null;
    equipment: string[];
    fuel: number | null;
    personnel: number;
    travellers: number;
    freight: number;
    level: number;
    accessories: string[];
    upgrades: Record<string, number>;
  };
  person?: {
    people: 'human' | 'forged' | 'vess';
    role: string;
    rarity: string;
    gender: Gender;
    face: number;
    until: number | null;
    rolls: Record<string, number>;
  };
}
/** Stock is named from its key. A ship keeps the name its captain chose. */
export function magazineLabel(row: StoredCopy | MobileCard, lang: Lang): string {
  if (row.kind === 'ship') return localHull({ name: row.label, issuedName: row.issuedName }, lang).name;
  return heldLabel(row.kind, row.label, lang);
}
export function drawerRows(stock: Magazine, drawer: Drawer): Array<StoredCopy | MobileCard> {
  if (drawer === 'world') return [];
  return drawer === 'goods' ? stock.goods : stock.reserves.filter((r) => r.kind === drawer);
}
export const drawerOf = (kind: string): Drawer =>
  kind === 'world' || kind === 'npc' || kind === 'ship' || kind === 'unit' ? kind : 'goods';
export interface Magazine {
  planet: PlanetStop;
  reserves: MobileCard[];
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
export const cause = {
  en: {
    hibernation: 'Restart the planet before opening a new reserve.',
    busy: 'Wait for the current operation to end and disengage any automatic orders.',
    hold: 'Unload passengers, freight and carried units before packing.',
    bound: 'Wait for the individual account lock to expire.',
    crewed: 'This ship still has crew. Launch it and store it again to release them.',
    full: 'Restore enough bays of this size in this warehouse.',
    yard: 'Move this vehicle to an active private warehouse in Trade.',
    sale: 'Withdraw the sale before packing.',
    damaged: 'The original hardware is no longer in working order.',
    empty: 'Land the founding crew before using this magazine.',
    listed: 'Withdraw this planet from sale first.',
    age: 'Access depends on the number of real days since registration.',
    displayed: 'Take this copy off public display first.',
  },
  fr: {
    hibernation: 'Réactivez la planète avant de confier une nouvelle réserve.',
    busy: 'Terminez l’opération et arrêtez les ordres automatiques.',
    hold: 'Débarquez les passagers, le fret et les véhicules transportés.',
    bound: 'Attendez la fin de la protection individuelle du contrat.',
    crewed: 'Ce vaisseau a encore un équipage. Ressortez-le et remisez-le pour libérer ses membres.',
    full: 'Libérez assez de places de cette taille dans cet entrepôt.',
    yard: 'Dans Commerce, placez ce véhicule dans un entrepôt privé en activité.',
    sale: 'Retirez l’annonce de vente.',
    damaged: 'Le véhicule d’origine ne fonctionne plus.',
    empty: 'Débarquez les premiers colons pour ouvrir cette réserve.',
    listed: 'Retirez cette planète de la vente.',
    age: 'L’accès dépend du nombre de jours réels écoulés depuis l’inscription.',
    displayed: 'Retirez cet exemplaire de la vitrine publique.',
  },
};
export const worldVersion = (m: Magazine) =>
  m.id + '.' + (m.planet.receipt?.id ?? 'open') + '.' + (m.planet.receipt?.revision ?? 0);
export const serial = (id: string) => id.replaceAll('-', '').slice(0, 8).toUpperCase();
export function register(
  m: Magazine,
  owner: Me['player'],
  lang: Lang,
  drawer: Drawer = 'goods',
): Holding[] {
  const named = describeHoldings(
    drawerRows(m, drawer).map((g) => ({
      ...g,
      label: magazineLabel(g, lang),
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
      version: r
        ? r.id + '.' + r.revision
        : g.kind === 'card' || g.kind === 'article'
          ? g.key
          : JSON.stringify([
              g.key,
              g.warehouseTile,
              g.kind,
              g.label,
              'vehicle' in g ? g.vehicle : undefined,
            ]),
      revisionLabel: r ? 'R' + r.revision : '–',
      kind: g.typeName,
      maker: g.maker,
      location:
        g.kind === 'npc'
          ? lang === 'fr'
            ? 'Réserve personnelle'
            : 'Personal reserve'
          : m.name +
            ' · ' +
            (g.warehouseTile === null
              ? lang === 'fr'
                ? 'Réserve au sol'
                : 'Surface store'
              : (lang === 'fr' ? 'Entrepôt · case ' : 'Warehouse · tile ') + g.warehouseTile),
      label: g.label + ' · ' + g.shortCode,
      phase: r?.phase ?? (g.blocked ? 'blocked' : 'available'),
      ...(g.blocked ? { note: cause[lang][g.blocked] } : {}),
      ...(g.kind === 'npc' && g.blocked === 'bound' && g.person?.until
        ? { restrictedUntil: g.person.until }
        : {}),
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
type CustodyProblem = 'reading' | 'world' | 'uncertain' | { error: unknown };
function describeProblem(problem: CustodyProblem, lang: Lang): string {
  const fr = lang === 'fr';
  if (typeof problem === 'object') return problemText(problem.error, lang, true);
  switch (problem) {
    case 'world':
      return fr
        ? 'Ce monde est indisponible. Choisissez un autre dépôt.'
        : 'This world is unavailable. Choose another storage world.';
    case 'uncertain':
      return fr
        ? 'Ordre incertain. Vérifiez le reçu avant de recommencer.'
        : 'Order unconfirmed. Check the receipt before retrying.';
    case 'reading':
      return fr ? 'Relevé indisponible. Actualisez le registre.' : 'Reading unavailable. Refresh the registry.';
  }
}
export function useCustody(
  me: Me,
  host: string,
  page: number | null,
  lang: Lang,
  drawer: Drawer = 'goods',
) {
  const [state, set] = useState<{
    owner: string;
    host: string;
    stock: Magazine;
    archive?: Archive;
    offset: number;
  }>();
  const [busy, wait] = useState(false);
  const [problem, warn] = useState<CustodyProblem | null>(null);
  const [local, tick] = useState(Date.now);
  const owner = me.player.id;
  const current = state?.owner === owner && state.host === host ? state : undefined;
  const serialNo = useRef(0),
    locked = useRef(false);
  const [orders] = useState(() => new PackAttempts(() => requestId()));
  const [fault, retry] = useState(false);
  const last = useRef('');
  const read = useCallback(
    async (manual = false) => {
      const seq = ++serialNo.current;
      if (!host) {
        retry(true);
        warn('world');
        return;
      }
      try {
        const [stock, archive] = await Promise.all([
          inventory(owner, host),
          page === null
            ? undefined
            : call<Archive>('GET', path + '/history?page=' + page + '&limit=24', undefined, owner),
        ]);
        if (seq !== serialNo.current) return;
        if (stock.id !== host) throw Error('Another world answered');
        const at = Date.now();
        const offset = stock.now - at;
        tick(at);
        set({ owner, host, stock, archive, offset });
        retry(false);
        if (manual) warn(null);
      } catch {
        if (seq === serialNo.current) {
          retry(true);
          warn('reading');
        }
      }
    },
    [host, page, owner],
  );
  useEffect(() => {
    warn(null);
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
  const now = useClockSetting() ? gameNow() : local + (current?.offset ?? 0);
  const active = drawer === 'world' ? current?.stock.planet.receipt : null;
  const next =
    active?.phase === 'packing' && active.dueMs <= now
      ? active
      : (current ? drawerRows(current.stock, drawer) : []).find(
          (g) => g.receipt?.phase === 'packing' && g.receipt.dueMs <= now,
        )?.receipt;
  useEffect(() => {
    if (!next || last.current === next.id || locked.current) return;
    last.current = next.id;
    void read();
  }, [next, read]);
  const records = current ? register(current.stock, me.player, lang, drawer) : [];
  async function order(t: Ticket) {
    if (locked.current || !current || fault) return;
    const planet = current.stock.planet;
    const good =
      drawer === 'world' && t.id === host
        ? { kind: 'world' as const, receipt: planet.receipt }
        : drawerRows(current.stock, drawer).find((g) => g.id === t.id);
    if (
      drawer === 'world' &&
      (planet.blocked ||
        (t.action === 'pack' && planet.receipt) ||
        (t.action === 'release' && t.recipientId !== owner))
    )
      return;
    const record =
      drawer === 'world' ? { version: worldVersion(current.stock) } : records.find((g) => g.id === t.id);
    if (!good || !record || record.version !== t.version) return;
    locked.current = true;
    ++serialNo.current;
    wait(true);
    warn(null);
    let attempt: PackOrder | undefined;
    try {
      if (t.action === 'pack') {
        const send = orders.begin(owner, {
          kind: good.kind,
          subjectId: t.id,
          hostId: good.kind === 'npc' ? owner : host,
        });
        if (!send.ok || send.disposition === 'duplicate') throw Error('Order already in progress or receipt missing');
        attempt = send.order;
        await call('POST', path + '/pack', { ...attempt.target, requestId: attempt.requestId }, owner);
        orders.finish(attempt);
      } else {
        const r = good.receipt;
        if (!r || !t.recipientId || r.phase !== 'sealed') throw Error('Order already in progress or receipt missing');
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
      warn(known ? { error: e } : 'uncertain');
    } finally {
      await read();
      locked.current = false;
      wait(false);
    }
  }
  return {
    stock: current?.stock,
    archive: current?.archive?.page === page ? current.archive : undefined,
    error: problem && describeProblem(problem, lang),
    busy,
    fault,
    now,
    read,
    order,
    records,
  };
}
