/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O6-74 | docs/COMBAT.md §3–§5 | docs/DAT.md §14.134 */
/** What a shot will lock, read before the first lock: the strike group, its target and
 * the escorts that will answer. The order of the locks is that of `hullLocks.ts`. */
import type { FleetRevision } from '@atg/shared';
import { combatDistance } from '@atg/shared';
import type pg from 'pg';
import { fighters, hullRows, inReach, type Fighter } from './combatHulls.js';
import { lockDiplomaticGround, type DiplomaticGround } from './diplomaticGround.js';

interface Side {
  defender: string;
  body: string | null;
  target?: Fighter;
}

/** The hulls ready to answer for the defender, each with the attacker in its reach. */
export async function screenOf(
  c: pg.PoolClient, team: Fighter[], side: Side, nowMs: number, held?: string[],
): Promise<{ escort: Fighter; threat: Fighter }[]> {
  const focus = team[0];
  if (!focus) return [];
  const bound = Math.max(...team.map((s) => combatDistance(s.position, focus.position))) + 6;
  const rows = await hullRows(c,
    `s.hull_category='combat' AND s.status IN ('idle','hovering') AND s.owner_id IS NOT NULL
       AND s.combat_retaliate AND s.combat_posture <> 'hold' AND part.ship_id IS NULL
       AND (s.follow_ship_id IS NOT NULL OR (s.x-$1)^2+(s.y-$2)^2 <= $3::float8^2)
       AND (s.combat_posture='escort' OR (s.owner_id=$4 AND s.hover_body_id=$5) OR (s.owner_id=$7 AND EXISTS (
         SELECT 1 FROM fleet_members self JOIN fleet_members victim USING(formation_id)
         WHERE self.ship_id=s.id AND victim.ship_id=$6::uuid)))
       AND ($8::uuid[] IS NULL OR s.id=ANY($8::uuid[]))`,
    [focus.position.x, focus.position.y, bound, side.defender, side.body, side.target?.id ?? null,
      side.target?.row.owner_id ?? null, held ?? null],
  );
  const screen = [];
  for (const escort of await fighters(c, rows, nowMs)) {
    if (side.target && escort.row.combat_posture !== 'escort'
        && combatDistance(escort.position, side.target.position) > 1e-8) continue;
    const threat = team.find((s) => inReach(escort, s.position));
    if (threat) screen.push({ escort, threat });
  }
  return screen;
}

type Aim = ({ targetId: string; bodyId?: never } | { bodyId: string; targetId?: never }) & { group?: FleetRevision };
export interface LockedStrike { screen: string[]; ground: DiplomaticGround }

/** Every hull of an attack. Nothing is locked or refused here. */
async function strikeHulls(c: pg.PoolClient, player: string, shipIds: string[], aim: Aim, nowMs: number) {
  const { rows: members } = aim.group ? await c.query<{ ship_id: string }>(
    'SELECT ship_id FROM fleet_members WHERE formation_id=$1', [aim.group.id]) : { rows: [] };
  const own = [...new Set([...shipIds, ...members.map((m) => m.ship_id)])];
  const all = await fighters(c, await hullRows(c,
    '(s.id=ANY($1::uuid[]) AND s.owner_id=$2) OR s.id=$3', [own, player, aim.targetId ?? null]), nowMs);
  const target = all.find((s) => s.id === aim.targetId);
  const team = all.filter((s) => s !== target && shipIds.includes(s.id));
  const { rows: [site] } = aim.bodyId
    ? await c.query('SELECT owner_id AS defender,id AS body FROM bodies WHERE id=$1', [aim.bodyId])
    : await c.query('SELECT defender_id AS defender,body_id AS body FROM combat_engagements WHERE id=$1',
      [target?.row.engagement_id ?? null]);
  const defender = site?.defender ?? target?.row.owner_id;
  const screen = defender ? (await screenOf(c, team, { defender, body: site?.body ?? null, target }, nowMs))
    .map(({ escort }) => escort.id) : [];
  return { hulls: [...all.map((s) => s.id), ...screen], screen };
}

/** Takes the world under fire and the hulls of both sides. Returns the escorts that
 * may answer. */
export async function lockStrike(
  c: pg.PoolClient, player: string, shipIds: string[], aim: Aim, nowMs: number,
): Promise<LockedStrike> {
  let screen: string[] = [];
  const ground = await lockDiplomaticGround(c, { actor: player, ...aim }, {
    worlds: [aim.bodyId],
    hulls: async () => {
      const strike = await strikeHulls(c, player, shipIds, aim, nowMs);
      screen = strike.screen;
      return strike.hulls;
    },
  });
  return { screen, ground };
}

export async function battleHulls(c: pg.PoolClient, battle: string): Promise<string[]> {
  const { rows } = await c.query<{ id: string }>(
    'SELECT ship_id AS id FROM combat_participants WHERE engagement_id=$1', [battle]);
  return rows.map((row) => row.id);
}

export async function battleWorld(c: pg.PoolClient, battle: string): Promise<string[]> {
  const { rows } = await c.query<{ id: string }>(
    'SELECT body_id AS id FROM combat_engagements WHERE id=$1 AND body_id IS NOT NULL', [battle]);
  return rows.map((row) => row.id);
}

/** A pursuit fires on its target, or joins the battle which the target already fights. */
export async function pursuitHulls(
  c: pg.PoolClient, player: string, ids: string[], targetId: string, nowMs: number,
) {
  const { rows } = await c.query<{ id: string }>(
    `SELECT p.ship_id AS id FROM combat_participants p JOIN combat_participants t USING(engagement_id)
      WHERE t.ship_id=$1`, [targetId]);
  const { hulls, screen } = await strikeHulls(c, player, ids, { targetId }, nowMs);
  return { hulls: [...hulls, ...rows.map(row => row.id)], screen };
}
