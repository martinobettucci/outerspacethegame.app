/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {chronicleCharter} from './chronicle.js';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2 | docs/GAME_BOOK.md §23 | docs/DESIGN_GUIDE.md §5.1/§15 | docs/MANUAL_PLAN.md §5. */
import {
  BANNER_GRACE_HOURS, CHARTER_CELLS, CHARTER_FOUNDERS, CHARTER_NAME_MAX,
  CHARTER_NAME_MIN, CHARTER_TAG_MAX, CHARTER_TAG_MIN, FACTION_CRESTS, MESSAGE_MAX_CHARS,
  type Assembly, type FactionAction, type FactionIdentity,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError, payCost } from './planets.js';
import {
  cleanText, currentBanner, diplomaticCommand, lockSovereigns,
  requireContact, requireWorld, type Db,
} from './diplomacyCore.js';
import { refreshDiplomaticRights } from './diplomacyAccess.js';

const refused = () => new CommandError('forbidden', 'Your role does not allow this charter action.');
const stale = () => new CommandError('not_available', 'The roster has changed. Check the latest signatures.');

function charterIdentity(raw: FactionIdentity): FactionIdentity {
  const name = cleanText(raw.name, CHARTER_NAME_MIN, CHARTER_NAME_MAX, 'Faction name');
  const tag = cleanText(raw.tag, CHARTER_TAG_MIN, CHARTER_TAG_MAX, 'Insignia').toUpperCase();
  const charter = cleanText(raw.charter, 0, MESSAGE_MAX_CHARS, 'Charter');
  if (!/^[A-Z0-9]+$/.test(tag) || tag.length > CHARTER_TAG_MAX ||
      /[\p{Cc}\p{Cf}]/u.test(name) || !FACTION_CRESTS.includes(raw.crest)) {
    throw new CommandError('not_available', 'Use a single-line name and an insignia of letters A–Z or digits.');
  }
  return { name, tag, crest: raw.crest, charter };
}

async function ensureFree(client: pg.PoolClient, players: string[], ownDraft?: string) {
  const { rowCount } = await client.query(
    `SELECT 1 FROM faction_members WHERE player_id=ANY($1::uuid[])
        AND role IN ('owner','moderator','member')
      UNION ALL SELECT 1 FROM factions WHERE owner_id=ANY($1::uuid[])
        AND id IS DISTINCT FROM $2::uuid LIMIT 1`,
    [players, ownDraft ?? null],
  );
  if (rowCount) throw new CommandError('not_available', 'Each Sovereign can serve under only one banner.');
}

async function requireSeat(client: pg.PoolClient, owner: string, seatId: string) {
  const world = await requireWorld(client, owner, seatId);
  const { rowCount } = await client.query(
    "SELECT 1 FROM buildings WHERE body_id=$1 AND key='faction_hq' AND status='active' FOR SHARE",
    [seatId],
  );
  if (!rowCount) throw new CommandError('not_available', 'The founding world needs an active faction headquarters.');
  return world;
}

/** Unique constraints settle concurrent claims on a name, seal and player. */
function charterConflict(error: unknown): never {
  if ((error as { code?: string })?.code === '23505') {
    throw new CommandError('not_available', 'This banner, insignia or seat is already claimed.');
  }
  throw error;
}

export function proposeFaction(pool: pg.Pool, actor: string, seatId: string, input: FactionIdentity) {
  const { name, tag, crest, charter } = charterIdentity(input);
  return diplomaticCommand(pool, async (client) => {
    await requireSeat(client, actor, seatId);
    await lockSovereigns(client, [actor]);
    await ensureFree(client, [actor]);
    const { rows } = await client.query(
      `INSERT INTO factions(owner_id,seat_id,name,tag,crest,charter)
         SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS (
           SELECT 1 FROM factions WHERE minted_at IS NOT NULL
             AND (lower(name)=lower($3::text) OR tag=$4)
         ) RETURNING id`,
      [actor, seatId, name, tag, crest, charter],
    );
    if (!rows[0]) throw new CommandError('not_available', 'A charter already bears this name or insignia.');
    const id = String(rows[0].id);
    await client.query(
      "INSERT INTO faction_members(faction_id,player_id,role) VALUES ($1,$2,'founder')", [id, actor],
    );
    return { id };
  }).catch(charterConflict);
}

export async function reviseCharter(pool: pg.Pool, actor: string, id: string, charter: string) {
  const text = cleanText(charter, 0, MESSAGE_MAX_CHARS, 'Charter');
  const { rowCount } = await pool.query(
    'UPDATE factions SET charter=$3 WHERE id=$1 AND owner_id=$2 AND minted_at IS NOT NULL',
    [id, actor, text],
  );
  if (!rowCount) throw refused();
}

/** Query while holding the faction row. Quorum, simultaneous allegiances,
 * HQ and funding are checked again at the moment of ratification. */
