/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
import type pg from 'pg';
import { notices } from '../messages/catalogue.js';
import { lockExistingSovereigns } from './diplomacyCore.js';
import { lockGround, type Ground } from './hullLocks.js';
import { CommandError } from './planets.js';

/** The same predicate for discovery and revocation. A departing member
 * can be the host on one world and the guest on another. */
export const visitingUnits = `FROM ground_units u JOIN bodies b ON b.id=u.body_id
  WHERE u.owner_id<>b.owner_id AND u.status IN ('installing','installed','returning')
    AND (u.owner_id=ANY($1::uuid[]) OR b.owner_id=ANY($1::uuid[]))`;

const workshops = `FROM bodies b JOIN ships s ON s.docked_body_id=b.id
  WHERE s.status='docked' AND s.owner_id<>b.owner_id
    AND (b.owner_id=ANY($1::uuid[]) OR s.owner_id=ANY($1::uuid[]))
    AND EXISTS (SELECT FROM buildings w WHERE w.body_id=b.id AND w.key='workshop'
                  AND w.status='active')`;

export interface DiplomaticGround {
  players: string[];
  worlds: string[];
  ports: string[];
}

type Parties = string[] | { actor: string; targetId: string } | { actor: string; bodyId: string };

async function parties(c: pg.PoolClient, side: Parties) {
  if (Array.isArray(side)) return side;
  const { rows: [target] } = 'targetId' in side
    ? await c.query('SELECT owner_id FROM ships WHERE id=$1', [side.targetId])
    : await c.query('SELECT owner_id FROM bodies WHERE id=$1', [side.bodyId]);
  return target?.owner_id ? [side.actor, target.owner_id as string] : [side.actor];
}

/** A meeting already holds its captains. Take them in the same order
 * here, before a competing declaration could hold their worlds.
 * Re-read both kinds of site on each pass of lockGround.
 * Only workshop accounts need every hull at the quay and in orbit. */
export async function lockDiplomaticGround(
  c: pg.PoolClient, side: Parties,
  ground: Omit<Ground, 'worlds' | 'ports'> & { worlds?: (string | undefined)[]; ports?: string[] } = {},
): Promise<DiplomaticGround> {
  const players = await parties(c, side);
  await lockExistingSovereigns(c, players);
  let held: DiplomaticGround;
  await lockGround(c, async () => {
    const { rows } = await c.query<{ id: string; port: boolean }>(
      `SELECT u.body_id AS id,false AS port ${visitingUnits}
       UNION SELECT b.id,true ${workshops} ORDER BY id`, [players]);
    const worlds = rows.filter(r => !r.port).map(r => r.id);
    const ports = rows.filter(r => r.port).map(r => r.id);
    held = { players, worlds, ports };
    return { ...ground, worlds: [...ground.worlds ?? [], ...worlds], ports: [...ground.ports ?? [], ...ports] };
  });
  // A new owner would need different captains as well as different sites.
  if (!Array.isArray(side)) requireHeld(await parties(c, side), players);
  return held!;
}

/** A change that arrived after discovery must never extend the lock set
 * in the middle of a write. Let the caller roll back the whole order. */
export function requireHeld(ids: string[], held: string[]) {
  const known = new Set(held);
  if (ids.some(id => !known.has(id))) throw new CommandError('not_available', notices.changeArrivedNothingRecorded);
}

export async function workshopAccounts(c: pg.PoolClient, held: DiplomaticGround) {
  const { rows } = await c.query<{ id: string }>(`SELECT DISTINCT b.id ${workshops} ORDER BY b.id`, [held.players]);
  const ids = rows.map(r => r.id);
  requireHeld(ids, held.ports);
  return ids;
}
