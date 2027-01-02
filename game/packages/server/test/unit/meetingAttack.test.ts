/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { MEETING_SHIPS, MIN_CREW, refusals } from '@atg/shared';
import { frenchReport } from '../../src/messages/combatMail.js';
import { attackAtMeeting, readAttack } from '../../src/services/meetingAttack.js';
import type { Meeting, Side } from '../../src/services/meetingState.js';
import { gameNow } from '../../src/sim/devClock.js';

const now = gameNow();
const point = { x: 10, y: 1 };
const meeting: Meeting = {
  id: 'm', channel_id: 'pair', phase: 'agreed', ...point, due_at: new Date(now), berths: MEETING_SHIPS,
  revision: 3, player_a: 'a', player_b: 'b', opens_at: new Date(now - 1000), closes_at: new Date(now + 90_000_000), proposer: 'b',
  battle: null,
};
const side = (player_id: string, roster: string[]): Side => ({
  meeting_id: 'm', player_id, passage: 'away', home_id: player_id + '-home', home_name: 'Home', blocked: false,
  home_x: 40, home_y: 1, roster, clearance: null, seen_at: null,
});
type Hull = Record<string, unknown> & { id: string; owner_id: string };
function hull(id: string, category: 'combat' | 'cargo' | 'personal', extra: object = {}): Hull {
  const size = category === 'personal' ? null : 'm';
  return {
    id, owner_id: id[0]!, name: id, display_name: 'Captain ' + id[0], hull_category: category, hull_size: size, status: 'idle',
    ...point, meeting_id: 'm', meeting_arrived_at: new Date(now - 100), accessories: [], upgrades: {}, conversions: {}, cargo: {},
    fuel: { cold: 50 }, engine_type: 'cold', fuel_order: [], survival: { food_2: 100, water: 100, oxygen: 20 },
    members: Array.from({ length: size ? MIN_CREW[size] : 0 }, () => ({ people: 'human', role: 'pilot', own: true, rolls: null })),
    combat_retaliate: true, combat_posture: 'hold', berth_exposed: true, ...extra,
  };
}

/** Row sets, never latency. The statements of the real service are counted.
 * Their execution belongs to the integration test. */
function field(ships: Hull[], state: { record?: string; young?: string[]; screen?: Hull[]; faction?: boolean; garrison?: boolean } = {}) {
  const sqls: string[] = [];
  const writes = new Map<string, unknown[][]>();
  const db = { on() {}, removeListener() {}, release() {}, async query(q: string | { text: string; values: unknown[] }, given: unknown[] = []) {
    const [sql, v] = typeof q === 'string' ? [q, given] : [q.text, q.values];
    sqls.push(sql);
    const [, table] = /(?:INSERT INTO|UPDATE|DELETE FROM) (\w+)/.exec(sql) ?? [];
    if (table) writes.set(table, [...writes.get(table) ?? [], v]);
    let rows: unknown[] = [];
    if (sql.includes('FROM channels WHERE')) rows = [{ id: 'pair', player_a: 'a', player_b: 'b' }];
    if (sql.includes('FROM meetings WHERE channel_id')) rows = [meeting];
    if (sql.includes('FROM meeting_sides s JOIN')) rows = sides(ships);
    if (sql.includes('scopes')) rows = [{ ...point, radius: 60 }];
    if (sql.includes('SELECT id,owner_id,hull_category,name')) rows = ships.filter(s => s.meeting_id);
    if (sql.includes('FROM ships s LEFT JOIN players')) rows = sql.includes('combat_retaliate AND') ? state.screen ?? []
      : sql.includes('coalesce(leader.x') ? ships.filter(s => s.hull_category !== 'personal') : [];
    if (sql.includes('SELECT record_id')) rows = [{ record_id: state.record ?? null }];
    if (sql.includes('starter_primary')) rows = (v[0] as string[]).map(id => ({ id, shield_voided_at: null, ...point,
      created_at: new Date(state.young?.includes(id) ? Date.now() - 1000 : 0) }));
    if (sql.includes('FROM faction_members mine') && state.faction) rows = [{}];
    if (sql.includes('WITH named AS')) rows = [
      ...(v[1] as string[]).map(id => ({ id, world: true })),
      ...(v[0] as string[]).map(id => ({ id, world: false })),
    ];
    if (state.garrison) {
      if (sql.includes('INSERT INTO hostilities')) rows = [{}];
      if (sql.includes('FROM ground_units u JOIN bodies') && !sql.includes('FOR UPDATE')) {
        expect.soft(v).toEqual([['a', 'b']]);
        rows = sql.includes('AS port') ? [{ id: 'outpost', port: false }]
          : [{ id: 'battery', body_id: 'outpost', owner_id: 'a' }];
      }
      if (sql.includes('FOR UPDATE OF b,u')) {
        rows = [{ id: 'battery', body_id: 'outpost', world: 'Outpost', owner_id: 'a', host: 'b', status: 'installed' }];
      }
    }
    if (sql.includes('SELECT * FROM ships WHERE id=ANY')) rows = ships.filter(s => s.hull_category === 'personal');
    if (sql.includes('INTO combat_engagements')) rows = [{ id: 'battle', initiator_id: v[0], defender_id: v[1], body_id: null, round_no: 0 }];
    if (sql.includes('FROM players WHERE id')) rows = ['a', 'b'].map(id => ({ id, display_name: 'Captain ' + id }));
    if (sql.includes('INSERT INTO events')) rows = v.length > 1 ? [{ id: '9' }] : (JSON.parse(String(v[0])) as { kind: string; payload: { legId?: string } }[]).map((e, i) => ({ kind: e.kind, id: String(i), leg: e.payload.legId }));
    return { rows, rowCount: rows.length };
  } };
  const entered = () => (writes.get('combat_participants') ?? []).map(v => ({ side: v[1], ships: v[4], focus: v[5] }));
  return { c: db as unknown as pg.PoolClient, pool: { connect: async () => db } as unknown as pg.Pool, sqls, writes, entered };
}
const sides = (ships: Hull[]) => ['a', 'b'].map(p => side(p, ships.filter(s => s.owner_id === p && s.meeting_id).map(s => s.id)));
const fleet = (n: number) => ['a', 'b'].flatMap(p => [hull(p + '-c', 'personal'), ...Array.from({ length: n },
  (_, i) => hull(p + '-' + i, i ? 'cargo' : 'combat'))]);
