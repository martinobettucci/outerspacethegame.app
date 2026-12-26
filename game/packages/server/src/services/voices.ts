/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1/12.8 */
/** Readings for the voices of the player's own ships and ground units. Nothing
 * here may be served for the crew of another player. */
import {
  peopleCounts, residentsOf, shipVoice, unitVoice,
  type Aboard, type OtherPeoples, type Voice,
} from '@atg/shared';
import { cryoStasisActive, forgedAsleep, type ShipRow } from '../sim/shipDrain.js';
import type { CombatReader } from './combatRules.js';

/** The voice of each hull of a fleet, in one query. The manifest is in the order
 * of the crew list. Nobody is awake in stasis, and no Forged on standby. */
export async function shipVoices(
  c: CombatReader, hulls: readonly ShipRow[], nowMs: number,
): Promise<Map<string, Voice | null>> {
  const { rows } = await c.query(
    `SELECT n.bound_host_id AS ship_id,n.people,n.gender,n.role FROM npcs n
       JOIN ships s ON s.id=n.bound_host_id AND s.owner_id=n.owner_id
      WHERE n.bound_host_type='ship' AND n.bound_host_id=ANY($1::uuid[]) ORDER BY n.created_at,n.id`,
    [hulls.map((ship) => ship.id)],
  );
  return new Map(hulls.map((ship) => {
    const stasis = cryoStasisActive(ship, nowMs), standby = forgedAsleep(ship, nowMs);
    const manifest: Aboard[] = rows.filter((n) => n.ship_id === ship.id).map((n) => ({
      people: n.people, gender: n.gender, role: n.role,
      awake: !stasis && !(standby && n.people === 'forged'),
    }));
    return [ship.id, shipVoice(manifest)] as const;
  }));
}

/** The crew of a unit lives where the unit is kept: its world (`body_id`), or
 * the mobile world whose warehouses hold it (`ship_id`, status `stored`). A
 * unit carried as freight has neither. Residents are only read from a world
 * that the player owns. */
export async function unitVoices(
  c: CombatReader, playerId: string, unitIds: readonly string[],
): Promise<Map<string, Voice | null>> {
  const { rows } = await c.query(
    `SELECT u.id,b.population,b.pop_children,b.pop_seniors,b.peoples,s.crusader_pop FROM ground_units u
       LEFT JOIN bodies b ON b.id=u.body_id AND b.owner_id=$2 AND b.body_type='planet'
       LEFT JOIN ships s ON s.id=u.ship_id AND s.owner_id=$2 AND u.status='stored'
      WHERE u.id=ANY($1::uuid[]) AND u.owner_id=$2`,
    [unitIds, playerId],
  );
  const counts = (population: unknown, children: unknown, seniors: unknown, others: OtherPeoples) => {
    const young = Number(children ?? 0), old = Number(seniors ?? 0);
    return peopleCounts(residentsOf(
      { children: young, actives: Number(population ?? 0) - young - old, seniors: old }, others));
  };
  return new Map(rows.map((r) => {
    const pop = r.crusader_pop;
    const residents = r.population != null
      ? counts(r.population, r.pop_children, r.pop_seniors, r.peoples)
      : pop
        ? counts(Number(pop.children ?? 0) + Number(pop.actives ?? 0) + Number(pop.seniors ?? 0),
          pop.children, pop.seniors, pop.peoples)
        : null;
    return [r.id, unitVoice(r.id, residents)] as const;
  }));
}
