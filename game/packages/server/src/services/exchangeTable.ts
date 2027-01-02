/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165 */
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type pg from 'pg';
import {
  balanceHolds, exchangeFor, fits, goodsOf, goodsValue, lineId, mergeGoods, offeredTons, TABLE_RECORDS, tableHere,
  tableStock, trimOffer, validLine,
  type TableCancel, type TableDocket, type TableLine, type TableOrder, type TableReading, type TableRecord, type TableRecords,
} from '@atg/shared';
import { notices, type Notice } from '../messages/catalogue.js';
import { currentClock, gameNow } from '../sim/devClock.js';
import { chartInstant, lockTimeline } from '../sim/events.js';
import { censusTotals, recordExchange } from './exchangeBase.js';
import { lockGround } from './hullLocks.js';
import { channelFor, meetingDocking, signedSides, type Meeting } from './meetingState.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';
import { homeward, loadFleets, writeExchange } from './tableFleets.js';

type Conn = pg.PoolClient;
type Two<T> = [T, T];
const refuse = (notice: Notice): never => { throw new CommandError('not_available', notice); };
/** Presence belongs to the network, not to the calendar of the game. */
const wallNow = () => currentClock()?.wallMs ?? Date.now();

interface TableRow {
  revision: number;
  offer_a: TableLine[];
  offer_b: TableLine[];
  agreed_a: boolean;
  agreed_b: boolean;
  basis: string | null;
  seen_a: Date | null;
  seen_b: Date | null;
  reason: TableCancel | null;
  reason_by: string | null;
  record_id: string | null;
}
interface State {
  revision: number;
  offers: Two<TableLine[]>;
  agreed: Two<boolean>;
  basis: string | null;
  seen: Two<number | null>;
  reason: TableCancel | null;
  by: string | null;
  record: string | null;
}

async function openRow(c: Conn, id: string): Promise<State> {
  await c.query('INSERT INTO meeting_tables(meeting_id) VALUES($1) ON CONFLICT DO NOTHING', [id]);
  const { rows: [t] } = await c.query<TableRow>('SELECT * FROM meeting_tables WHERE meeting_id=$1 FOR UPDATE', [id]);
  const seen = (at: Date | null) => at && +at;
  return {
    revision: t!.revision, offers: [t!.offer_a, t!.offer_b], agreed: [t!.agreed_a, t!.agreed_b], basis: t!.basis,
    seen: [seen(t!.seen_a), seen(t!.seen_b)], reason: t!.reason, by: t!.reason_by, record: t!.record_id,
  };
}

const saveRow = (c: Conn, id: string, s: State) => c.query(
  `UPDATE meeting_tables SET revision=$2,offer_a=$3,offer_b=$4,agreed_a=$5,agreed_b=$6,basis=$7,seen_a=$8,seen_b=$9,
     reason=$10,reason_by=$11,record_id=$12 WHERE meeting_id=$1`,
  [id, s.revision, JSON.stringify(s.offers[0]), JSON.stringify(s.offers[1]), ...s.agreed, s.basis,
    ...s.seen.map(t => t && new Date(t)), s.reason, s.by, s.record]);

/** A new revision. Only agreements that existed leave a reason behind them. */
function cancel(s: State, reason: TableCancel, by: string | null) {
  if (s.agreed.some(Boolean)) Object.assign(s, { reason, by });
  s.agreed = [false, false];
  s.basis = null;
  s.revision++;
}

const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');

/** A packed hull is worn by nothing in a hold, yet its armour is a reading of
 * the instant. Its identity is enough. */
const signedGoods = (goods: readonly Goods[]) => goods.map(side => side.map(g => g.kind === 'hull' ? [g.line, g.equipment] : g));

const recordRow = (r: { id: string; exchange: TableDocket; created_at: Date }, viewer: string): TableRecord =>
  ({ id: String(r.id), at: new Date(r.created_at).toISOString(), ...exchangeFor(r.exchange, viewer) });

/** Every order answers with the reading of its own captain. The two seats
 * follow player_a and player_b. */
