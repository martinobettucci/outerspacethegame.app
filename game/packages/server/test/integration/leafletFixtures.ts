/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.3–6 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import type pg from 'pg';
import { expect } from 'vitest';
import { LEAFLET, type LeafletAnswer } from '@atg/shared';
import { config } from '../../src/config.js';
import { groundTime } from '../../src/services/groundSteps.js';
import { district, ordered } from './groundFixtures.js';

/** The opposed depot used by the 120-hour proof. Neither the war nor
 * the rolls, the deadline or the offer is ever installed by a fixture. */
export async function opposed(pool: pg.Pool, fallback:'accept' | 'refuse' = 'refuse', diplomat = true) {
  const d = await district(pool);
  const {s,a,b,bodyId,actorId} = d;
  const officer = diplomat ? (await s.row(`UPDATE npcs SET role='diplomat' WHERE id=(
    SELECT id FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1 AND owner_id=$2 ORDER BY id LIMIT 1)
    RETURNING id`,[actorId,a]))!.id as string : null;
  await d.order({ action:'standing',bodyId,version:0,instructions:{ ...ordered(120),leaflet:fallback } },s.now,b);
  const {id,touch} = await d.first();
  const at = (h:number) => groundTime(touch,h,config.TIME_SCALE);
  const until = async (hour:number) => {
    const start = (await d.state(id))!.battle.hour;
    for (let h=start+1; h<=hour; h++) {
      const edge = await s.edge('ground_hour',{id,hour:h});
      expect(edge.dueAt.getTime()).toBe(at(h));
    }
  };
  const offer = (time=at(LEAFLET.first),version=0) => d.order({action:'offer',operationId:id,version},time);
  const answer = (choice:LeafletAnswer,time:number,version=1,who=b) =>
    d.order({action:'answer',operationId:id,version,answer:choice},time,who);
  const front = async () => (await d.state(id))!;
  return { ...d,id,officer,touch,at,until,offer,answer,front };
}