async function ratify(client: pg.PoolClient, faction: pg.QueryResultRow) {
  const { rows } = await client.query(
    "SELECT player_id FROM faction_members WHERE faction_id=$1 AND role='founder' ORDER BY player_id FOR UPDATE",
    [faction.id],
  );
  const founders = rows.map((r) => String(r.player_id));
  if (founders.length < CHARTER_FOUNDERS || !founders.includes(faction.owner_id)) {
    throw new CommandError('not_available', `Ratification requires ${CHARTER_FOUNDERS} consenting founders.`);
  }
  if (!faction.seat_id) throw new CommandError('not_available', 'The founding seat has been lost.');
  const world = await requireSeat(client, faction.owner_id, faction.seat_id);
  await lockSovereigns(client, founders);
  await ensureFree(client, founders, faction.id);
  const nowMs = Date.now();
  try {
    await payCost(client, world.id, world.climate, { fuel_cells: CHARTER_CELLS }, nowMs);
  } catch (error) {
    if (error instanceof CommandError && error.code === 'insufficient_resources') {
      throw new CommandError('insufficient_resources', `Store ${CHARTER_CELLS} T of fuel cells on the founding world.`);
    }
    throw error;
  }
  await client.query('UPDATE factions SET minted_at=now() WHERE id=$1', [faction.id]);
  await chronicleCharter(client, faction.id);
  await client.query(
    `UPDATE faction_members SET role=CASE WHEN player_id=$2 THEN 'owner' ELSE 'member' END,
      changed_at=now(),retired_until=NULL WHERE faction_id=$1 AND role='founder'`,
    [faction.id, faction.owner_id],
  );
  await client.query(
    'INSERT INTO diplomatic_rooms(host_id,faction_id,name) VALUES($1,$2,$3)',
    [faction.owner_id, faction.id, faction.name],
  );
  await recomputePlanetRates(client, world.id, nowMs);
  await refreshDiplomaticRights(client, founders, nowMs);
}

export function factionOrder(
  pool: pg.Pool, actor: string, factionId: string, action: FactionAction, target?: string,
  phase?: 'draft'|'active',
) {
  actor = actor.toLowerCase();
  target = target?.toLowerCase();
  factionId = factionId.toLowerCase();
  return diplomaticCommand(pool, async (client) => {
    const { rows: factions } = await client.query(
      'SELECT * FROM factions WHERE id=$1 FOR UPDATE', [factionId],
    );
    const f = factions[0];
    if (!f) throw refused();
    const isOwner = f.owner_id === actor;
    const active = f.minted_at !== null;
    const { rows: roster } = await client.query(
      `SELECT player_id,role FROM faction_members
         WHERE faction_id=$1 AND (player_id=$2 OR player_id=$3) ORDER BY player_id FOR UPDATE`,
      [factionId, actor, target ?? null],
    );
    const role = roster.find((p) => p.player_id === actor)?.role;
    const targetRole = roster.find((p) => p.player_id === target)?.role;
    if ((action === 'accept' || action === 'leave') && phase !== (active?'active':'draft')) {
      throw new CommandError('not_available','Check the latest charter before confirming your decision.');
    }
    const moderator = active && role === 'moderator';
    if (action === 'ratify' || action === 'cancel') {
      if (!isOwner || active) throw refused();
      if (action === 'ratify') return ratify(client, f);
      await client.query('DELETE FROM factions WHERE id=$1 AND minted_at IS NULL', [factionId]);
      return;
    }
    if (action === 'decline' || action === 'accept') {
      if (role !== 'invited' || isOwner) throw refused();
      if (action === 'decline') {
        await client.query(
          "UPDATE faction_members SET role='retired', changed_at=now() WHERE faction_id=$1 AND player_id=$2",
          [factionId, actor],
        );
      } else {
        await lockSovereigns(client, [actor]);
        await ensureFree(client, [actor]);
        await client.query(
          `UPDATE faction_members SET role=$3,changed_at=now(),retired_until=NULL
             WHERE faction_id=$1 AND player_id=$2`, [factionId, actor, active ? 'member' : 'founder'],
        );
        if (active) await refreshDiplomaticRights(client, [actor]);
      }
      return;
    }
    if (action === 'leave') {
      if (isOwner || !['founder','member','moderator'].includes(role)) throw refused();
      await retire(client, factionId, actor, false, active);
      return;
    }
    if (!target || target === actor || target === f.owner_id || (!isOwner && !moderator)) throw refused();
    switch (action) {
      case 'invite': {
        if (targetRole === 'banned') throw new CommandError('forbidden', 'Lift the ban before sending a new invitation.');
        if (targetRole && targetRole !== 'retired') throw stale();
        await requireContact(client, actor, target);
        await lockSovereigns(client, [target]);
        await ensureFree(client, [target]);
        const {rowCount}=await client.query(
          `INSERT INTO faction_members(faction_id,player_id,role) VALUES ($1,$2,'invited')
             ON CONFLICT(faction_id,player_id) DO UPDATE SET role='invited',changed_at=now()
             WHERE faction_members.role='retired'`,
          [factionId, target],
        );
        if (rowCount !== 1) throw stale();
        return;
      }
      case 'withdraw':
        if (targetRole !== 'invited' && !(isOwner && !active && targetRole === 'founder')) throw refused();
        await retire(client, factionId, target, false, false);
        return;
      case 'promote':
      case 'demote':
        if (!isOwner || !active || targetRole !== (action === 'promote' ? 'member' : 'moderator')) throw refused();
        await client.query(
          'UPDATE faction_members SET role=$3,changed_at=now() WHERE faction_id=$1 AND player_id=$2',
          [factionId, target, action === 'promote' ? 'moderator' : 'member'],
        );
        return;
      case 'ban':
        if (!active || !(targetRole === 'member' || (isOwner && targetRole === 'moderator'))) throw refused();
        await retire(client, factionId, target, true, true);
        return;
      case 'pardon':
        if (!active || targetRole !== 'banned') throw refused();
        await client.query(
          "UPDATE faction_members SET role='retired',changed_at=now() WHERE faction_id=$1 AND player_id=$2",
          [factionId, target],
        );
        return;
      default:
        throw refused();
    }
  }).catch(charterConflict);
}