export function tableOrder(pool: pg.Pool, actor: string, channel: string, order: TableOrder): Promise<TableReading> {
  return orderTransaction(pool, async c => {
    const sealing = order.kind === 'agree';
    if (sealing) await lockTimeline(c, 'order');
    const pair = await channelFor(c, channel, actor, sealing);
    const { rows: [m] } = await c.query<Meeting & { partner: string }>(
      `SELECT m.*,p.display_name AS partner FROM meetings m
         JOIN players p ON p.id=CASE WHEN m.player_a=$3 THEN m.player_b ELSE m.player_a END
        WHERE m.channel_id=$1 AND m.player_a=$2 AND m.phase='agreed' FOR ${sealing ? 'UPDATE' : 'SHARE'} OF m`,
      [channel, pair.player_a, actor]);
    if (!m) return refuse(notices.tableClosed);
    if (sealing) await lockGround(c, { moved: notices.tableChanged, hulls: async () => (await c.query<{ id: string }>(
      `SELECT id FROM ships WHERE meeting_id=$1 AND status='idle'
       UNION SELECT p.id FROM ships s JOIN ships p ON p.freight_ship_id=s.id WHERE s.meeting_id=$1 AND s.status='idle'`,
      [m.id])).rows.map(r => r.id) });
    const now = gameNow(), wall = wallNow();
    await chartInstant(c, now);
    const signed = await signedSides(c, m.id);
    const docked = await meetingDocking(c, m, now, signed);
    const players: Two<string> = [m.player_a, m.player_b];
    const dock = players.flatMap(p => docked.find(d => d.player === p) ?? []);
    if (dock.length !== 2) return refuse(notices.tableClosed);
    const me = actor === players[0] ? 0 : 1, other = me ? 0 : 1;
    const s = await openRow(c, m.id);

    for (const seat of [me, other] as const) {
      if (!tableHere(s.seen[seat], wall) && s.agreed.some(Boolean)) cancel(s, 'away', players[seat]);
    }
    s.seen[me] = order.kind === 'leave' ? null : wall;
    const here = tableHere(s.seen[other], wall);

    const loaded = await loadFleets(c, dock, now, sealing);
    for (const seat of [0, 1] as const) {
      const { fleet } = loaded[seat]!;
      const kept = trimOffer(fleet, s.offers[seat]);
      if (isDeepStrictEqual(kept, s.offers[seat])) continue;
      const berthed = new Set(fleet.hulls.map(h => h.id));
      cancel(s, s.offers[seat].some(l => l.kind !== 'character' && !berthed.has(l.ship)) ? 'ship' : 'cargo', players[seat]);
      s.offers[seat] = kept;
    }
    if (order.kind === 'offer' && order.meeting === m.id && order.revision === s.revision) {
      const { lines } = order;
      if (new Set(lines.map(lineId)).size !== lines.length || !lines.every(validLine) ||
          !isDeepStrictEqual(trimOffer(loaded[me]!.fleet, lines), lines)) refuse(notices.tableGoods);
      if (!isDeepStrictEqual(lines, s.offers[me])) {
        cancel(s, 'offer', actor);
        s.offers[me] = lines;
      }
    } else if (order.kind !== 'sit' && order.kind !== 'leave' && (order.meeting !== m.id || order.revision !== s.revision)) {
      refuse(notices.tableChanged);
    }

    // The days home matter only to a captain who takes people aboard.
    const homes = players.map(p => signed.find(side => side.player_id === p)!);
    const point = { x: m.x, y: m.y };
    for (const seat of [0, 1] as const) {
      if (!s.offers[seat ? 0 : 1].some(l => l.kind === 'people')) continue;
      const home = homes[seat]!;
      loaded[seat]!.fleet.days = (await homeward(c, loaded[seat]!, point, { x: home.home_x, y: home.home_y }, now)).days;
    }
    const goods = ([0, 1] as const).map(i => goodsOf(loaded[i]!.fleet, s.offers[i]));
    const { mine: a, theirs: b } = balanceHolds(loaded[0]!.fleet, loaded[1]!.fleet, s.offers[0], s.offers[1]);
    const after = [a, b] as const;
    const basis = digest(loaded.map(l => l.fleet.hulls.map(h => h.id))) + ':' + digest([signedGoods(goods), a.short, b.short]);
    if (s.basis && s.basis !== basis) {
      cancel(s, s.basis.split(':')[0] === basis.split(':')[0] ? 'cargo' : 'ship', null);
      if (sealing) refuse(notices.tableChanged);
    }
    const totals = await censusTotals(c);
    const values = goods.map(g => goodsValue(g, totals));

    if (order.kind === 'leave' && s.agreed.some(Boolean)) cancel(s, 'away', actor);
    if (order.kind === 'retract') {
      s.agreed[me] = false;
      if (!s.agreed[other]) s.basis = null;
    }
    if (sealing) {
      if (!here) refuse(notices.tableAlone);
      if (!s.offers[0].length && !s.offers[1].length) refuse(notices.tableEmpty);
      if (!fits(a.short) || !fits(b.short)) refuse(notices.tableShort);
      if (s.agreed[other]) {
        await recordExchange(c, players[0], players[1], offeredTons(s.offers[0]), offeredTons(s.offers[1]), now);
        await writeExchange(c, [{ before: loaded[0]!, after: a }, { before: loaded[1]!, after: b }], now);
        const docket: TableDocket = {
          gave: { [players[0]]: mergeGoods(goods[0]!), [players[1]]: mergeGoods(goods[1]!) },
          value: { [players[0]]: values[0]!, [players[1]]: values[1]! },
        };
        const { rows: [note] } = await c.query<{ id: string }>(
          'INSERT INTO messages(channel_id,author,body,exchange) VALUES($1,$2,$3,$4) RETURNING id',
          [channel, actor, 'Exchange completed at the meeting.', docket]);
        Object.assign(s, { offers: [[], []], agreed: [false, false], basis: null, reason: null, by: null,
          revision: s.revision + 1, record: String(note!.id) });
        await saveRow(c, m.id, s);
        const next = await loadFleets(c, dock, now);
        return reading(c, { m, s, now, actor, me, here, until: dock[0]!.until }, next[me]!.fleet, [[], []], [0, 0],
          [{}, {}], await wayHome(c, next[me]!, m, homes[me]!, now));
      }
      Object.assign(s, { basis, reason: null, by: null });
      s.agreed[me] = true;
    }
    await saveRow(c, m.id, s);
    return reading(c, { m, s, now, actor, me, here, until: dock[0]!.until }, loaded[me]!.fleet, goods, values,
      [a.short, b.short], await wayHome(c, loaded[me]!, m, homes[me]!, now, after[me].hulls));
  }, notices.tableChanged);
}

