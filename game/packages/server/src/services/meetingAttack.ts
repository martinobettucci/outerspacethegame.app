/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { AttackReading } from '@atg/shared';
import { notices, type Notice } from '../messages/catalogue.js';
import { gameNow } from '../sim/devClock.js';
import { chartInstant } from '../sim/events.js';
import { fighters, hullRows, readyForOrder, type Fighter } from './combatHulls.js';
import { joinAll, observers, openBattle } from './combatOrders.js';
import { reportCombat } from './combatReports.js';
import { voidShield } from './combatRules.js';
import { declareHostility, isPlayerAlly } from './diplomacyAccess.js';
import { witness } from './fleetRadar.js';
import { lockDiplomaticGround } from './diplomaticGround.js';
import { accountShielded } from './meetingBerths.js';
import { closeMeeting } from './meetingReturn.js';
import { channelFor, meetingDocking, signedSides, type Meeting, type Side } from './meetingState.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';
import { screenOf } from './strikeGround.js';
import { localTruce } from './groundTruce.js';

type Conn = pg.PoolClient;
const refuse = (notice: Notice): never => { throw new CommandError('not_available', notice); };

interface Field { attackers: Fighter[]; guns: Fighter[]; defenders: Fighter[]; other: string; reading: AttackReading }

/** Everything an attack would do, from the same rows for its reading and its
 * execution. One read for both fleets, whatever their size. */
async function readField(c: Conn, m: Meeting, signed: Side[], actor: string, now: number): Promise<Field> {
  const dock = await meetingDocking(c, m, now, signed);
  const mine = dock.find(d => d.player === actor), theirs = dock.find(d => d.player !== actor);
  if (!mine || !theirs) return refuse(notices.attackOver);
  const rows = await hullRows(c, `s.owner_id=ANY($1::uuid[]) AND s.hull_category<>'personal'
    AND s.status IN ('idle','hovering') AND coalesce(leader.status,s.status)<>'transit'
    AND coalesce(leader.x,s.x)=$2 AND coalesce(leader.y,s.y)=$3`, [[actor, theirs.player], m.x, m.y]);
  const docked = new Set(dock.flatMap(d => d.berths.map(b => b.id)));
  const free = (await fighters(c, rows, now)).filter(s => !s.row.engagement_id && (docked.has(s.id) || readyForOrder(s)));
  const attackers = free.filter(s => s.row.owner_id === actor);
  if ((await localTruce(c,now,free))(actor,theirs.player)) refuse(notices.attackOver);
  const defenders = free.filter(s => s.row.owner_id === theirs.player && !s.protected);
  const guns = attackers.filter(readyForOrder);
  if (!guns.length) refuse(notices.attackUnarmed);
  if (!defenders.some(s => docked.has(s.id))) refuse(notices.attackNothing);
  const { rows: [table] } = await c.query<{ record_id: string | null }>(
    'SELECT record_id FROM meeting_tables WHERE meeting_id=$1', [m.id]);
  const voids = await accountShielded(c, actor, now);
  const ally = await isPlayerAlly(c, actor, theirs.player);
  // Sign what the attacker reads. A ship opposite without a berth joins the
  // battle all the same, and stays out of the reading and of its signature.
  const review = createHash('sha256').update(JSON.stringify([m.id, m.revision, actor, voids, ally,
    attackers.map(s => [s.id, guns.includes(s), docked.has(s.id)]), theirs.berths.map(b => b.id).sort(),
    table?.record_id ?? null])).digest('hex');
  return { attackers, guns, defenders, other: theirs.player, reading: {
    ships: attackers.map(s => ({
      id: s.id, name: s.name, ...(s.row.issued_name && { issuedName: s.row.issued_name }),
      armed: guns.includes(s), docked: docked.has(s.id),
    })).sort((a, b) => Number(b.armed) - Number(a.armed) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
    opposite: theirs.berths.length - 1, voids, ally, review,
  } };
}

export function readAttack(pool: pg.Pool, actor: string, channel: string): Promise<AttackReading> {
  return orderTransaction(pool, async c => {
    const pair = await channelFor(c, channel, actor);
    const { rows: [m] } = await c.query<Meeting>(
      "SELECT * FROM meetings WHERE channel_id=$1 AND player_a=$2 AND phase='agreed' FOR SHARE", [channel, pair.player_a]);
    if (!m) return refuse(notices.attackOver);
    return (await readField(c, m, await signedSides(c, m.id), actor, gameNow())).reading;
  });
}

/** Called with the timeline, both captains and the meeting held. Worlds and hulls
 * come next, then the table with the end of the meeting (DAT §14.189). */
export async function attackAtMeeting(c: Conn, m: Meeting, sides: Side[], actor: string, signature: string) {
  let screen: string[] = [];
  const ground = await lockDiplomaticGround(c, [m.player_a, m.player_b], { moved: notices.attackChanged, hulls: async () => {
    const at = gameNow(), f = await readField(c, m, sides, actor, at);
    // A shielded escort could neither fire nor be hit.
    screen = (await screenOf(c, f.guns, { defender: f.other, body: null, target: f.defenders[0] }, at))
      .filter(s => !s.escort.protected).map(s => s.escort.id);
    return [...sides.map(s => s.roster[0]!), ...f.attackers.map(s => s.id), ...f.defenders.map(s => s.id), ...screen];
  } });
  const now = gameNow();
  await chartInstant(c, now);
  const f = await readField(c, m, sides, actor, now);
  if (f.reading.review !== signature) refuse(notices.attackChanged);
  const battle = await openBattle(c, actor, f.other, 'duel', now);
  await joinAll(c, battle, 'attack', f.attackers);
  await joinAll(c, battle, 'defense', f.defenders);
  await c.query('UPDATE meetings SET battle=$2 WHERE id=$1', [m.id, battle.id]);
  await closeMeeting(c, m, sides, now, 'attack', actor);
  await voidShield(c, actor, now);
  await declareHostility(c, actor, f.other, now, ground);
  await witness(c, f.other, battle.id, f.guns, f.defenders[0]!.name, now);
  const helpers = await observers(c, battle, f.guns, now, screen, f.defenders[0]);
  helpers.delete(f.other);
  const { rows } = await c.query<{ id: string; display_name: string }>(
    'SELECT id,display_name FROM players WHERE id=ANY($1::uuid[])', [[actor, f.other]]);
  const name = (id: string) => rows.find(p => p.id === id)!.display_name;
  const report = { incident: battle.id, when: now, kind: 'contact' as const };
  // Only the captain attacked reads who struck.
  await reportCombat(c, [f.other], { ...report, title: 'Attacked at the meeting', detail: `${name(actor)} attacked your fleet.` });
  await reportCombat(c, [actor], { ...report, title: 'Attack at the meeting', detail: `You attacked the fleet of ${name(f.other)}.` });
  await reportCombat(c, helpers, { ...report, title: `Intercept · ${f.defenders[0]!.name}`,
    detail: `${f.guns.map(s => s.name).join(', ')} opened fire at 0.00 pc.` });
  await c.query('INSERT INTO messages(channel_id,author,body,battle) VALUES($1,$2,$3,$4)',
    [m.channel_id, actor, 'Attacked at the meeting.', battle.id]);
  return { id: m.id, revision: m.revision + 1, battle: String(battle.id) };
}