async function retire(
  client: pg.PoolClient, factionId: string, playerId: string, banned: boolean, wasMember: boolean,
) {
  await client.query(
    `UPDATE faction_members SET role=$3,changed_at=now(),
       retired_until=CASE WHEN $4::boolean THEN now()+make_interval(hours=>$5::int) ELSE retired_until END
      WHERE faction_id=$1 AND player_id=$2`,
    [factionId, playerId, banned ? 'banned' : 'retired', wasMember, BANNER_GRACE_HOURS],
  );
  if (wasMember) await refreshDiplomaticRights(client, [playerId]);
}

export async function assembly(db: Db, playerId: string): Promise<Assembly> {
  const { rows: seats } = await db.query(
    `SELECT b.id,b.name,s.amount_t,s.as_of,s.rate_t_per_day FROM bodies b
       LEFT JOIN planet_stock s ON s.body_id=b.id AND s.resource='fuel_cells'
       WHERE b.owner_id=$1 AND EXISTS (SELECT 1 FROM buildings h WHERE h.body_id=b.id
         AND h.key='faction_hq' AND h.status='active') ORDER BY b.name,b.id`, [playerId],
  );
  const { rows } = await db.query(
    `SELECT f.id,f.name,f.tag,f.crest,f.charter,f.minted_at,owner.display_name AS owner_name,
            CASE WHEN f.owner_id=$1 THEN 'owner' ELSE mine.role END AS role,
            CASE WHEN f.owner_id=$1 THEN site.id END AS seat_id,
            CASE WHEN f.owner_id=$1 THEN site.name END AS seat_name,
            CASE WHEN mine.role IN ('owner','moderator','member') THEN room.id END AS room_id
       FROM faction_members mine JOIN factions f ON f.id=mine.faction_id
       JOIN players owner ON owner.id=f.owner_id
       LEFT JOIN bodies site ON site.id=f.seat_id AND site.owner_id=f.owner_id
       LEFT JOIN diplomatic_rooms room ON room.faction_id=f.id
      WHERE mine.player_id=$1 AND mine.role IN ('owner','moderator','member','founder','invited')
      ORDER BY (mine.role='invited'), f.created_at DESC,f.id`, [playerId],
  );
  const { rows: people } = await db.query(
    `SELECT m.faction_id,p.id,p.display_name,p.id=$1 AS mine,
       CASE WHEN m.player_id=f.owner_id THEN 'owner' ELSE m.role END AS role
       FROM faction_members m JOIN factions f ON f.id=m.faction_id
       JOIN faction_members me ON me.faction_id=f.id AND me.player_id=$1
       JOIN players p ON p.id=m.player_id
      WHERE f.id=ANY($2::uuid[]) AND m.role <> 'retired'
        AND me.role IN ('owner','moderator','member','founder')
        AND (m.role IN ('owner','moderator','member','founder') OR f.owner_id=$1 OR me.role='moderator')
      ORDER BY (m.player_id=f.owner_id) DESC, m.changed_at,p.id`,
    [playerId, rows.map((r) => r.id)],
  );
  const nowMs = Date.now();
  return {
    banner: await currentBanner(db, playerId),
    seats: seats.map((s) => ({
      id: s.id, name: s.name,
      cells: s.as_of ? Math.floor(evalLazy({
        amount: Number(s.amount_t), ratePerDay: Number(s.rate_t_per_day), asOfMs: new Date(s.as_of).getTime(),
      }, nowMs, config.TIME_SCALE, { min: 0 })) : 0,
    })),
    factions: rows.map((r) => ({
      id: r.id, name: r.name, tag: r.tag, crest: r.crest, charter: r.charter,
      role: r.role, ownerName: r.owner_name, seatId: r.seat_id, seatName: r.seat_name, roomId: r.room_id,
      mintedAt: r.minted_at ? new Date(r.minted_at).toISOString() : null,
      roster: people.filter((p) => p.faction_id === r.id).map((p) => ({
        id: p.id, name: p.display_name, role: p.role, mine: p.mine,
      })),
    })),
  };
}
