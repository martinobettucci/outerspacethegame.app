/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§2 | docs/GAME_BOOK.md §5/§11/§23 | docs/DESIGN_GUIDE.md §4.1/§15 | docs/MANUAL_PLAN.md §5. */
import { notices } from '../messages/catalogue.js';
import { MESSAGE_HISTORY, TABLE_NAME_MAX, type TableAction, type TableList } from '@atg/shared';
import type pg from 'pg';
import { CommandError } from './planets.js';
import { normalizeMessageBody, transmissions } from './comms.js';
import {
  cleanText, diplomaticCommand, hasContact, privilegesAt, requireWorld, type Db,
} from './diplomacyCore.js';
import { isExcluded } from './diplomacyAccess.js';

/** The same live predicate protects the invitation list, history and posts.
 * No relation with channels is created by a shared table. */
const neutralWorlds = `
  SELECT b.id,b.name,b.owner_id FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE EXISTS (SELECT 1 FROM npcs n WHERE n.bound_host_type='planet'
     AND n.bound_host_id=b.id AND n.role='diplomat')
      OR (p.politics='diplomatic' AND EXISTS (SELECT 1 FROM ships avatar
        WHERE avatar.owner_id=b.owner_id AND avatar.hull_category='personal'
          AND avatar.status='docked' AND avatar.docked_body_id=b.id))
`;

const usableRooms = `
  WITH neutral AS (${neutralWorlds}), candidates AS (
    SELECT r.id,r.name,r.host_id,r.body_id,r.faction_id,r.created_at,
           p.display_name AS host_name,b.name AS body_name,
           CASE WHEN r.faction_id IS NOT NULL AND member.player_id IS NOT NULL THEN 'guest'
                WHEN r.faction_id IS NOT NULL THEN NULL
                WHEN b.id IS NULL OR permit.banned OR war.player_a IS NOT NULL THEN NULL
                WHEN r.host_id=$1 THEN 'host'
                WHEN guest.state='removed' THEN NULL
                WHEN guest.state='joined' THEN 'guest'
                WHEN guest.state='invited' THEN 'invited'
                WHEN EXISTS (SELECT 1 FROM ships s WHERE s.docked_body_id=r.body_id
                   AND s.status='docked' AND s.owner_id=$1 AND s.hull_category IN ('cargo','civil'))
                  THEN 'local'
           END AS role
      FROM diplomatic_rooms r JOIN players p ON p.id=r.host_id
      LEFT JOIN neutral b ON b.id=r.body_id AND b.owner_id=r.host_id
      LEFT JOIN planet_permits permit ON permit.body_id=r.body_id AND permit.guest_id=$1
      LEFT JOIN hostilities war ON war.player_a=LEAST(r.host_id,$1::uuid)
                              AND war.player_b=GREATEST(r.host_id,$1::uuid)
      LEFT JOIN faction_members member ON member.faction_id=r.faction_id AND member.player_id=$1
          AND member.role IN ('owner','moderator','member')
      LEFT JOIN diplomatic_guests guest ON guest.room_id=r.id AND guest.player_id=$1
     WHERE r.closed_at IS NULL
  ), usable AS (SELECT * FROM candidates WHERE role IS NOT NULL)
`;

const privateRoom = () => new CommandError('forbidden', notices.participantsActiveTableAccess);

async function roomFor(client: pg.PoolClient, actor: string, roomId: string, write: boolean) {
  const {rows:[current]}=await client.query(
    `SELECT host_id,body_id,faction_id FROM diplomatic_rooms WHERE id=$1 AND closed_at IS NULL
      FOR ${write?'UPDATE':'SHARE'}`,[roomId]);
  if(!current) throw privateRoom();
  // A fresh statement after waiting sees the admission decision that won
  // the lock. Keep these shared locks through the read or message insert.
  if(current.faction_id){
    const membership=await client.query(
      `SELECT 1 FROM faction_members WHERE faction_id=$1 AND player_id=$2
        AND role IN ('owner','moderator','member') FOR SHARE`,[current.faction_id,actor]);
    if(!membership.rowCount) throw privateRoom();
  } else {
    await client.query('SELECT id FROM bodies WHERE id=$1 FOR SHARE',[current.body_id]);
    await client.query('SELECT id FROM players WHERE id=ANY($1::uuid[]) ORDER BY id FOR SHARE',
      [[actor,current.host_id]]);
  }
  const { rows } = await client.query(`${usableRooms} SELECT * FROM usable WHERE id=$2`, [actor, roomId]);
  if (!rows[0]) throw privateRoom();
  return rows[0];
}