async function strike(ships: Hull[], state: Parameters<typeof field>[1] = {}, later: Hull[] = ships, then = state) {
  const { review } = await readAttack(field(ships, state).pool, 'a', 'pair');
  const site = field(later, then);
  const done = await attackAtMeeting(site.c, meeting, sides(later), 'a', review);
  return { ...site, done };
}

describe('attack at a meeting', () => {
  it('holds the guest world before either fleet and impounds the unit after declaring war', async () => {
    const { sqls, writes } = await strike(fleet(1), { garrison: true });
    const first = (text: string) => sqls.findIndex(sql => sql.includes(text));
    const world = first('FROM bodies WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE');
    const hulls = first('FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE');
    expect(world).toBeGreaterThanOrEqual(0);
    expect(hulls).toBeGreaterThan(world);
    expect(first('INSERT INTO hostilities')).toBeGreaterThan(hulls);
    expect(first('FOR UPDATE OF b,u')).toBeGreaterThan(first('INSERT INTO hostilities'));
    expect(writes.get('ground_units')?.[0]?.[0]).toBe('battery');
  });

  it('opens one ordinary battle with every docked escort, both commanders on their way home', async () => {
    const { entered, writes, done, sqls } = await strike(fleet(2));
    expect(done).toEqual({ id: 'm', revision: 4, battle: 'battle' });
    expect(entered()).toEqual([
      { side: 'attack', ships: ['a-0', 'a-1'], focus: [null, null] },
      { side: 'defense', ships: ['b-0', 'b-1'], focus: [null, null] },
    ]);
    expect(writes.get('combat_engagements')![0]!.slice(0, 3)).toEqual(['a', 'b', 'duel']);
    const turned = writes.get('ships')!.flatMap(v => typeof v[0] === 'string' && v[0].startsWith('[') ? JSON.parse(v[0]) : []);
    expect(turned.map((t: { id: string }) => t.id)).toEqual(['a-c', 'b-c']);
    // The offers go with the table. No good moves.
    expect(sqls.some(q => q.includes('DELETE FROM meeting_tables'))).toBe(true);
    expect(sqls.some(q => /SET (cargo|item_cargo)/.test(q))).toBe(false);
  });

  it('tells the name of the attacker to the other captain alone', async () => {
    const helper = hull('d-1', 'combat', { combat_posture: 'escort', meeting_id: null });
    const { writes } = await strike(fleet(2), { screen: [helper], faction: true });
    const reports = writes.get('combat_reports')!;
    const named = reports.filter(v => JSON.stringify(v).includes('Captain a'));
    expect(named.map(v => v[0])).toEqual([['b']]);
    expect(reports.find(v => (v[0] as string[]).includes('d'))![5]).toBe('a-0 opened fire at 0.00 pc.');
    expect(writes.get('messages')).toEqual([['pair', 'a', 'Attacked at the meeting.', 'battle']]);
    expect(writes.get('hostilities')).toHaveLength(1);
    // Neither the market, the news nor the public journals are written.
    expect([...writes.keys()].filter(t => /announce|chronicle|observ|broadcast|exchange_/.test(t))).toEqual([]);
  });

  it('lets a waiting gun in, sends an unarmed waiting hull home and leaves another battle alone', async () => {
    const ships = [...fleet(2),
      hull('a-gun', 'combat', { meeting_id: null }), hull('a-late', 'cargo', { meeting_id: null }),
      hull('b-gun', 'combat', { meeting_id: null }), hull('b-late', 'cargo', { meeting_id: null }),
      hull('b-busy', 'cargo', { engagement_id: 'other' })];
    const { entered } = await strike(ships);
    expect(entered().map(e => e.ships)).toEqual([['a-0', 'a-1', 'a-gun'], ['b-0', 'b-1', 'b-gun']]);
  });

  it('keeps the shield of a ship without a berth, and ends that of a young attacker', async () => {
    const ships = [...fleet(2), hull('b-gun', 'combat', { meeting_id: null, berth_exposed: false }),
      hull('a-gun', 'combat', { meeting_id: null, berth_exposed: false })];
    const { entered, writes } = await strike(ships, { young: ['a', 'b'] });
    expect(entered().map(e => e.ships)).toEqual([['a-0', 'a-1', 'a-gun'], ['b-0', 'b-1']]);
    expect(writes.get('players')!.map(v => v[0])).toEqual(['a']);
    expect((await readAttack(field(ships, { young: ['a'] }).pool, 'a', 'pair')).voids).toBe(true);
    expect((await readAttack(field(ships, { young: ['b'] }).pool, 'a', 'pair')).voids).toBe(false);
  });

  it('reads only its own ships and the docked count, never a hidden gun opposite', async () => {
    const ships = fleet(2);
    const plain = await readAttack(field(ships).pool, 'a', 'pair');
    expect(plain).toMatchObject({ opposite: 2, voids: false, ally: false });
    expect(plain.ships.map(s => [s.id, s.armed, s.docked])).toEqual([['a-0', true, true], ['a-1', false, true]]);
    const hidden = await readAttack(field([...ships, hull('b-gun', 'combat', { meeting_id: null })]).pool, 'a', 'pair');
    expect(hidden).toEqual(plain);
    expect(JSON.stringify(plain)).not.toContain('b-');
  });

  it.each([
    ['a ship opposite left', fleet(1), {}],
    ['an own gun arrived', [...fleet(2), hull('a-gun', 'combat', { meeting_id: null })], {}],
    ['an exchange was sealed in between', fleet(2), { record: '7' }],
  ])('asks for a new reading when %s', async (_, later, then) => {
    await expect(strike(fleet(2), {}, later, then)).rejects.toThrow(refusals.notices.attackChanged.en);
  });

  it.each([
    ['no gun', fleet(2).map(s => s.id === 'a-0' ? { ...s, members: [] } : s), refusals.notices.attackUnarmed],
    ['a commander alone', [...fleet(1).filter(s => s.id !== 'b-0')], refusals.notices.attackNothing],
    ['only ships in another battle', fleet(1).map(s => s.id === 'b-0' ? { ...s, engagement_id: 'other' } : s), refusals.notices.attackNothing],
    ['an empty quay', fleet(2).filter(s => s.owner_id === 'a'), refusals.notices.attackOver],
  ])('refuses before any confirmation with %s', async (_, ships, notice) => {
    await expect(readAttack(field(ships).pool, 'a', 'pair')).rejects.toThrow(notice.en);
  });

  it('issues the same statements for 2 ships and for the 64 of each side', async () => {
    const small = await strike(fleet(2)), full = await strike(fleet(MEETING_SHIPS - 1));
    expect(full.entered().map(e => (e.ships as string[]).length)).toEqual([MEETING_SHIPS - 1, MEETING_SHIPS - 1]);
    expect(full.sqls.length).toBe(small.sqls.length);
    console.info('O3.17 statements to open a battle, 64 ships a side', full.sqls.length);
  });

  it('reads the first report in French', () => {
    expect(frenchReport({ title: 'Attacked at the meeting', detail: 'Nova Prime attacked your fleet.', hits: [] }))
      .toMatchObject({ title: 'Attaque subie au rendez-vous', detail: 'Nova Prime a attaqué votre flotte.' });
    expect(frenchReport({ title: 'Attack at the meeting', detail: 'You attacked the fleet of Bela.', hits: [] }))
      .toMatchObject({ title: 'Attaque au rendez-vous', detail: 'Vous avez attaqué la flotte de Bela.' });
  });
});