async function wayHome(
  c: Conn, fleet: Parameters<typeof homeward>[1], m: Meeting, side: { home_x: number; home_y: number }, now: number,
  after?: Parameters<typeof homeward>[5],
): Promise<TableReading['wayHome']> {
  const { fuel, supplies } = await homeward(c, fleet, { x: m.x, y: m.y }, { x: side.home_x, y: side.home_y }, now, after);
  return { fuel, supplies };
}

type Goods = ReturnType<typeof goodsOf>;
/** The only place that chooses what each captain sees. Of the other fleet:
 * the goods offered without their ships, a value and what is missing. */
async function reading(
  c: Conn,
  at: { m: Meeting & { partner: string }; s: State; now: number; actor: string; me: 0 | 1; here: boolean; until: number },
  fleet: Parameters<typeof tableStock>[0], goods: readonly Goods[], values: readonly number[],
  short: readonly TableReading['mine']['short'][], home: TableReading['wayHome'],
): Promise<TableReading> {
  const { m, s, me, here, actor } = at, other = me ? 0 : 1;
  const last = s.record ? (await c.query('SELECT id,exchange,created_at FROM messages WHERE id=$1', [s.record])).rows[0] : null;
  return {
    meeting: m.id, revision: s.revision, now: at.now, until: at.until, partner: m.partner, here,
    mine: { offer: goods[me]!, value: values[me]!, agreed: s.agreed[me], short: here ? short[me]! : {} },
    theirs: here ? { offer: mergeGoods(goods[other]!), value: values[other]!, agreed: s.agreed[other], short: short[other]! } : null,
    ...tableStock(fleet), wayHome: home,
    cancelled: s.reason && { reason: s.reason, mine: s.by === null ? null : s.by === actor },
    last: last ? recordRow(last, actor) : null,
  };
}

export async function tableRecords(pool: pg.Pool, actor: string, channel: string, before?: string): Promise<TableRecords> {
  return orderTransaction(pool, async c => {
    await channelFor(c, channel, actor);
    const { rows } = await c.query(
      `SELECT id,exchange,created_at FROM messages WHERE channel_id=$1 AND exchange IS NOT NULL
         AND ($2::bigint IS NULL OR id<$2) ORDER BY id DESC LIMIT $3`, [channel, before ?? null, TABLE_RECORDS + 1]);
    const page = rows.slice(0, TABLE_RECORDS);
    return { records: page.map(r => recordRow(r, actor)), before: rows.length > page.length ? String(page.at(-1)!.id) : null };
  });
}