export async function listTables(db: Db, actor: string): Promise<TableList> {
  const { rows: worlds } = await db.query(
    `WITH neutral AS (${neutralWorlds}) SELECT id,name FROM neutral WHERE owner_id=$1 ORDER BY name,id`, [actor],
  );
  const { rows: rooms } = await db.query(
    `${usableRooms}
      SELECT u.*,
        CASE WHEN u.role IN ('guest','host') THEN COALESCE((
          SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,
                  'invited',party.invited,'mine',p.id=$1) ORDER BY party.invited,p.display_name,p.id)
            FROM (
              SELECT u.host_id AS id,false AS invited WHERE u.faction_id IS NULL
              UNION ALL
              SELECT g.player_id,g.state='invited' FROM diplomatic_guests g
                WHERE g.room_id=u.id AND (g.state='joined' OR (g.state='invited' AND u.role='host'))
              UNION ALL
              SELECT m.player_id,false FROM faction_members m WHERE m.faction_id=u.faction_id
                  AND m.role IN ('owner','member','moderator')
            ) AS party JOIN players p ON p.id=party.id
        ),'[]'::jsonb) ELSE '[]'::jsonb END AS participants
       FROM usable u ORDER BY (u.role='invited') DESC,u.created_at DESC,u.id`,
    [actor],
  );
  return {
    worlds: worlds.map((w) => ({ id: w.id, name: w.name })),
    rooms: rooms.map((r) => ({
      id: r.id, name: r.name, hostName: r.host_name, role: r.role, bodyName: r.body_name,
      participants: r.participants, isFaction: !!r.faction_id,
    })),
  };
}

export function openTable(pool: pg.Pool, actor: string, bodyId: string, name: string) {
  const text = cleanText(name, 1, TABLE_NAME_MAX, 'Table name');
  return diplomaticCommand(pool, async (client) => {
    await requireWorld(client, actor, bodyId);
    if (!(await privilegesAt(client, bodyId, actor)).neutralGround) {
      throw new CommandError('forbidden', notices.chooseWorldUnderDiplomaticGovernance);
    }
    const { rows } = await client.query(
      `INSERT INTO diplomatic_rooms(host_id,body_id,name) VALUES($1,$2,$3) RETURNING id`,
      [actor, bodyId, text],
    );
    return { id: String(rows[0]!.id) };
  });
}

export function tableOrder(
  pool: pg.Pool, actor: string, roomId: string, action: TableAction, guestId?: string,
) {
  return diplomaticCommand(pool, async (client) => {
    const room = await roomFor(client, actor, roomId, true);
    if (room.faction_id) throw new CommandError('forbidden', notices.charterDeterminesWhoEnterChannel);
    if (action === 'enter' && ['invited','local'].includes(room.role)) {
      await client.query(
        `INSERT INTO diplomatic_guests(room_id,player_id,state) VALUES($1,$2,'joined')
           ON CONFLICT(room_id,player_id) DO UPDATE SET state='joined'`, [roomId, actor],
      );
      return;
    }
    if ((action === 'exit' && room.role === 'guest') || (action === 'decline' && room.role === 'invited')) {
      await client.query('DELETE FROM diplomatic_guests WHERE room_id=$1 AND player_id=$2', [roomId, actor]);
      return;
    }
    if (room.role !== 'host') throw privateRoom();
    if (action === 'close') {
      await client.query('UPDATE diplomatic_rooms SET closed_at=now() WHERE id=$1', [roomId]);
      return;
    }
    if (!guestId || guestId === actor) throw privateRoom();
    if (action === 'invite') {
      if (!(await hasContact(client, actor, guestId)) || await isExcluded(client, room.body_id, guestId)) {
        throw new CommandError('forbidden', notices.inviteEligibleContactLocalVisitor);
      }
      const { rowCount } = await client.query(
        `INSERT INTO diplomatic_guests(room_id,player_id,state) VALUES($1,$2,'invited')
           ON CONFLICT(room_id,player_id) DO UPDATE SET state='invited'
             WHERE diplomatic_guests.state='removed'`,
        [roomId, guestId],
      );
      if (!rowCount) throw new CommandError('not_available', notices.guestAlreadySeatOrInvitation);
      return;
    }
    if (action === 'remove') {
      const { rowCount } = await client.query(
        `UPDATE diplomatic_guests SET state='removed' WHERE room_id=$1 AND player_id=$2 AND state<>'removed'`,
        [roomId, guestId],
      );
      if (!rowCount) throw privateRoom();
      return;
    }
    throw privateRoom();
  });
}

export function tableHistory(pool: pg.Pool, actor: string, roomId: string) {
  return diplomaticCommand(pool, async (client) => {
    const room = await roomFor(client, actor, roomId, false);
    if (!['host','guest'].includes(room.role)) throw privateRoom();
    const { rows } = await client.query(
      `SELECT m.id,m.body,m.created_at,p.display_name AS author_name,m.author=$2 AS mine
         FROM diplomatic_messages m JOIN players p ON p.id=m.author
        WHERE m.room_id=$1 ORDER BY m.id DESC LIMIT $3`,
      [roomId, actor, MESSAGE_HISTORY],
    );
    return transmissions(rows);
  });
}

export function sendAtTable(pool: pg.Pool, actor: string, roomId: string, body: string) {
  const text = normalizeMessageBody(body);
  if (!text) throw new CommandError('not_available', notices.writeMessageWithinCharacterLimit);
  return diplomaticCommand(pool, async (client) => {
    const room = await roomFor(client, actor, roomId, false);
    if (!['host','guest'].includes(room.role)) throw privateRoom();
    await client.query(
      'INSERT INTO diplomatic_messages(room_id,author,body) VALUES($1,$2,$3)', [roomId, actor, text],
    );
  });
}
